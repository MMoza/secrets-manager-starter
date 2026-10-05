# Security

> Este documento es obligatorio antes de implementar la criptografía.
>
> El proyecto no debe utilizarse para secretos reales hasta realizar una revisión de seguridad adecuada.

## 1. Objetivo

Diseñar un sistema donde el backend tenga la mínima capacidad posible para acceder al contenido sensible almacenado.

## 2. Modelo (decidido — ADR-003 a ADR-005)

```text
Master Password
       ↓ Argon2id (salt y params de la ruta de cifrado)
   Master Key ──────────→ Argon2id (salt y params de la ruta de auth)
       ↓                          ↓
   unwrap AES-GCM           Verificador ──→ Symfony API
       ↓                          ↓
   Vault Key (256 bits)         Hash Argon2id ──→ Database
       ↓
   AES-256-GCM + AAD
       ↓
   Títulos, carpetas y contenido
       ↓
   Symfony API (solo ciphertext + metadata)
       ↓
   Database
```

El navegador realiza todas las operaciones criptográficas sobre el contenido secreto.

## 3. No hacer

- No inventar algoritmos criptográficos.
- No utilizar MD5.
- No utilizar SHA-1 para almacenar contraseñas.
- No cifrar passwords con una clave fija del servidor.
- No almacenar Master Password.
- No registrar secretos en logs.
- No enviar secretos innecesariamente al servidor.
- No incluir secretos en URLs.
- No incluir secretos en analytics o error tracking.

## 4. Criptografía — decisiones cerradas (ADR-004 y ADR-005)

| Aspecto | Decisión |
|---|---|
| KDF del cliente | Argon2id vía WASM (hash-wasm), m = 64 MiB, t = 3, p = 1 |
| KDF del servidor | Argon2id nativo de PHP sobre el verificador, m = 64 MiB, t = 4 |
| Cifrado | AES-256-GCM vía Web Crypto |
| IV | aleatorio de 96 bits por operación (`getRandomValues`) |
| AAD | `{id, type, vaultId, v}` — ata cada ciphertext a su registro |
| Formato | envelope JSON versionado: `{v, alg, iv, ct}` (v1 actual) |
| Salt | aleatorio ≥128 bits, por usuario y por ruta; nunca secreto |

Reglas operativas:

- No inventar algoritmos: solo primitivas de plataforma.
- Nunca reutilizar un IV con la misma clave.
- Los salt/params de autenticación y de cifrado jamás se comparten.
- Los parámetros KDF se almacenan por usuario para migrarlos a futuro.

## 5. Threat model

Completado el 2026-10-05 tras los ADR-001 a ADR-005.

Activos: contenido de los secretos (títulos, carpetas, valores), la Vault Key en memoria del cliente, la sesión autenticada y la metadata estructural.

### Compromiso de base de datos

Un atacante obtiene la BD.

Objetivo: impedir que pueda recuperar directamente los secretos.

Qué ve exactamente (decisión de metadata, `DOMAIN.md` regla 9):

- En claro: ids, tipo de secreto, estructura (vault/folder), timestamps, favorito, hash de credenciales de login.
- Cifrado: títulos, nombres de carpeta, contenido de los secretos.

La búsqueda no consulta la BD (es client-side), así que no se filtra información por ese canal.

**Estado:** mitigada con aceptación parcial. Títulos y contenido están cifrados y la Vault Key está envuelta; el ataque restante es un crakeo offline del verificador Argon2id — contrarrestado con parámetros robustos y la política de contraseña fuerte (mínimo 12 caracteres, ADR-002).

### XSS

Un atacante ejecuta JavaScript dentro de la aplicación.

Impacto potencial: acceso al Vault desbloqueado.

Mitigaciones:

- CSP estricta
- escaping
- sanitización
- no utilizar `innerHTML` innecesariamente
- Angular como framework de UI
- Vault Key solo en memoria (nunca en localStorage/cookies accesibles a JS) + auto-lock (Phase 5)

**Estado:** con el Vault desbloqueado, un XSS activo compromete el contenido — es el riesgo residual inherente a cualquier gestor web y no se elimina del todo. Con el Vault bloqueado, el XSS solo obtiene metadata cifrada e inútil sin claves.

### Robo de sesión

Decisión (ADR-002): sesión server-side en cookie de Symfony.

- Cookie HttpOnly (no accesible desde JavaScript), Secure y SameSite=Lax.
- CSRF obligatorio en toda operación de mutación.
- Rotación del id de sesión al hacer login (mitiga session fixation).
- Expiración por idle timeout; logout invalida la sesión en servidor.
- La sesión autoriza únicamente la metadata permitida: **no** desbloquea el Vault. El Vault descifrado es estado del cliente, así que robar la cookie no da acceso al contenido en claro.

### Compromiso del servidor

Qué conoce el servidor (ADR-003, punto 6): email, hash Argon2id del verificador, salt/params de ambas rutas, Vault Key envuelta, metadata estructural y ciphertext.

Qué no conoce: Master Password, Vault Key en claro, títulos, nombres de carpeta ni contenido.

**Riesgo residual crítico:** un servidor comprometido puede servir JavaScript malicioso y robar la Master Password en cuanto el usuario la teclea. Mitigaciones: dependencias mínimas y pineadas, CSP estricta; como evolución futura, builds reproducibles y SRI. Es la limitación conocida de cualquier gestor web.

### Compromiso del dispositivo

Si el dispositivo está comprometido, el modelo zero-knowledge no puede garantizar seguridad completa.

**Estado:** aceptado — fuera del modelo de amenazas.

### Cadena de suministro

Dependencias (npm/composer) o el propio bundle servido comprometidos → código malicioso con acceso a la Master Password.

Mitigaciones:

- Dependencias mínimas: la única crítica es hash-wasm (Argon2id).
- Versiones pineadas y auditoría antes de actualizar (`npm audit`, `composer audit` en CI — Phase 8).
- Sin CDN para código criptográfico: todo se empaqueta en el bundle.

## 6. Recuperación

### Decisión (2026-10-05)

Sin recuperación en MVP:

- No existe reset de Master Password.
- No se guarda key escrow (clave envuelta) en el servidor.
- Si el usuario pierde la Master Password, el contenido cifrado es **irrecuperable**: consecuencia explícita y aceptada del modelo zero-knowledge.
- La cuenta puede borrarse y recrearse desde cero.

Problema fundamental, ya decidido:

> si la Master Password es necesaria para descifrar el Vault y se pierde, no existe recuperación del contenido.

Evolución futura posible (fuera del MVP): recovery kit descargable — una clave de recuperación que envuelve la Encryption Key y que solo el usuario guarda.

## 7. Auditoría

Registrar eventos como:

- LoginSucceeded
- LoginFailed
- SecretCreated
- SecretUpdated
- SecretDeleted

Nunca registrar:

- password
- API key
- token
- ciphertext completo
- Master Password
