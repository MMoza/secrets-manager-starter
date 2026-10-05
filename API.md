# API

> Contrato formal y vinculante: **`openapi.yaml`** (OpenAPI 3.1, validado con Redocly).
> Este documento describe la intención y el contexto de cada endpoint.

## Convenciones

Base:

```text
/api
```

Formato:

```text
application/json
```

## Authentication

Autenticación por cookie de sesión (ADR-002). El cliente envía siempre un verificador derivado de la Master Password — nunca la credencial en claro.

### POST /api/auth/prelogin

Dado un email, devuelve salt y parámetros KDF del verificador de autenticación.

### POST /api/auth/register

Crea un usuario con material generado en el cliente:

- email
- salt y parámetros KDF de autenticación + verificador
- salt y parámetros KDF de cifrado + Vault Key envuelta (ADR-003)

### POST /api/auth/login

Verifica el verificador enviado. Si es correcto, crea la sesión (cookie HttpOnly), rota el id de sesión y devuelve el material para desenvolver la Vault Key (salt/params de cifrado + clave envuelta).

### POST /api/auth/logout

Cierra la sesión (invalida en servidor).

## Vault

### GET /api/vaults

Lista los Vaults del usuario (regla 8: múltiples Vaults personales).

### GET /api/vaults/{id}

Obtiene un Vault.

Nota: desbloquear/bloquear es estado 100% del cliente (ADR-003) — no hay endpoints de unlock/lock, porque el servidor no participa en esa operación ni guarda estado de desbloqueo. Tampoco hay endpoint de búsqueda: la búsqueda es client-side (regla 10).

## Secrets

### GET /api/secrets

Lista secretos.

Devuelve solo metadata estructural en claro (regla 9): id, tipo, timestamps, pertenencia, favorito, título cifrado, payload cifrado. Nunca contenido en claro.

### POST /api/secrets

Crea un secreto cifrado. El id lo genera el cliente (UUID v4) y el título viaja cifrado (regla 9). Cada campo cifrado usa el envelope versionado de ADR-005 y se sella con AAD `{id, type, vaultId, v}`.

Ejemplo conceptual:

```json
{
  "id": "uuid-v4-generado-por-el-cliente",
  "type": "password",
  "encryptedTitle": { "v": 1, "alg": "A256GCM", "iv": "...", "ct": "..." },
  "encryptedPayload": { "v": 1, "alg": "A256GCM", "iv": "...", "ct": "..." }
}
```

### GET /api/secrets/{id}

Obtiene un secreto.

### PUT /api/secrets/{id}

Actualiza un secreto.

### DELETE /api/secrets/{id}

Elimina un secreto.

## Folders

### GET /api/folders

Lista carpetas.

### POST /api/folders

Crea una carpeta. El id lo genera el cliente (UUID v4); el nombre viaja cifrado (regla 9).

### PUT /api/folders/{id}

Renombra una carpeta (el nuevo nombre viaja cifrado — regla 9).

### DELETE /api/folders/{id}

Elimina una carpeta.

## Contrato

Todos los endpoints deben definir:

- request
- response
- errores
- autorización
- validación
- idempotencia cuando corresponda
