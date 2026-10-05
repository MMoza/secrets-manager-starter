# Security

> Este documento es obligatorio antes de implementar la criptografía.
>
> El proyecto no debe utilizarse para secretos reales hasta realizar una revisión de seguridad adecuada.

## 1. Objetivo

Diseñar un sistema donde el backend tenga la mínima capacidad posible para acceder al contenido sensible almacenado.

## 2. Modelo inicial

Propuesta:

```text
Master Password
       ↓
     KDF
       ↓
Encryption Key
       ↓
Encrypt / Decrypt locally
       ↓
Encrypted payload
       ↓
Symfony API
       ↓
Database
```

El navegador debería realizar las operaciones criptográficas sobre el contenido secreto cuando sea compatible con el modelo elegido.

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

## 4. Criptografía

Investigar y documentar antes de implementar:

- Argon2id
- AES-256-GCM
- Web Crypto API
- generación segura de random values
- salt
- nonce/IV
- key derivation
- key wrapping
- versionado criptográfico

## 5. Threat model inicial

Amenazas a considerar:

### Compromiso de base de datos

Un atacante obtiene la BD.

Objetivo: impedir que pueda recuperar directamente los secretos.

### XSS

Un atacante ejecuta JavaScript dentro de la aplicación.

Impacto potencial: acceso al Vault desbloqueado.

Mitigaciones:

- CSP
- escaping
- sanitización
- no utilizar `innerHTML` innecesariamente
- Angular como framework de UI

### Robo de sesión

Evaluar:

- cookies HttpOnly
- Secure
- SameSite
- CSRF
- expiración
- rotación

### Compromiso del servidor

Debe quedar claramente documentado qué puede conocer el servidor.

### Compromiso del dispositivo

Si el dispositivo está comprometido, el modelo zero-knowledge no puede garantizar seguridad completa.

## 6. Recuperación

Problema fundamental:

Si la Master Password es necesaria para descifrar el Vault y se pierde:

> posiblemente no exista recuperación del contenido.

No implementar recuperación hasta decidir explícitamente el modelo.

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
