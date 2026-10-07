# Implementation Plan

## Phase 0 — Diseño

- [x] Definir dominio
- [x] Definir modelo de amenazas
- [x] Decidir modelo de autenticación
- [x] Decidir modelo criptográfico
- [x] Definir API inicial
- [x] Definir arquitectura Angular

## Phase 1 — Symfony Foundation

Objetivos de aprendizaje:

- [x] Crear proyecto Symfony
- [x] Entender estructura
- [x] Routing
- [x] Controllers
- [x] Dependency Injection
- [x] Services
- [x] Configuration
- [x] Environment variables
- [x] Symfony Profiler
- [x] Console

Resultado:

API mínima funcionando. ✅ `GET /api/health` + tests verdes.

## Phase 2 — Persistence

- [x] Doctrine
- [x] Entities
- [x] Repositories
- [x] Migrations
- [x] Associations
- [x] Transactions
- [x] Unit of Work

Resultado:

Persistencia de usuarios, Vaults y metadata. ✅ Agregado completo con
`doctrine:schema:validate` en verde y **5 tests, 27 assertions OK**.

## Phase 3 — Authentication

- [x] Registration
- [x] Login
- [x] Logout
- [x] Session management
- [x] Password hashing
- [x] Authorization
- [x] Rate limiting

Resultado:

`lint:container` en verde y **22 tests, 119 assertions OK** (flujo completo HTTP: register → prelogin → login → session → logout, con 404/409/422/401/429/204 verificados contra `openapi.yaml`).

## Phase 4 — Angular Foundation

- [x] Crear proyecto
- [x] Components
- [x] Routing
- [x] Services
- [x] Dependency Injection
- [x] HttpClient
- [x] Forms
- [x] Signals
- [x] Guards
- [x] Interceptors

Resultado:

Login + dashboard. ✅ Login real end-to-end contra la API (prelogin → verificador Argon2id en Web Worker → login → sesión restaurada al cargar) con dashboard protegido por guards; **12 tests frontend (Vitest) y 25 tests backend, 126 assertions OK**, más smoke test por HTTP a través del proxy del dev-server.

## Phase 5 — Vault

- [x] Secret entity
- [x] CRUD metadata
- [x] Folders
- [x] Search
- [x] UI responsive
- [x] Auto-lock

Resultado:

`/dashboard` (lista de vaults + crear) y `/vault/:id` en tres paneles — carpetas · secretos con buscador · editor de formulario fijo por tipo — con nombres, títulos y payloads cifrados en cliente (AES-256-GCM + AAD de ADR-012), unlock y auto-lock de 15 min 100% cliente, auto-unlock tras login y vault demo en `app:create-dev-user` con vectores PHP ↔ JS anclados en ambos suites. **Backend 38 tests, 351 assertions OK; frontend 40 tests (Vitest) OK**, `lint:container` y `ng build` en verde.

## Phase 6 — Cryptography

*(Alcance enmendado en ADR-011/012: encryption, decryption e integración con Web Crypto API se adelantaron a Phase 5 — el Vault no funciona sin ellos. A Phase 6 le quedan tests criptográficos, versionado/migración y endurecimiento del formato.)*

Antes de implementar:

- [x] Threat model revisado
- [x] Primitive choices documentadas
- [x] Key derivation definida
- [x] Encryption format versionado
- [x] Tests criptográficos
- [x] Documentar pérdida de Master Password

Después:

- [x] Implementar encryption *(Phase 5, ADR-012)*
- [x] Implementar decryption *(Phase 5, ADR-012)*
- [x] Integrar Web Crypto API *(Phase 5, ADR-012)*
- [x] Endurecimiento del formato (guard de versión y forma del envelope, ADR-014)
- [x] Migración de versiones (procedimiento servidor → cliente en ADR-014)

Resultado:

`decryptEnvelope` y `unwrapVaultKey` validan forma y versión antes de invocar Web Crypto — versión desconocida, algoritmo que no sea A256GCM, IV sin 96 bits, ciphertext sin los 16 B del tag o base64 roto saltan cada uno con su propio `CryptoError` (nada llega a la API genérica) —, y ADR-014 escribe el procedimiento de evolución a vN: servidor relajando `IdenticalTo(1)` primero, cliente después, re-cifrado perezoso al descubrir. Puerta de fase con la batería completa: dispatch, forma, unicidad del IV con el IV autenticado por el tag, round-trip Unicode/emoji/10 KB y **KAT externo del suite oficial WPT** verificado antes con OpenSSL — tercera referencia junto a los vectores PHP ↔ JS y los de Argon2id. **Backend 38 tests, 351 assertions OK; frontend 49 tests (Vitest) OK**, `lint:container` y `ng build` en verde.

## Phase 7 — Advanced

