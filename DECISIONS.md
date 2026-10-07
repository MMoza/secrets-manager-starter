# Architecture Decision Records

Aquí se registrarán decisiones importantes.

Formato:

```text
## ADR-001 — Título

### Estado

Proposed / Accepted / Rejected / Superseded

### Contexto

¿Por qué necesitamos tomar esta decisión?

### Decisión

¿Qué hemos decidido?

### Consecuencias

¿Qué ventajas y costes introduce?
```

## ADR-001 — Base de datos

### Estado

Accepted

### Contexto

El README dejaba la base de datos como decisión abierta («PostgreSQL/MySQL, decidir durante la implementación»). Era ADR-001 pendiente. Hay que fijarla antes de Phase 2 (Persistence) para configurar Doctrine, migrations y docker-compose.

### Decisión

MySQL 8.4 (LTS) como motor de base de datos.

- Doctrine ORM lo soporta de forma equivalente a PostgreSQL.
- Alinea con el stack del futuro puesto de trabajo (Symfony + MySQL es el combo habitual en entornos PHP corporativos).
- docker-compose usa la imagen oficial `mysql:8.4`.

### Consecuencias

- `docker-compose.yml` pasa de `postgres:17` a `mysql:8.4` (puerto 3306).
- No se dispondrá de `JSONB` ni de los tipos avanzados de PostgreSQL; irrelevante para este proyecto (la metadata es relacional y los secretos cifrados van como texto/blob).
- Diferencias a vigilar en Doctrine: tipos `json`/`enum`, longitud de claves, collations.
- La criptografía zero-knowledge es independiente del motor: no afecta a esta decisión.

## ADR-002 — Autenticación

### Estado

Accepted (2026-10-05)

### Contexto

`DOMAIN.md` define los casos Register User, Login, Logout, Refresh session y Change credentials. El modelo es zero-knowledge y el usuario quiere UX de credencial única (como Bitwarden): la misma contraseña para entrar y para descifrar. Hay que decidirlo antes de Phase 3 (Symfony Security).

### Decisión

1. **Credencial única.** La Master Password es también la credencial de login. El usuario solo gestiona una contraseña.
2. **Verificador, nunca la credencial en claro.** El cliente deriva de la Master Password un verificador de autenticación (KDF y salt propios) y solo envía ese verificador al servidor. El servidor guarda su hash con Argon2id.
3. **Rutas de derivación independientes.** El verificador de autenticación y la Encryption Key usan KDF, salt y parámetros distintos, nunca compartidos. El detalle criptográfico se fija en ADR-004/ADR-005.
4. **Flujo de login en dos pasos:** `prelogin` (el servidor devuelve salt y parámetros KDF del verificador) → `login` (el cliente deriva y envía el verificador).
5. **Sesión:** cookie de sesión de Symfony (stateful, revocable en servidor): HttpOnly, Secure, SameSite=Lax, rotación de id al login y protección CSRF obligatoria en toda mutación.
6. **Sin 2FA de login en MVP.** El TOTP del PLAN (Phase 7) es una feature de generación de códigos, no 2FA de acceso.

### Consecuencias

- UX de una sola contraseña, consistente con productos reales.
- El servidor nunca ve la Master Password en claro; cumple el principio 3 del README.
- **Riesgo asumido:** con la BD robada, un atacante dispone del verificador para atacar offline. Si recupera la Master Password, obtiene login y contenido. Mitigaciones: Argon2id con parámetros robustos y una política de contraseña fuerte (mínimo 12 caracteres).
- Cambiar la Master Password solo exige re-envolver la Vault Key y actualizar el verificador — operación barata según el modelo de ADR-003; documentar en la UI.
- La sesión de login **no** desbloquea el Vault: el Vault desbloqueado es estado del cliente. Robar la cookie no da acceso al contenido descifrado (sí a la metadata permitida).
- Acoplado a ADR-004/005: la separación de rutas de KDF es condición de seguridad, no un detalle.

## ADR-003 — Modelo zero-knowledge y jerarquía de claves

### Estado

Accepted (2026-10-05)

### Contexto

El README exige zero-knowledge «siempre que sea viable» y `DOMAIN.md` fija qué metadata queda en claro (regla 9) y qué se cifra. Con ADR-002 decidido, falta definir la jerarquía de claves: quién genera qué, dónde se guarda y qué ve exactamente el servidor.

### Decisión

1. Jerarquía de claves:

```text
Master Password
      ↓ Argon2id (salt y params exclusivos de la ruta de cifrado)
 Master Key — solo existe en el navegador
      ↓ AES-256-GCM (unwrap)
 Vault Key — 256 bits aleatorios, generada una sola vez en el registro
      ↓ AES-256-GCM + AAD
 Títulos, nombres de carpeta y contenido
```

2. La Vault Key se genera en el registro con `crypto.getRandomValues` y se guarda en el servidor **envuelta** (cifrada con la Master Key), junto a los salt/params del KDF de cifrado.
3. Una única Vault Key para todos los Vaults del usuario en MVP. (Claves por Vault: evolución posible sin romper el formato, dado el envelope versionado.)
4. Desbloquear/bloquear es estado **100% del cliente**: el servidor no guarda estado de desbloqueo ni expone endpoints para ello.
5. Cambiar la Master Password = derivar nueva Master Key → re-envolver la Vault Key → nuevo verificador. Nunca re-cifra secretos. (Enmienda de la consecuencia original de ADR-002.)
6. El servidor conoce únicamente: email, hash del verificador, salt/params de ambas rutas, Vault Key envuelta, metadata estructural y ciphertext. No conoce la Master Password, la Vault Key en claro, títulos ni contenido.

### Consecuencias

