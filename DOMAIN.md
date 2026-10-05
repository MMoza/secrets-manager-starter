# Domain — Secrets Manager

## 1. Propósito

El sistema permite a una persona almacenar y gestionar información sensible de forma segura.

El concepto central es el **Vault**: un espacio privado que contiene secretos.

## 2. Lenguaje ubicuo

### User

Persona que utiliza la aplicación.

### Vault

Contenedor lógico de secretos perteneciente a un usuario.

### Secret

Información sensible almacenada dentro de un Vault.

Tipos iniciales:

- Password
- API Key
- Credential
- Secure Note
- Environment Variable

### Folder

Agrupación lógica de secretos.

### Secret Item

Representación persistida de un secreto dentro del Vault.

### Master Password

Credencial utilizada por el usuario para desbloquear el Vault.

No debe almacenarse en texto plano.

### Encryption Key

Clave criptográfica derivada o protegida a partir de la credencial del usuario.

No debe almacenarse de forma recuperable en el backend.

## 3. Agregados iniciales

### Vault

Responsabilidades:

- contener secretos
- contener carpetas
- garantizar invariantes del Vault
- gestionar operaciones sobre sus elementos

### Secret

Representa una unidad de información sensible.

Debe tener:

- identificador
- tipo
- título
- contenido cifrado
- metadatos necesarios
- timestamps

## 4. Value Objects candidatos

- UserId
- VaultId
- SecretId
- FolderId
- SecretType
- SecretTitle
- EncryptedPayload
- EncryptionVersion

## 5. Reglas de negocio iniciales

1. Un usuario debe tener acceso únicamente a sus Vaults.
2. Un Secret pertenece a un único Vault.
3. Un Secret no puede existir fuera de un Vault.
4. El contenido sensible de un Secret no se almacena en claro.
5. El sistema debe poder evolucionar el formato criptográfico mediante versiones.
6. El borrado de un Secret debe ser una operación explícita.
7. Las operaciones sensibles deben poder auditarse sin registrar el contenido secreto.

## 6. Casos de uso

### Autenticación

- Register User
- Login
- Logout
- Refresh/renew session
- Change authentication credentials

### Vault

- Create Vault
- Get Vault
- Lock Vault
- Unlock Vault

### Secrets

- Create Secret
- Get Secret
- Update Secret
- Delete Secret
- List Secrets
- Move Secret
- Search Secrets

### Folders

- Create Folder
- Rename Folder
- Delete Folder
- Move Secret to Folder

### Seguridad

- Generate Password
- Configure TOTP
- Verify TOTP
- View Audit Log

## 7. Fuera del MVP

No implementar inicialmente:

- Compartición entre usuarios
- Organización/equipos
- Browser extension
- Mobile apps
- CLI
- Importación desde otros password managers
- Sincronización offline avanzada
- Recuperación de Vault mediante terceros

## 8. Preguntas abiertas

- ¿Un usuario puede tener varios Vaults?
- ¿Habrá Vault personal y Vaults compartidos?
- ¿Qué metadatos pueden permanecer en claro?
- ¿Necesitamos búsqueda sobre campos cifrados?
- ¿Cómo funcionará la recuperación de cuenta?
- ¿Qué ocurre si el usuario pierde la Master Password?
