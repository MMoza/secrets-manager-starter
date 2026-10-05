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

Antes de implementar:

- [x] Threat model revisado
- [x] Primitive choices documentadas
- [x] Key derivation definida
- [x] Encryption format versionado
- [ ] Tests criptográficos
- [x] Documentar pérdida de Master Password

Después:

- [ ] Implementar encryption
- [ ] Implementar decryption
- [ ] Integrar Web Crypto API
- [ ] Migración de versiones

## Phase 7 — Advanced

- [ ] Password generator
- [ ] TOTP
- [ ] Audit log
- [ ] Import/export
- [ ] Messenger
- [ ] Notifications
- [ ] CLI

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