- Compromiso del servidor ≠ contenido comprometido: siempre faltaría la Master Password.
- Cambio de Master Password barato, sin re-cifrado masivo.
- Puerta abierta a un recovery kit futuro: envolver la misma Vault Key con una clave de recuperación descargable (fuera del MVP).
- La Vault Key vive en memoria del cliente mientras el Vault está desbloqueado → auto-lock (Phase 5) y mitigación de XSS pasan a ser críticos, no opcionales.
- Toda la superficie criptográfica ocurre en el navegador: Web Crypto y Argon2id WASM son dependencias críticas.

## ADR-004 — Key derivation

### Estado

Accepted (2026-10-05)

### Contexto

Hay dos rutas que derivan de la Master Password: la de autenticación (verificador → servidor, ADR-002) y la de cifrado (Master Key → Vault Key). El navegador no trae Argon2id nativo (Web Crypto solo incluye PBKDF2), así que elegir Argon2id implica una dependencia WASM.

### Decisión

1. **Cliente: Argon2id vía WASM** (hash-wasm, empaquetada localmente en el bundle, sin CDN).
   - Parámetros iniciales: m = 64 MiB, t = 3, p = 1.
2. **Servidor: Argon2id nativo de PHP** (password_hasher de Symfony) sobre el verificador, con parámetros fijados explícitamente en configuración (mínimo OWASP: m ≥ 19 MiB, t ≥ 2; usar m = 64 MiB, t = 4).
3. Salt aleatorio de ≥128 bits **por usuario y por ruta**: uno para autenticación y otro para cifrado. Jamás se comparten parámetros entre rutas.
4. Salt y parámetros KDF se almacenan por usuario en claro (no son secretos) para poder migrarlos individualmente a futuro.
5. El cálculo Argon2id del cliente se ejecuta en un Web Worker para no bloquear la UI.

### Consecuencias

- Argon2id es memory-hard: resiste mejor que PBKDF2 ataques con GPU/ASIC. Es la recomendación actual de OWASP.
- Coste: una dependencia WASM crítica — pineada, auditada y empaquetada en el bundle (vínculo con la amenaza de cadena de suministro del threat model).
- PBKDF2 queda descartado como opción por defecto; un fallback sin WASM sería una decisión explícita futura con ≥600k iteraciones SHA-256.
- Al subir parámetros KDF a futuro, cada usuario migra en su siguiente login (los params viajan/stored por usuario).

## ADR-005 — Cifrado del contenido

### Estado

Accepted (2026-10-05)

### Contexto

Definir con qué primitiva, formato y protecciones se cifran títulos, carpetas y contenido, cumpliendo la regla 5 del dominio (formato versionado) sin inventar criptografía.

### Decisión

1. **AES-256-GCM** con la Web Crypto API (`AES-GCM`), clave de 256 bits (la Vault Key de ADR-003).
2. **IV aleatorio de 96 bits por cada operación** de cifrado, generado con `crypto.getRandomValues`. Nunca se reutiliza un IV con la misma clave.
3. **AAD (additional data):** `{id, type, vaultId, v}` — cada ciphertext queda sellado a su registro; reubicar ciphertexts entre filas rompe el descifrado. Requiere IDs UUID v4 generados por el cliente (decisión adoptada junto con este ADR).
4. **Envelope versionado** (regla 5) en cada campo cifrado:

```json
{ "v": 1, "alg": "A256GCM", "iv": "<b64: 12B>", "ct": "<b64: ciphertext||tag>" }
```

5. Tag GCM de 128 bits verificado en cada descifrado — la integridad la aporta GCM, no se añade MAC aparte.
6. Prohibido: AES-CBC sin MAC, XOR, IVs incrementales persistentes, reutilizar IVs, compartir salts con la ruta de autenticación.

### Consecuencias

- Cifrado 100% nativo de Web Crypto: la única dependencia criptográfica sigue siendo Argon2id WASM.
- Colisión de IV: con IV aleatorio de 96 bits el límite de seguridad de GCM ronda los 2^32 mensajes por clave — impensable en un gestor personal; ante crecimiento, se re-clavea al subir de versión.
- Versionado: cada envelope lleva `v`; los items se re-cifran en cliente cuando se descifran con versión antigua (migración perezosa, regla 5).
- El AAD exige coherencia id/tipo/vault: mover un Secret **de Vault** implica re-cifrarlo en cliente (cambia el AAD); moverlo **de carpeta**, no.

## ADR-007 — Estructura Angular

### Estado

Accepted (2026-10-05)

### Contexto

`FRONTEND.md` y `ARCHITECTURE.md` §4 proponen una estructura y una estrategia de estado, pero no estaban formalizadas como decisión. Hay que cerrarlas antes de Phase 4 (Angular bootstrap).

### Decisión

1. **SPA pura, sin SSR.** El desbloqueo y toda la criptografía ocurren en el navegador; SSR no aporta (no hay SEO) y acoplaría el cliente al servidor. Despliegue: estáticos + API.
2. **Estructura de carpetas** (según `FRONTEND.md`): `core/` (singletons: auth, interceptors, guards, servicios cripto), `shared/` (componentes, pipes y modelos sin lógica de negocio), `features/` (auth, dashboard, vault, secrets, folders), `layout/`.
3. **Componentes standalone + lazy loading por feature.** Sin NgModules — la forma actual de Angular.
4. **Estado: Signals + servicios.** RxJS queda confinado a la capa HTTP (`HttpClient`); el estado de feature vive en servicios con signals. **Sin NgRx en MVP** — evaluar solo si el estado global crece de verdad.
5. **Comunicación HTTP:** servicios por feature contra `openapi.yaml` como contrato; un interceptor central añade la cabecera `X-XSRF-TOKEN` (doble cookie) a toda mutación.
6. **Seguridad frontend** (detalle en `FRONTEND.md`): Master Password y Vault Key solo en memoria, auto-lock por inactividad, nada sensible en localStorage, limpieza de estado al bloquear.

### Consecuencias

