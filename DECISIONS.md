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

## Decisiones iniciales pendientes

- ADR-002 — Autenticación
- ADR-003 — Modelo zero-knowledge
- ADR-004 — Algoritmo de KDF
- ADR-005 — Algoritmo de cifrado
- ADR-006 — Sesiones / cookies / tokens
- ADR-007 — Estructura Angular
- ADR-008 — Despliegue
