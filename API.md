# API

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

Crea un usuario: email + salt/parámetros + verificador.

### POST /api/auth/login

Verifica el verificador enviado. Si es correcto, crea la sesión (cookie HttpOnly) y rota el id de sesión.

### POST /api/auth/logout

Cierra la sesión (invalida en servidor).

## Vault

### GET /api/vaults

Lista los Vaults del usuario (regla 8: múltiples Vaults personales).

### GET /api/vaults/{id}

Obtiene un Vault.

### POST /api/vaults/{id}/unlock

Inicializa/desbloquea el Vault según el modelo criptográfico definitivo (ADR-003 / ADR-005).

### POST /api/vaults/{id}/lock

Bloquea el Vault localmente.

Nota: no hay endpoint de búsqueda — la búsqueda es client-side (regla 10).

## Secrets

### GET /api/secrets

Lista secretos.

Devuelve solo metadata estructural en claro (regla 9): id, tipo, timestamps, pertenencia, favorito, título cifrado, payload cifrado. Nunca contenido en claro.

### POST /api/secrets

Crea un secreto cifrado. El título viaja cifrado (regla 9).

Ejemplo conceptual:

```json
{
  "type": "password",
  "encryptedTitle": "...",
  "encryptedPayload": "...",
  "nonce": "...",
  "version": 1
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

Crea una carpeta.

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