- Mucho menos boilerplate que NgRx: la curva de aprendizaje va de signals a estado global solo si hace falta.
- El interceptor CSRF es el único punto donde el contrato OpenAPI toca el código de forma transversal.
- *Enmienda (Phase 4):* ese interceptor CSRF resultó ser el `xsrfInterceptorFn` que `provideHttpClient()` registra de forma central — se fija con `withXsrfConfiguration` a los nombres del contrato (`XSRF-TOKEN`/`X-XSRF-TOKEN`, los mismos que el `XsrfSubscriber`) y añade la cabecera en toda mutación mismo-origen. No hay código propio que mantener; la comprobación vive en ADR-010.
- Sin SSR: el cliente depende de que la API esté disponible en el mismo origen o con CORS configurado — predecible para el despliegue previsto.
- La estructura `core/shared/features` es un convencionalismo ampliamente usado: transferible a otros proyectos Angular.

## ADR-008 — Mecánica de autenticación (Symfony Security)

### Estado

Accepted (2026-10-05)

### Contexto

Phase 3 implementa ADR-002 con Symfony Security, pero quedaban decisiones de implementación que fijar antes de escribir código: cómo se verifica el login, cómo se aplican los límites de tasa (el contrato exige 429), hasta dónde llega la autorización sin recursos que autorizar todavía, y la mecánica exacta del CSRF que `openapi.yaml` describe como doble cookie.

### Decisión

1. **Authenticator personalizado** (`LoginAuthenticator`, extiende `AbstractAuthenticator`) en vez de `json_login`: control total del flujo JSON (rate limit antes de hashear, respuesta `SessionResponse`, errores Problem+JSON exactos del contrato). El servidor verifica con `UserPasswordHasherInterface` contra el hash Argon2id del verificador; `algorithm: argon2id` explícito en config (nunca `auto`, que podría elegir bcrypt).
2. **Rate limit por endpoint** con `symfony/rate-limiter` (política `fixed_window`, storage `cache.rate_limiter`): login **5/min por IP+email** (consumido dentro de `authenticate()`, antes del Argon2id), prelogin **10/min** y register **5/min** por IP (atributo `#[RateLimit]` en el controller). 429 en Problem+json con `Retry-After`.
3. **Authorization en Phase 3 = firewall + voter de ejemplo.** Firewall `api` (lazy) con entry point JSON 401, `access_denied_handler` 403, públicos los endpoints de auth y health, `IS_AUTHENTICATED_FULLY` para el resto. Voter `OWN` sobre el propio usuario como demostración allow/deny; Phase 5 replicará el patrón sobre Vault/Secret.
4. **CSRF de doble cookie con subscriber propio:** el servidor emite la cookie legible `XSRF-TOKEN` (si falta) y valida `X-XSRF-TOKEN` con `hash_equals` en toda mutación de `/api`, exentos los endpoints de auth según contrato (logout incluido: solo opera sobre la sesión del emisor). Se evaluó el `SameOriginCsrfTokenManager` del framework, pero su modelo es de token generado por el cliente — inverso al contrato, que manda que lo emita el servidor. No se instala `symfony/security-csrf`.
5. **Logout POST-only e idempotente.** El recipe genera una ruta automática de logout de cualquier método (`config/routes/security.yaml`); se elimina para cumplir el contrato (GET → 405). El `LogoutListener` intercepta la ruta propia en `kernel.request`, invalida la sesión y un listener de `LogoutEvent` (prioridad 128, por delante de `DefaultLogoutListener` que redirigiría) responde 204.
6. **Errores en Problem+json** vía `ProblemDetailsListener` en `/api`: los 4xx llevan mensaje propio (validación, conflicto, 404), los 5xx son genéricos salvo en debug.
7. **La política de fuerza de la Master Password solo se valida en cliente** — el servidor nunca la ve, solo el verificador; en servidor se valida estructura (no vacío, longitud razonable).

### Consecuencias

- Login y logout necesitan **ruta propia** aunque el controller nunca se ejecute: el router (prioridad 32) corre antes que el firewall (8); el controller lanza una `LogicException` que nunca llega a ejecutarse.
- Un error de configuración del rate limiter revienta todos los endpoints, porque el authenticator se instancia en cada request del firewall.
- El login no distingue email inexistente de verificador incorrecto (mismo 401 y mensaje); la enumeración la asume solo `prelogin` (404), como documenta el contrato.
- Verificación dummy con un hash Argon2id sintético cuando el email no existe: iguala el coste temporal del Argon2id.
- Rotación del id de sesión en login hecha explícita (`session->migrate(true)`), no delegada.
- Tests: los limiters persisten en filesystem — `AuthTest` limpia `cache.rate_limiter` en `setUp` para que dos ejecuciones seguidas no compartan tokens.

## ADR-010 — Comunicación dev Angular ↔ Symfony

### Estado

Accepted (2026-10-05)

### Contexto

Phase 4 necesita que la SPA hable con la API durante el desarrollo. `ARCHITECTURE.md` §7 deja la estrategia de despliegue pendiente (ADR-009), pero la forma de comunicarlos en local sí condiciona cómo se configuran cookies y CORS desde el primer día. La sesión es una cookie `SameSite=Lax` (ADR-002): entre orígenes distintos (`localhost:4200` vs `127.0.0.1:8000`) el navegador no la enviaría en peticiones XHR salvo `SameSite=None+Secure`, que exige HTTPS.

### Decisión

1. **Proxy del dev-server de Angular** (`frontend/proxy.conf.json`, referenciado desde `angular.json`): `ng serve` reenvía `/api` a `http://127.0.0.1:8000` (donde corre `symfony serve`), sin reescribir rutas — el contrato ya usa prefijo `/api`.
2. **Todo es mismo origen en desarrollo**: el navegador solo ve `localhost:4200`, así que la cookie de sesión y la `XSRF-TOKEN` viajan sin CORS y sin cambiar la configuración de Symfony.
3. **CORS queda pendiente en ADR-009**: si el despliegue separa estáticos y API en dominios distintos, se habilitará allí (o se servirá la SPA desde el mismo origen), no en desarrollo.

