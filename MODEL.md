# Data Model

Modelo de persistencia (MySQL 8.4 + Doctrine) derivado de las decisiones ya cerradas:

- `DOMAIN.md` reglas 1-10 (qué está en claro y qué no)
- ADR-001 (MySQL), ADR-002 (auth), ADR-003 (jerarquía de claves), ADR-004 (KDF), ADR-005 (cifrado)

Los campos marcados **cifrados** contienen el envelope JSON `{v, alg, iv, ct}` de ADR-005. El servidor jamás recibe plaintext de esos campos.

## 1. Entidades

### user

| Campo | Tipo | Notas |
|---|---|---|
| `id` | BIGINT UNSIGNED AUTO_INCREMENT PK | identificador interno, no necesita UUID |
| `email` | VARCHAR(255) UNIQUE NOT NULL | normalizado a minúsculas; en claro (es el identificador de login) |
| `verifier_hash` | VARCHAR(255) NOT NULL | hash Argon2id del verificador (ADR-002/004) |
| `auth_kdf_salt` | VARCHAR(64) NOT NULL | ≥128 bits, ruta de autenticación |
| `auth_kdf_memory` | INT NOT NULL | Argon2id m (KiB) |
| `auth_kdf_time` | INT NOT NULL | Argon2id t |
| `auth_kdf_threads` | INT NOT NULL | Argon2id p |
| `enc_kdf_salt` | VARCHAR(64) NOT NULL | ≥128 bits, ruta de cifrado — nunca compartida con la de auth |
| `enc_kdf_memory` | INT NOT NULL | parámetros de la ruta de cifrado |
| `enc_kdf_time` | INT NOT NULL | |
| `enc_kdf_threads` | INT NOT NULL | |
| `wrapped_vault_key` | JSON NOT NULL | envelope AES-GCM de la Vault Key (ADR-003) |
| `created_at` | DATETIME(6) NOT NULL | |
| `updated_at` | DATETIME(6) NOT NULL | |

Parámetros KDF por usuario en claro para poder migrarlos individualmente (ADR-004, punto 4).

### vault

| Campo | Tipo | Notas |
|---|---|---|
| `id` | CHAR(36) PK | UUID v4 **generado por el cliente** (AAD de ADR-005) |
| `user_id` | BIGINT UNSIGNED FK → user | ON DELETE CASCADE |
| `encrypted_name` | JSON NOT NULL | **cifrado** — el nombre de Vault no figura en la metadata en claro de la regla 9 |
| `created_at` | DATETIME(6) NOT NULL | |
| `updated_at` | DATETIME(6) NOT NULL | |

En el registro se crea un Vault por defecto («Personal»), también desde el cliente.

### folder

| Campo | Tipo | Notas |
|---|---|---|
| `id` | CHAR(36) PK | UUID v4 generado por el cliente |
| `vault_id` | CHAR(36) FK → vault | ON DELETE CASCADE |
| `encrypted_name` | JSON NOT NULL | **cifrado** (decisión de metadata) |
| `created_at` | DATETIME(6) NOT NULL | |
| `updated_at` | DATETIME(6) NOT NULL | |

Plano en MVP: sin subcarpetas (posible evolución añadiendo `parent_id`).

### secret

| Campo | Tipo | Notas |
|---|---|---|
| `id` | CHAR(36) PK | UUID v4 generado por el cliente (AAD) |
| `vault_id` | CHAR(36) FK → vault | ON DELETE CASCADE |
| `folder_id` | CHAR(36) NULL FK → folder | ON DELETE **SET NULL** — ver decisión D3 |
| `type` | VARCHAR(32) NOT NULL | en claro: `password`, `api_key`, `credential`, `secure_note`, `env_var` |
| `favorite` | TINYINT(1) NOT NULL DEFAULT 0 | en claro (regla 9) |
| `encrypted_title` | JSON NOT NULL | **cifrada** (regla 9) |
| `encrypted_payload` | JSON NOT NULL | **cifrada** (regla 4) |
| `created_at` | DATETIME(6) NOT NULL | |
| `updated_at` | DATETIME(6) NOT NULL | |

