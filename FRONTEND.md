# Frontend — Angular

> Decisión formalizada en **ADR-007** (`DECISIONS.md`).

## Objetivo

Aprender Angular desde cero construyendo una SPA real.

## Arquitectura inicial

```text
src/app/
├── core/
│   ├── auth/
│   ├── http/
│   └── guards/
│
├── shared/
│   ├── components/
│   ├── pipes/
│   └── models/
│
├── features/
│   ├── auth/
│   ├── dashboard/
│   ├── vault/
│   ├── secrets/
│   └── folders/
│
└── layout/
```

## Conceptos Angular a aprender

Orden recomendado:

1. Components
2. Templates
3. Data binding
4. Inputs / Outputs
5. Services
6. Dependency Injection
7. Routing
8. HttpClient
9. Reactive Forms
10. Signals
11. RxJS
12. Guards
13. Interceptors
14. Testing

## Estado

No introducir NgRx inicialmente.

Primero aprender:

- Signals
- servicios
- estado local
- estado de feature

Evaluar un state manager únicamente si el proyecto lo necesita.

## Seguridad frontend

- Nunca almacenar Master Password en localStorage.
- Evitar persistir claves criptográficas sin una decisión explícita.
- Minimizar tiempo de desbloqueo.
- Bloquear automáticamente tras inactividad.
- No mostrar secretos por defecto.
- Evitar copiar secretos al clipboard más tiempo del necesario.
- Limpiar estados sensibles cuando se bloquea el Vault.
