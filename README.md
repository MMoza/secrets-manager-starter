# Secrets Manager

Gestor personal de contraseñas, secrets y credenciales construido como proyecto de aprendizaje con:

- **Backend:** Symfony + PHP
- **Frontend:** Angular + TypeScript
- **Base de datos:** MySQL 8.4 (LTS)
- **Arquitectura:** modular, orientada a dominio
- **Objetivo de seguridad:** diseño zero-knowledge para el contenido secreto siempre que sea viable.

## Objetivo

Construir una aplicación realista para aprender Symfony y Angular desde cero, aprovechando conocimientos previos de PHP, Laravel, APIs, SQL y arquitectura.

La aplicación permitirá almacenar de forma segura:

- Contraseñas
- API keys
- Credenciales
- Notas privadas
- Variables de entorno
- Secrets de proyectos
- Datos de servidores

## Principios

1. La seguridad tiene prioridad sobre la comodidad.
2. No se inventará criptografía.
3. Los secretos no se almacenarán en texto plano.
4. La lógica de negocio no vivirá en controllers.
5. Angular no contendrá reglas de negocio del backend.
6. Las decisiones importantes quedarán documentadas antes de implementar.
7. El proyecto debe ser comprensible y mantenible por otra persona.

## Documentación

- `DOMAIN.md` — lenguaje ubicuo, dominio y reglas.
- `ARCHITECTURE.md` — arquitectura técnica y límites.
- `SECURITY.md` — modelo de amenazas y decisiones criptográficas.
- `API.md` — contrato inicial de la API.
- `openapi.yaml` — contrato OpenAPI 3.1 de la API.
- `FRONTEND.md` — arquitectura Angular.
- `PLAN.md` — roadmap de implementación.
- `DECISIONS.md` — decisiones arquitectónicas relevantes.
- `MODEL.md` — modelo de datos y persistencia.
- `TODO.md` — tareas pendientes.
- `logs/` — development log, un archivo por fase de `PLAN.md`.

## Estado

Fase 0 (diseño) completa. No utilizar todavía para almacenar secretos reales.