### Consecuencias

- Cero configuración de seguridad en el backend para desarrollo; `security.yaml` no sabe que existe Angular.
- El interceptor XSRF de `HttpClient` (ADR-007, enmienda) solo actúa en peticiones mismo-origen: con el proxy eso se cumple siempre; si algún día se llama a otro origen, la cabecera no se añade y el backend respondería 403 — señal de que la config de despliegue está incompleta.
- El contrato (`/api/...` relativo) es idéntico en dev y en producción: la misma SPA funciona contra el proxy o contra la API publicada en el mismo origen.

## ADR-011 — Argon2id en el navegador con hash-wasm

### Estado

Accepted (2026-10-05)

### Contexto

ADR-004 fija Argon2id con dependencia WASM y Web Worker, pero no elegía la librería ni el momento. El login de Phase 4 exige derivar el verificador contra `prelogin` — sin derivación real no hay login real —, mientras que Phase 6 (Cryptography) está reservada al formato de cifrado del contenido.

### Decisión

1. **hash-wasm 4.12 (WASM, MIT)** como implementación de Argon2id en cliente. La ruta de autenticación cae en Phase 4 porque el login la necesita; Phase 6 se centra en la ruta de cifrado (Master Key, envoltura AES-256-GCM, versionado). *(Enmienda Phase 5):* la ruta de cifrado se adelantó a Phase 5 porque el Vault no funciona sin ella (ADR-012); Phase 6 se queda en versionado, migración y tests criptográficos.
2. **Web Worker dedicado por derivación** (`argon2.worker.ts`): cada login crea su worker, espera el resultado y lo termina — sin estado criptográfico vivo entre peticiones y sin bloquear la UI. La lógica vive en una función pura (`deriveVerifier`) para testearla sin worker.
3. **Parámetros exactamente los de `prelogin`** (por usuario); salida en binario y codificada a base64 en el cliente — hash-wasm no admite `outputType: 'base64'`.
4. **Invariante PHP ↔ JS anclado por vector fijo**: `sodium_crypto_pwhash` (Argon2id, p=1) y `hash-wasm` deben producir el mismo verificador; el mismo vector está en `derive-verifier.spec.ts` (frontend) y en `CreateDevUserCommandTest` (backend).
5. **Mientras no hay UI de registro, `app:create-dev-user`** crea usuarios de prueba simulando al cliente en PHP (`DevUserMaterialFactory`).

### Consecuencias

- Login end-to-end real desde Phase 4; el login y el registro comparten la misma derivación por definición.
- Los tests unitarios no pueden crear Workers (jsdom): `Verifier` es un servicio intercambiable en TestBed — un seam de testing, no una abstracción de producción.
- Si alguna vez divergen PHP y JS (versión de Argon2, params distintos), falla el vector en vez de fallar el login en producción con un 401 incomprensible.
- El envoltorio de la Vault Key que genera el comando no lleva AAD todavía: Phase 6 fijará el AAD exacto (ADR-005) y habrá que ajustar la factory. *(Enmienda Phase 5):* el AAD de la envoltura se fijó en ADR-012 y la factory se ajusta en Phase 5 — sin el mismo AAD, el unwrap del cliente fallaría.

## ADR-012 — Ruta de cifrado adelantada a Phase 5

### Estado

Accepted (2026-10-05)

### Contexto

ADR-011 dejó la ruta de cifrado (Master Key y envoltura de la Vault Key) para Phase 6, pero Phase 5 (Vault) no puede funcionar sin ella: la UI necesita descifrar nombres y títulos para enseñarlos, la búsqueda opera sobre títulos descifrados (DOMAIN regla 10) y el editor escribe payloads cifrados. Sin un adelanto mínimo, Phase 5 quedaría a medias. Se decide con el usuario: adelantar lo mínimo y dejar Phase 6 para consolidación.

### Decisión

1. **Se adelanta a Phase 5 el mínimo de la ruta de cifrado end-to-end**:
   1. Master Key = Argon2id (hash-wasm, mismo Web Worker) con los `encKdf` de `SessionResponse` — nunca los de autenticación (ADR-004, rutas independientes).
   2. Unwrap de la Vault Key con AES-256-GCM (Web Crypto) usando la Master Key.
   3. Cifrado y descifrado de todos los envelopes (nombres de vault, carpetas, títulos y payloads) con AES-256-GCM + AAD (ADR-005).
2. **AAD exacto por campo** — `{id, type, vaultId, v}` serializado a bytes con `JSON.stringify` en ese orden de claves:
   - `vault_name`: `id` y `vaultId` = el id del vault.
   - `folder_name`: `id` = carpeta, `vaultId` = su vault.
   - `title` / `payload`: `id` = secreto, `vaultId` = su vault.
   - `vault_key` (la envoltura de la Vault Key con la Master Key): `{type, v}` — es material de cuenta, no hay registro al que atarlo; la ligadura por usuario ya la aporta el salt exclusivo de la ruta de cifrado.
   El `type` es el **rol del campo**, no el `SecretType`: cambiar el tipo de un secreto no obliga a re-cifrar (el servidor no lo guarda en claro como parte del AAD).
3. **`DevUserMaterialFactory` ajusta la envoltura de la Vault Key en Phase 5** (añade el AAD): el unwrap del cliente exige que ambos mundos sellen igual.
4. **Enmienda a ADR-011**: la ruta de cifrado ya no es de Phase 6. Phase 6 queda en versionado y migración de envelopes, endurecimiento del formato y tests criptográficos.

### Consecuencias

- Phase 5 crece (backend + slice criptográfico + UI) y Phase 6 se reduce a consolidación — el orden del PLAN se mantiene.
- El AAD vende cada ciphertext a su hueco: reubicar ciphertexts entre registros o campos rompe el descifrado; mover un secreto de vault obliga a re-cifrar, moverlo de carpeta no (ADR-005).
- PHP (comando demo) y JS deben cifrar con el mismo AAD: se ancla con un vector compartido en ambos suites de tests, igual que el verificador (ADR-011, regla 4).

