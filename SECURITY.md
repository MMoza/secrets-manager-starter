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

Qué ve exactamente (decisión de metadata, `DOMAIN.md` regla 9):

- En claro: ids, tipo de secreto, estructura (vault/folder), timestamps, favorito, hash de credenciales de login.
- Cifrado: títulos, nombres de carpeta, contenido de los secretos.

La búsqueda no consulta la BD (es client-side), así que no se filtra información por ese canal.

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

Decisión (ADR-002): sesión server-side en cookie de Symfony.

- Cookie HttpOnly (no accesible desde JavaScript), Secure y SameSite=Lax.
- CSRF obligatorio en toda operación de mutación.
- Rotación del id de sesión al hacer login (mitiga session fixation).
- Expiración por idle timeout; logout invalida la sesión en servidor.
- La sesión autoriza únicamente la metadata permitida: **no** desbloquea el Vault. El Vault descifrado es estado del cliente, así que robar la cookie no da acceso al contenido en claro.

### Compromiso del servidor

Debe quedar claramente documentado qué puede conocer el servidor.

### Compromiso del dispositivo

Si el dispositivo está comprometido, el modelo zero-knowledge no puede garantizar seguridad completa.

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