### audit_log — Phase 7 (diseñada ahora, implementada después)

| Campo | Tipo | Notas |
|---|---|---|
| `id` | BIGINT UNSIGNED AUTO_INCREMENT PK | |
| `user_id` | BIGINT UNSIGNED NULL FK → user | NULL para eventos anónimos (LoginFailed sin cuenta) |
| `event` | VARCHAR(64) NOT NULL | `LoginSucceeded`, `LoginFailed`, `SecretCreated`, `SecretUpdated`, `SecretDeleted`… |
| `context` | JSON | solo metadata no sensible: id del recurso, tipo. **Nunca** password, verificador, token ni ciphertext (SECURITY §7) |
| `ip` | VARCHAR(45) NULL | IPv6 incluida |
| `created_at` | DATETIME(6) NOT NULL | |

### symfony_sessions

Tabla de sesiones de Symfony (handler Doctrine), gestionada por el framework — no se diseña a mano.

## 2. Relaciones

```text
user 1 ──── N vault 1 ──── N folder
                 │               ▲
                 │               │ folder_id (NULL al borrar carpeta)
                 └──── N secret ─┘
```

- Borrar un **user** borra todo lo suyo (CASCADE).
- Borrar un **vault** borra sus folders y secrets (CASCADE).
- Borrar una **folder** devuelve sus secrets a la raíz (`SET NULL`) — nunca borra contenido en cascada.
- Un **secret** no puede existir sin vault (regla 3): `vault_id` es NOT NULL.

## 3. Índices

| Tabla | Índice |
|---|---|
| `user` | UNIQUE(`email`) |
| `vault` | (`user_id`) |
| `folder` | (`vault_id`) |
| `secret` | (`vault_id`), (`vault_id`, `folder_id`), (`vault_id`, `favorite`) |
| `audit_log` | (`user_id`, `created_at`) |

La búsqueda no usa índices de texto: es client-side (regla 10).

## 4. Decisiones de modelado

- **D1 — Nombres cifrados:** los de Vault y Folder van cifrados porque la regla 9 solo autoriza en claro ids, tipo, timestamps, pertenencia y favorito.
- **D2 — UUIDs en cliente:** `vault`, `folder` y `secret` usan UUID v4 generado por el cliente porque el AAD de ADR-005 los necesita antes de cifrar. El servidor valida formato y pertenencia.
- **D3 — Borrado seguro de carpeta:** `SET NULL` en `folder_id`; el borrado de contenido siempre explícito (regla 6).
- **D4 — `type` como VARCHAR, no ENUM de MySQL:** la validación vive en un backed enum de PHP; los `ENUM` de MySQL son incómodos de alterar en migraciones (riesgo apuntado en ADR-001).
- **D5 — `DATETIME(6)`, no `TIMESTAMP`:** sin el límite de 2038, precisión de microsegundos. *Implementación (2026-10-05): DBAL 4 formatea datetime con `'Y-m-d H:i:s'` (sin µs) y su DDL ignora la precisión, así que usamos el tipo custom `datetime_micro_immutable` (lectura/escritura con µs) y el `(6)` se aplica a mano en el SQL de las migraciones — declararlo en el tipo hace bucle infinito en `schema:validate`/`diff` porque la introspección solo ve el tipo base `datetime`.*
- **D6 — Envelopes en columnas JSON:** aprovecha el tipo `JSON` de MySQL 8 (sin `JSONB`, suficiente aquí — ADR-001). *Nota: MySQL reordena las claves de los objetos JSON en su formato binario — los valores vuelven intactos pero no en el mismo orden; los envelopes se comparan por igualdad de contenido, no de orden.*
- **D7 — CHAR(36) para UUIDs:** legibilidad por encima de rendimiento en MVP; optimización posible a `BINARY(16)` sin romper nada (sería una migración interna).
- **D8 — utf8mb4:** collation por defecto de MySQL 8 — emojis y cualquier Unicode en metadata en claro.