## ADR-013 — Vault: payload por tipo, UI en dos rutas, auto-lock y datos demo

### Estado

Accepted (2026-10-05)

### Contexto

Con el contrato (`openapi.yaml`) cerrado en Phase 0 y el slice criptográfico decidido en ADR-012, Phase 5 necesita fijar la forma interna del contenido de un secreto, la organización de la UI, la política de auto-lock y cómo generar datos de prueba. Todo se decide con el usuario antes de implementar.

### Decisión

1. **Payload con formulario fijo por tipo** (JSON en claro dentro de `encryptedPayload`, que el servidor ve como ciphertext opaco):
   - `password` → `{ username, password, notes }`
   - `api_key` · `credential` · `env_var` → `{ identifier, secret, notes }`
   - `secure_note` → `{ notes }`
   Campos strings; en MVP solo `password` es obligatorio en su tipo. Sin campos libres: los 5 tipos del enum quedan cubiertos con 3 formas.
2. **UI en dos rutas con tres paneles**: `/dashboard` (lista de vaults + crear) y `/vault/:id` (carpetas · lista de secretos con buscador · editor). Responsive en CSS puro: en móvil los paneles se apilan con navegación entre ellos. La estructura de ADR-007 no cambia (`features/…`, standalone, lazy, signals).
3. **Auto-lock: 15 minutos de inactividad** (cualquier interacción reinicia el timer). Al dispararse: se limpian Master Key, Vault Key y los datos descifrados de memoria, y aparece el prompt de Master Password. El unlock es 100% local (derive + unwrap, sin llamada al servidor); la sesión HTTP sigue viva. El timer solo corre estando desbloqueado; una recarga ya es bloqueo natural porque nada se persiste.
4. **Tras un login exitoso se desenvuelve la Vault Key automáticamente**: el usuario acaba de entregar la Master Password y no se guarda en ningún sitio; la derivación se hace en ese acto. Una recarga posterior vuelve a pedir el unlock.
5. **`app:create-dev-user` crea además un vault demo con 3 secretos** (password de ejemplo, api_key y nota), con nombres, títulos y payloads cifrados en PHP con la misma fórmula y AAD que el cliente (ADR-012), para poder probar lista, búsqueda y favoritos al instante.

### Consecuencias

- El servidor nunca valida el contenido de un payload (es ciphertext): la validación de contenido es solo cliente y la del servidor se limita a la forma del envelope (ADR-012 + contrato).
- El comando de desarrollo simula cada vez más al cliente: el vector PHP ↔ JS de ADR-011 se extiende a los envelopes.
- Auto-lock sin persistencia cumple FRONTEND.md (nada sensible en localStorage); el coste UX de los 15 minutos es una decisión explícita.
- Elegir formulario fijo por tipo significa que añadir campos nuevos en el futuro es una evolución aditiva del JSON de cada tipo, no un cambio de contrato.

## ADR-014 — Endurecimiento del formato de envelope y política de versiones

### Estado

Accepted (2026-10-06)

### Contexto

Phase 6, tras las enmiendas de ADR-011 y ADR-012: la ruta de cifrado vive en Phase 5 y esta fase queda en «versionado y migración de envelopes, endurecimiento del formato y tests criptográficos». Dos hechos abren el hueco:

- `decryptEnvelope` no mira `v` ni `alg`: un envelope con versión desconocida o algoritmo distinto se intenta igual con AES-256-GCM, y un `iv`/`ct` de longitud imposible solo produce el error genérico de Web Crypto.
- La migración perezosa de ADR-005 («los items se re-cifran en cliente cuando se descifran con versión antigua») está decidida pero sin procedimiento, y el servidor valida `IdenticalTo(1)`: evolucionar el formato exige un paso coordinado con el cliente.

Solo existe el formato v1 — no hay nada que migrar hoy. Se decide con el usuario entre construir el mecanismo con una versión sintética, o guard más procedimiento escrito.

### Decisión

1. **Guard de versiones en el descifrado.** `decryptEnvelope` hace dispatch sobre `v`: `1` → camino actual; cualquier otro → `CryptoError` con mensaje accionable (versión no soportada, actualiza la aplicación), nunca un intento de descifrado con una versión que no se entiende. La ruta de cifrado escribe siempre `v: 1` (constante `ENVELOPE_VERSION`).
2. **Validación de forma antes de invocar Web Crypto**, en este orden: versión → `alg === 'A256GCM'` → `iv` que decodifica a exactamente 12 bytes → `ct` con al menos los 16 bytes del tag GCM. Cada violación tiene su propio `CryptoError` (no el genérico), y un base64 inválido también sale como `CryptoError`: la UI nunca ve una excepción suelta.
3. **Procedimiento de evolución a vN (migración perezosa)** — se documenta ahora y se ejecutará cuando exista un vN real, sin código especulativo mientras:
   1. *Cliente:* registrar el handler de descifrado de vN−1, seguir leyendo lo viejo, re-cifrar con la versión vigente y persistirlo con el `PATCH` del recurso — al descubrir el item, no en un lote (ADR-005, DOMAIN regla 5).
   2. *Servidor primero:* relajar `#[Assert\IdenticalTo(1)]` de `Envelope` (y el `const` de `openapi.yaml`) a la lista explícita de versiones soportadas — un servidor que acepta v1+vN sigue siendo compatible con el cliente ya desplegado. Después se despliega el cliente que emite vN. En ese orden el rollback es seguro.
   3. Un envelope con versión fuera de la lista sigue siendo 422 en el servidor: la lista es explícita, nunca «lo intento y ya veremos».