*(Alcance cerrado con el usuario: **CLI** está en DOMAIN §7 (fuera del MVP) y **Notifications** no tiene caso de uso en DOMAIN §6 — los dos quedan fuera de la fase.)*

- [x] Password generator
- [x] TOTP
- [x] Audit log
- [x] Import/export
- [x] Messenger
- ~~Notifications~~ — sin caso de uso en DOMAIN §6
- ~~CLI~~ — fuera del MVP (DOMAIN §7)

Resultado:

Tres features 100% cliente (ADR-015) y el audit del servidor (ADR-016). Generador de contraseñas local en el editor (selección sin sesgo de módulo, las cuatro clases por defecto, exclusión de ambiguos opcional); TOTP RFC 6238 con base32 propio — KAT con los vectores del Appendix B del RFC 6238 y del RFC 4648, **descargados del RFC** — y campo opcional `totp` en el payload en forma mixta (base32 si todo es default, URI otpauth normalizada si hay parámetros no por defecto), Verify contra la ventana ±1 como feedback de UI y cuenta atrás de 1 s solo en el editor; backup JSON en claro con export desde el estado descifrado e import que crea recursos nuevos con ids del cliente — carpetas remapeadas, sin fusión, 10 MB de límite y progreso «n de m» — en una sección del dashboard; audit log con los 5 eventos de SECURITY §7 escritos vía Messenger (sync en dev/test, transporte doctrine listo para ADR-009), `GET /api/audit` paginado y página `/audit` enlazada en la cabecera. Puerta de fase: **backend 44 tests, 421 assertions OK; frontend 102 tests (Vitest, 18 ficheros) OK**, `lint:container`, `ng build` y `doctrine:schema:validate` en verde (dev y test).

## Phase 7.5 — Design System

*(Entrada insertada sin renumerar: la Phase 8 sigue siendo Quality, como la anuncian los logs anteriores. Especificación previa en `DESIGN-SYSTEM.md` y reskin de todo el frontend sobre ella.)*

Antes de implementar:

- [x] `DESIGN-SYSTEM.md` completo (identidad, tokens, componentes, dark/light, responsive, accesibilidad, lenguaje visual)
- [x] Decisiones de implementación preguntadas al usuario: Tailwind v4 + tokens, dark por defecto con toggle, layout topbar + sidebar, fuentes vía `@fontsource`

Después:

- [x] Tokens CSS (primitivos + semánticos por `[data-theme]`) mapeados a utilidades con `@theme inline`
- [x] Tipografías Inter / JetBrains Mono autocontenidas (sin CDNs)
- [x] Layout: topbar 56px, sidebar 248px, drawer + scrim en móvil
- [x] `<app-icon>` con la geometría de Lucide incrustada
- [x] Toggle de tema claro/oscuro persistido
- [x] Reskin de login, unlock, dashboard, vault, editor de secretos y auditoría
- [x] Primitivas globales reutilizables: `btn`, `card`, `badge`, `field-error`, `form-error`, `hint`, `page-title`
- [ ] Logos de marca (pendientes del usuario: favicon y wordmark gráfico)
- [ ] Verificación visual con navegador conectado

Resultado:

`DESIGN-SYSTEM.md` en la raíz y el frontend entero reskinado: cero literales de color fuera de `styles.css` (todo `var(--…)` o utilidades), iconos Lucide en lugar de glifos, naranja reservado a CTAs/activos/foco y estados semánticos en verde/rojo. **8 commits** (`a78fbf4`…`ba54ec8`) y puerta de fase en verde: `ng build` (producción, presupuestos OK) y **frontend 113 tests (21 ficheros) OK**.

## Phase 7.6 — UX & Information Architecture

*(Entrada insertada sin renumerar: la Phase 8 sigue siendo Quality, como la anuncian los logs anteriores. Fuente de verdad en `UX.md` (raíz) y registro de la decisión en `DECISIONS.md → ADR-017`.)*

Antes de implementar:

- [x] `UX.md` en la raíz con el documento «UX & Information Architecture» completo (verbatim): si la estructura cambia, se actualiza primero ahí
- [x] ADR-017 en `DECISIONS.md`: Application Shell, separación global vs. contextual, mapa de rutas `/app` completo y enmienda de ADR-013 (los tres paneles pasan a lista + detalle con rutas propias)
- [x] Decisiones preguntadas al usuario antes de tocar código: alcance §28 completo con las features existentes, `UX.md` verbatim + ADR-017, detalle de secreto con pantalla propia y editor en ruta hermana, etiquetas de navegación en español, Tags omitidos hasta que existan, drawer en móvil sin bottom-nav (landing, `/docs` y registro fuera de alcance)

Después:

