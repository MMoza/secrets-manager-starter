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

### POST /api/auth/register

Crea un usuario.

### POST /api/auth/login

Autentica al usuario.

### POST /api/auth/logout

Cierra la sesión.

## Vault

### GET /api/vault

Obtiene el Vault actual.

### POST /api/vault/unlock

Inicializa/desbloquea el Vault según el modelo criptográfico definitivo.

### POST /api/vault/lock

Bloquea el Vault localmente.

## Secrets

### GET /api/secrets

Lista secretos.

Importante: definir qué información puede devolver el backend sin descifrar contenido.

### POST /api/secrets

Crea un secreto cifrado.

Ejemplo conceptual:

```json
{
  "type": "password",
  "title": "Example",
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

Renombra una carpeta.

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