4. **Tests criptográficos como puerta de la fase:** forma del envelope, versión y algoritmo desconocidos, unicidad del IV, round-trip con Unicode/emoji y payload largo, y un **KAT externo** — un vector conocido AES-256-GCM de fuente externa (NIST/W3C) descifrado con Web Crypto, tercera referencia independiente además de los vectores PHP ↔ JS (ADR-011, regla 4) y los de Argon2id.
5. **Lo que no se hace:** ni versión sintética ni hook de migración sin vN real; el servidor no valida longitudes decodificadas de `iv`/`ct` — el contrato las describe pero no las constriñe, y quien las garantiza antes de descifrar es el cliente con el punto 2. Los KDF params ya viajan por usuario en `prelogin`, así que derivar con otros parámetros futuros no toca este formato.

### Consecuencias

- Un envelope corrupto o de otra versión falla con un mensaje que dice qué pasa, en vez de un intento silencioso con la primitiva equivocada.
- El «cómo se evoluciona el formato» queda escrito antes de que exista un v2, y el orden servidor → cliente evita romper a los clientes ya desplegados.
- El KAT externo ancla la implementación de Web Crypto y nuestra serialización contra un tercero que no somos nosotros: si un día cambia la plataforma o el formato, falla un test, no la lectura de un vault real.
- `CryptoError` diferenciados por causa dejan a la UI en condiciones de distinguir «datos alterados» de «actualiza la aplicación» si algún día quiere hacerlo.

## ADR-015 — Generador de contraseñas, TOTP en el payload y backup JSON

### Estado

Accepted (2026-10-06)

### Contexto

Phase 7 (Advanced) trae tres features de cliente puro: `Generate Password`, `Configure TOTP` y `Verify TOTP` (DOMAIN §6) e `Import/export` (PLAN). El servidor sigue viendo envelopes opacos — ninguna toca el contrato. Tres preguntas de diseño resueltas con el usuario; TOTP enmienda las formas de payload de ADR-013, e import/export exige precisar que DOMAIN §7 sigue excluyendo la importación desde otros gestores.

### Decisión

1. **Generador de caracteres, 100% cliente** (función pura en `core/generator` + widget en el editor):
   - `crypto.getRandomValues` con selección **sin sesgo de módulo** (rechazo de bytes ≥ 256 − (256 mod n)).
   - Longitud configurable **4–128, por defecto 20**; clases `a-z`, `A-Z`, `0-9` y símbolos `!@#$%^&*()-_=+[]{}<>?/.,:;`, **todas activas por defecto**; opción «excluir ambiguos» (`0OoIl1|`) desactivada por defecto. Si no queda ninguna clase activa, no se genera (la UI deshabilita).
   - Garantías: al menos un carácter de cada clase activa y todos los caracteres del conjunto elegido — testeable unidad a unidad.
   - UI: en el campo `password` del editor, botones «Generar» (rellena el campo) y «Copiar»; la generación no sale del navegador.
2. **TOTP (RFC 6238) como campo opcional `totp` en el payload** — *enmienda de ADR-013*: las tres formas de payload ganan `totp?: string` (secreto base32 normalizado). El servidor jamás lo valida ni lo ve.
   - Se acepta pegar el secreto base32 o una URI `otpauth://` (se extrae `secret` y, si vienen, `digits`, `period` y `algorithm`; `issuer`/`label` se ignoran porque el título del secreto ya etiqueta). Defaults RFC: **6 dígitos, 30 s, SHA-1**, respetando los parámetros del URI (SHA-1/256/512 — Web Crypto los soporta).
   - Generación cliente: HMAC sobre el contador `⌊unix/period⌋` truncado (HOTP RFC 4226) con base32 propio (RFC 4648 sin padding).
   - **Configure** = pegar el secreto en el editor; **Verify** = introducir el código actual y la app lo comprueba contra ±1 ventana (desfase de reloj). La verificación es feedback de UI, no se persiste.
   - Visualización solo en el editor (código actual + cuenta atrás de1 s). KAT con los **vectores del RFC 6238** descargados del RFC, no de memoria.
3. **Backup JSON propio** (ni import de terceros):
   - *Export*: desde el estado descifrado (exige unlock), `{format: 'secrets-manager-backup', v: 1, exportedAt, vaults:[…]}` con nombres, títulos y payloads **en claro** — advertencia explícita en la UI y descarga manual (`a[download]`).
   - *Import*: lee el archivo, valida forma y versión (errores claros), y **crea recursos nuevos** (ids UUIDv4 del cliente) cifrando en cliente a través de los endpoints existentes. Sin merge: duplicar es el comportamiento esperado; un JSON con otra forma se rechaza.
   - Límite razonable de tamaño (10 MB) y progreso «n de m». Ningún cambio de contrato: se usan las rutas de vaults/folders/secrets de Phase 5.

### Consecuencias

- ADR-013 queda enmendado sin romper nada: `totp` ausente = sin TOTP (payloads existentes siguen válidos).
- El backup en claro es el artefacto más peligroso que puede generar el sistema: solo descarga manual, advertencia en la UI y recomendación de borrarlo tras restaurar.
- El TOTP introduce dependencia del reloj del dispositivo en tests y en producción (confiar en la hora local es una consecuencia aceptada del formato).
- Importar no migra ni fusiona: dos restauraciones = dos copias. La deduplicación queda fuera del MVP.

## ADR-016 — Audit log de operaciones sensibles con Messenger

### Estado

Accepted (2026-10-06)

### Contexto

DOMAIN regla 7 («auditar sin registrar el contenido secreto»), el caso `View Audit Log` de DOMAIN §6 y SECURITY §7 (lista de eventos y de prohibidos) ya fijan **qué** se audita; MODEL.md diseñó la tabla `audit_log` en Phase 2 para implementarla aquí. Falta la mecánica: quién escribe, cómo se expone y cómo aprovecha el proyecto Messenger — elegido con el usuario como uso productivo, porque el audit es el único trabajo asíncrono real de la fase (sin él no hay colas en el MVP).

### Decisión