- [x] Mapa de rutas: `/app`, `/app/vaults`, `/app/vaults/:vaultId/{secrets,secrets/new,secrets/:secretId,secrets/:secretId/edit,folders}`, `/app/tools/{password-generator,audit,backups}`, `/app/security`, `/app/settings`, todos con `authGuard`; redirects legacy `/dashboard` → `/app`, `/vault/:vaultId` → `/app/vaults/:vaultId` (conservando el id), `/audit` → `/app/tools/audit`, `''`/`**` → `/app`
- [x] Application Shell: la marca del header lleva a `/app` y el sidebar se agrupa en Resumen · Vaults · Herramientas · Cuenta, sin lista de vaults en el menú ni ítems ficticios (§29.6)
- [x] Páginas nuevas: Overview `/app` (§4), lista de vaults `/app/vaults` con recuentos (§5), backups en `/app/tools/backups` (§15), generador standalone (§13), Seguridad (§16) y Ajustes (§17)
- [x] Contexto de vault (§6-§9): `VaultLayout` con unlock, nombre + recuento y pestañas Secretos · Carpetas; lista con buscador, filtro de carpeta y favoritos; detalle en ruta propia (campos por tipo enmascarados, copiar/mostrar, editar y eliminar con confirmación); formulario crear/editar en rutas hermanas; carpetas con recuentos y CRUD; `VaultPage` eliminado
- [x] `VaultState.loadStats()` cuenta desde metadata sin descifrar; etiquetas de eventos compartidas en `shared/audit-events.ts` y icono `settings` añadido al mapa de Lucide
- [ ] Verificación visual con navegador conectado

Resultado:

**3 commits temáticos** (`291d95c` docs(ux), `d56102f` feat(nav), `aeeb205` feat(vault)) y cierre documental en este `docs(ux)`; puerta en verde: **frontend 153 tests (32 ficheros) OK** y `ng build` sin warnings (el aviso de presupuesto de `vault-page.css` desapareció con la eliminación del componente).

## Phase 7.7 — Sección pública (landing · registro)

*(Entrada insertada sin renumerar: la Phase 8 sigue siendo Quality, como la anuncian los logs anteriores. `UX.md` no cambia — §19, §20 y §26 ya describían esta sección; el registro de la decisión está en `DECISIONS.md → ADR-018`.)*

Antes de implementar:

- [x] ADR-018 en `DECISIONS.md`: landing `/` con `guestGuard`, wildcard `**` → `''` (enmienda de ADR-017.3), header público con los dos accesos, registro funcional completo, back links, `InfoTip` para el mensaje zero-knowledge y slots de logo con fallback
- [x] Decisión de alcance preguntada y respondida con el usuario: `/register` **funcional completa** (material generado en cliente, `POST /auth/register`, login automático → `/app`)
- [x] Nombres de logo fijados en el ADR para que el usuario los suba: `frontend/public/brand/logo-wordmark.png` y `frontend/public/brand/logo-icon.png` (también de favicon)

Después:

- [x] Registro (ADR-018.3): `wrapVaultKey` (32 bytes crudos sellados con `VAULT_KEY_AAD`, espejo de `unwrapVaultKey`) sobre `encryptEnvelopeBytes`; `Auth.register()` con salt aleatorio de 16 bytes por ruta (auth y enc nunca comparten) y params ADR-004 (65536/3/1); `AuthApi.register()`; página `/register` con email + Master Password + confirmación (política ≥12 caracteres solo en cliente, ADR-008.7), errores 409/422/429 traducidos y auto-unlock → `/app`
- [x] Landing `/` (UX §20): hero con wordmark y los dos accesos, tres garantías reales, nota «Sin recuperación posible», CTA final y footer; `**` → `''`
- [x] Header público: marca con slot de wordmark y destino `/` sin sesión (`/app` con ella), «Entrar/Iniciar sesión» + «Registrarse» arriba a la derecha, hamburger solo con sesión (sin sidebar no hay drawer)
- [x] Login pulido: back link «Volver», mensaje zero-knowledge movido al `InfoTip` (`aria-expanded`/`aria-describedby` + `role="tooltip"`), enlace a registro y slot de `logo-icon.png`
- [x] Favicon → `brand/logo-icon.png` (mismo fichero que el icono de las tarjetas)
- [ ] Verificación visual con navegador conectado

Resultado:

**4 commits** (`b48913c` docs(ux), `fb821a3` feat(auth), `3a9159b` feat(public) y este cierre documental); puerta en verde: **frontend 174 tests (36 ficheros) OK** y `ng build` sin warnings.

## Phase 8 — Quality

- [ ] Unit tests
- [ ] Integration tests
- [ ] API tests
- [ ] Angular tests
- [ ] E2E
- [ ] PHPStan
- [ ] PHP-CS-Fixer
- [ ] ESLint
- [ ] CI
- [ ] Docker
- [ ] Security audit

## Regla

No avanzar una fase si no se entiende el concepto principal que se está practicando.
