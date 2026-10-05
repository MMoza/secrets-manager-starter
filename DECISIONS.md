# Architecture Decision Records

Aquí se registrarán decisiones importantes.

Formato:

```text
## ADR-001 — Título

### Estado

Proposed / Accepted / Rejected / Superseded

### Contexto

¿Por qué necesitamos tomar esta decisión?

### Decisión

¿Qué hemos decidido?

### Consecuencias

¿Qué ventajas y costes introduce?
```

## ADR-001 — Base de datos

### Estado

Accepted

### Contexto

El README dejaba la base de datos como decisión abierta («PostgreSQL/MySQL, decidir durante la implementación»). Era ADR-001 pendiente. Hay que fijarla antes de Phase 2 (Persistence) para configurar Doctrine, migrations y docker-compose.

### Decisión

MySQL 8.4 (LTS) como motor de base de datos.

- Doctrine ORM lo soporta de forma equivalente a PostgreSQL.
- Alinea con el stack del futuro puesto de trabajo (Symfony + MySQL es el combo habitual en entornos PHP corporativos).
- docker-compose usa la imagen oficial `mysql:8.4`.

### Consecuencias

- `docker-compose.yml` pasa de `postgres:17` a `mysql:8.4` (puerto 3306).
- No se dispondrá de `JSONB` ni de los tipos avanzados de PostgreSQL; irrelevante para este proyecto (la metadata es relacional y los secretos cifrados van como texto/blob).
- Diferencias a vigilar en Doctrine: tipos `json`/`enum`, longitud de claves, collations.
- La criptografía zero-knowledge es independiente del motor: no afecta a esta decisión.

## ADR-002 — Autenticación

### Estado

Accepted (2026-10-05)

### Contexto

`DOMAIN.md` define los casos Register User, Login, Logout, Refresh session y Change credentials. El modelo es zero-knowledge y el usuario quiere UX de credencial única (como Bitwarden): la misma contraseña para entrar y para descifrar. Hay que decidirlo antes de Phase 3 (Symfony Security).

### Decisión

1. **Credencial única.** La Master Password es también la credencial de login. El usuario solo gestiona una contraseña.
2. **Verificador, nunca la credencial en claro.** El cliente deriva de la Master Password un verificador de autenticación (KDF y salt propios) y solo envía ese verificador al servidor. El servidor guarda su hash con Argon2id.
3. **Rutas de derivación independientes.** El verificador de autenticación y la Encryption Key usan KDF, salt y parámetros distintos, nunca compartidos. El detalle criptográfico se fija en ADR-004/ADR-005.
4. **Flujo de login en dos pasos:** `prelogin` (el servidor devuelve salt y parámetros KDF del verificador) → `login` (el cliente deriva y envía el verificador).
5. **Sesión:** cookie de sesión de Symfony (stateful, revocable en servidor): HttpOnly, Secure, SameSite=Lax, rotación de id al login y protección CSRF obligatoria en toda mutación.
6. **Sin 2FA de login en MVP.** El TOTP del PLAN (Phase 7) es una feature de generación de códigos, no 2FA de acceso.

### Consecuencias

- UX de una sola contraseña, consistente con productos reales.
- El servidor nunca ve la Master Password en claro; cumple el principio 3 del README.
- **Riesgo asumido:** con la BD robada, un atacante dispone del verificador para atacar offline. Si recupera la Master Password, obtiene login y contenido. Mitigaciones: Argon2id con parámetros robustos y una política de contraseña fuerte (mínimo 12 caracteres).
- Cambiar la Master Password implica re-cifrar todo el Vault en cliente y actualizar el verificador — operación costosa, documentar en la UI.
- La sesión de login **no** desbloquea el Vault: el Vault desbloqueado es estado del cliente. Robar la cookie no da acceso al contenido descifrado (sí a la metadata permitida).
- Acoplado a ADR-004/005: la separación de rutas de KDF es condición de seguridad, no un detalle.

## Decisiones iniciales pendientes

- ADR-003 — Modelo zero-knowledge
- ADR-004 — Algoritmo de KDF
- ADR-005 — Algoritmo de cifrado
- ADR-006 — Sesiones / cookies / tokens (resuelto en ADR-002, punto 5)
- ADR-007 — Estructura Angular
- ADR-008 — Despliegue