1. **Eventos exactamente los de SECURITY §7**: `LoginSucceeded`, `LoginFailed`, `SecretCreated`, `SecretUpdated`, `SecretDeleted` — enum PHP `AuditEventType` sobre la columna `event VARCHAR(64)` (patrón D3).
2. **Esquema el de MODEL.md** (`audit_log`): `id` BIGINT AUTO_INCREMENT, `user_id` BIGINT NULL FK → user (CASCADE: borrar la cuenta borra su auditoría), `event`, `context` JSON — **solo** `{resourceType, resourceId}`, nunca títulos, payloads ni ciphertext (SECURITY §7 comprobado con test de regresión) —, `ip` VARCHAR(45) NULL, `created_at` DATETIME(6); índice `(user_id, created_at)`.
   - `LoginFailed` con email de cuenta existente → `user_id`; con email desconocido → `user_id NULL` (fila anónima para investigación directa en BD: el endpoint del dueño no la muestra, tal y como quedó diseñado en MODEL.md).
   - La IP se captura en el momento de publicar (en un worker async no hay `RequestStack`).
3. **Escritura vía Messenger**: `composer require symfony/messenger` (receta Flex). Mensaje `AuditLogMessage` (DTO readonly: evento, userId, context, ip) publicado por un servicio `Audit`; handler `#[AsMessageHandler]` que persiste. Los eventos de login entran por `#[AsEventListener]` sobre `AuthenticationSuccessEvent` y `LoginFailureEvent` — verificado en vendor: los dispara `AuthenticatorManager`, así que sirven para nuestro `LoginAuthenticator` custom —; los de secretos, desde `SecretService`.
   - Transportes: **sync en dev/test** (el handler corre en línea: sin worker, y un fallo se ve inmediato — fail-loud) y transporte **async por doctrine** preparado para producción con `messenger:consume audit` y reintentos; su activación queda ligada a ADR-009 (deploy).
4. **`GET /api/audit`** (añadido al `openapi.yaml` con esta decisión): paginado con `page` (≥ 1, por defecto 1) y `pageSize` (1–100, por defecto 50) vía `MapQueryString` — rangos fuera de tabla → 422 —; respuesta `{items, page, pageSize, total}` con los eventos **del usuario autenticado** ordenados por `created_at` DESC, y 401 sin sesión. El `context` se devuelve (es no sensible por definición). MVP sin purga: se guarda todo (retirada futura si crece).
5. **UI**: ruta `/audit` lazy (`features/audit`, estructura de ADR-007) con tabla — fecha, evento en español, IP, recurso — y paginación; enlace desde la cabecera.

### Consecuencias

- La regla 7 queda cumplida **y verificable**: test de regresión que crea un secreto con un título conocido y comprueba que la fila de auditoría no lo contiene.
- Robar la sesión da acceso a «qué se hizo», nunca a «qué es»: el log solo lleva tipo, ids, IP y timestamps.
- Dev/test sin proceso worker (sync en línea); producción exige desplegar `messenger:consume` — apunta a ADR-009, aún pendiente.
- Si el INSERT de auditoría falla en sync, la request falla (fail-loud); en transporte async el reintento lo cubre.
- Los intentos de login con email inexistente quedan como filas anónimas visibles solo en BD: es la consecuencia directa del diseño de MODEL.md.

## ADR-017 — Arquitectura de navegación y UX

### Estado

Accepted (2026-10-06)

### Contexto

Phase 7.5 dejó el lenguaje visual (`DESIGN-SYSTEM.md`), pero la navegación seguía siendo la de ADR-013: dos rutas sueltas (`/dashboard`, `/vault/:id`) con sidebar de salida rápida. Cada feature nueva habría tenido que inventar su hueco. El usuario definió la arquitectura completa en **`UX.md`** (raíz), que pasa a ser la fuente de verdad de la información: tres niveles (aplicación · vault · secreto), separación de global vs. contextual y reglas §25 para decidir si una feature merece ruta, acción o nada. Decisiones de detalle preguntadas y respondidas antes de implementar: alcance §28 completo con lo que existe hoy, etiquetas en español, detalle de secreto con pantalla propia, Tags omitidos hasta que existan, drawer en móvil (sin bottom-nav) y `UX.md` + este ADR como registro.

### Decisión

1. **`UX.md` en la raíz** como documento fuente (hermano de `DESIGN-SYSTEM.md`): rutas objetivo §26, jerarquía §24 y reglas §25. Este ADR solo fija lo que cambia en el código.
2. **Application Shell único para el área autenticada**: topbar + sidebar con grupos — Resumen (`/app`), Vaults (`/app/vaults`), Herramientas (Generador · Auditoría · Backups) y Cuenta (Seguridad · Ajustes). Las páginas públicas (`/login`) no montan sidebar. En móvil, el mismo shell con drawer + scrim (UX §2 lo admite; la bottom-nav de §23 queda futura).
3. **Mapa de rutas** (lazy, `authGuard` en todo lo autenticado):

   ```text
   /app                                Resumen (overview)
   /app/vaults                         lista de vaults + crear
   /app/vaults/:vaultId                contexto (tabs Secretos · Carpetas) → redirect a secrets
     /secrets                          lista con buscador, carpeta y favoritos
     /secrets/new                      editor (crear)
     /secrets/:secretId                detalle (vista)
     /secrets/:secretId/edit           editor (modificar)
     /folders                          carpetas (crear, renombrar, eliminar)
   /app/tools/password-generator       herramienta global
   /app/tools/audit                    ADR-016.5
   /app/tools/backups                  ADR-015.3
   /app/security                       estado y política de seguridad
   /app/settings                       ajustes (apariencia…)
   ```

   Rutas legacy → redirect: `/dashboard` → `/app`, `/vault/:id` → `/app/vaults`, `/audit` → `/app/tools/audit`; `''` y `**` → `/app`.
4. **Etiquetas en español** en toda la navegación (coherente con la UI existente): «Resumen», «Herramientas», «Cuenta», «Seguridad», «Ajustes».
5. **Sin funcionalidades ficticias** (UX §29.6): Tags no existen como modelo → ni pestaña ni ruta (la estructura queda preparada para añadirlos); Landing `/`, `/docs` y Register quedan fuera de esta tanda; búsqueda global (§22) y bottom-nav quedan futuras. El sidebar no lista destinos que no lleven a una pantalla real.
6. **Detalle de secreto con vista + edición** (UX §8): `…/secrets/:secretId` es una pantalla de solo lectura con acciones Editar · Copiar · Mostrar · Eliminar; `…/edit` abre `<app-secret-editor>`; «Nuevo» vive en `…/secrets/new`. **Enmienda el punto 2 de ADR-013** («dos rutas con tres paneles»): desaparecen los tres paneles y `VaultPage`; carpetas, secretos y editor pasan a rutas hijas de `/app/vaults/:vaultId` con tabs contextuales, no una segunda sidebar.
7. **Conteos sin descifrar**: los «X secretos · Y carpetas» de UX §5/§4 salen del metadata de `GET /vaults/:id/{secrets,folders}` (solo recuento, sin decrypt) vía `VaultState.loadStats()`; se limpian con el lock.

### Consecuencias

- `Dashboard` se parte en `VaultsList` (`/app/vaults`) y `Backups` (`/app/tools/backups`): el backup deja de convivir con la lista de vaults (UX §15).
- Las URLs antiguas redirigen dentro del Router: ningún bookmark se rompe, y el historial no se reescribe.
- Añadir una feature nueva exige antes decidir su nivel (global · vault · secreto) con las reglas de UX §25; si la respuesta no está clara, se actualiza `UX.md` primero y después se implementa.
- El sidebar deja de hacer de atajo a cada vault individual: los vaults se alcanzan desde `/app/vaults` (UX §3).
- La auditoría y el backup se vuelven herramientas globales, no atributos del dashboard: coinciden con su naturaleza (metadata del servidor y archivo en claro de toda la cuenta).

## ADR-018 — Sección pública: landing, registro y accesos

### Estado

Accepted (2026-10-07)

### Contexto

ADR-017 dejó la parte pública fuera de alcance (punto 5): Landing `/`, `/docs` y Register. El usuario pide ahora activarla con un alcance concreto: landing breve en `/` con los accesos de login y registro arriba a la derecha, `/login` y `/register` navegables con un back link, el mensaje zero-knowledge del login en un tooltip de info, y espacio dejado para los logos de marca que él subirá después. `UX.md` §19, §20 y §26 ya describen esta estructura — la fuente de verdad no cambia; lo que se amplía es el alcance de implementación. Decisión de alcance preguntada y respondida antes de tocar código: `/register` **funcional completa** (el backend ya expone `POST /auth/register` y el cliente tiene las primitivas cripto de ADR-004/005/012).

### Decisión

1. **Landing en `/`** (UX §20, deliberadamente pequeña: hero, features, nota de seguridad, CTA y footer) con `guestGuard`: con sesión abierta, `/` manda a `/app`. El wildcard pasa de `**` → `/app` a `**` → `''` (**enmienda del punto 3 de ADR-017**): las rutas desconocidas caen en la landing, que con sesión redirige al resumen. Los redirects legacy (`/dashboard`, `/audit`, `/vault/:id`) se conservan.
2. **Header público** (UX §20): sin sesión, arriba a la derecha «Iniciar sesión» y «Registrarse»; la marca del header apunta a `/` sin sesión y a `/app` con ella. El sidebar sigue sin montarse fuera de `/app` (ADR-017.2).
3. **`/register` funcional completa** con material generado en el cliente (ADR-002/004): salt aleatorio de 16 bytes por ruta (auth y enc nunca lo comparten), parámetros ADR-004 (m = 64 MiB, t = 3, p = 1 — los mismos que `DevUserMaterialFactory`), verificador y Master Key derivados en los workers de Argon2id, Vault Key aleatoria de 32 bytes envuelta con `VAULT_KEY_AAD` y `POST /auth/register`; después, login automático (el contrato dice «El cliente debe hacer login después»), auto-unlock y entrada en `/app`, el mismo camino que el login. La política de ≥12 caracteres se valida solo en cliente (ADR-008.7) y se pide confirmación de la Master Password porque no hay recuperación posible.
4. **Back link «Volver» a `/`** en `/login` y `/register`, más enlaces cruzados entre ambas páginas (UX §19). No se añade «¿Olvidaste tu contraseña?»: no existe endpoint ni puede existir en un modelo zero-knowledge (§29.6).
5. **El mensaje zero-knowledge del login pasa a un `InfoTip`** (botón `info` con `aria-expanded`/`aria-describedby` y contenido con `role="tooltip"`), reutilizado en el registro.
6. **Logos con fallback**: header, hero, tarjetas de auth y favicon apuntan a `frontend/public/brand/logo-wordmark.png`, `frontend/public/brand/logo-icon.png` (también como favicon) — la imagen solo se muestra tras su evento `load`; mientras tanto se ve la marca tipográfica actual, así que no hay imágenes rotas cuando los ficheros aún no existen. Los nombres de fichero los fija este ADR y los sube el usuario.
7. **`/docs` sigue fuera de alcance** (§29.6).

### Consecuencias

- `app.routes.spec.ts` actualiza sus aserciones de `''`/`**` (antes `→ /app`): el contrato de rutas de ADR-017.3 queda modificado por este ADR.
- Un registro que consigue el 201 pero falla el login posterior deja la cuenta creada: el reintento recibe 409 y el mensaje invita a iniciar sesión, que es el camino de recuperación natural.
- Los slots de logo son progresivos: sin los ficheros la app se ve completa con la marca tipográfica; al subirlos aparecen sin tocar código.

## Decisiones iniciales pendientes

- ADR-006 — Sesiones / cookies / tokens (resuelto en ADR-002, punto 5)
- ADR-009 — Despliegue
