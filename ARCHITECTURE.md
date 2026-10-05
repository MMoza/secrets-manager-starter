# Architecture

## 1. Objetivo

Separar claramente el dominio de los detalles técnicos de Symfony, Doctrine y Angular.

## 2. Backend

Propuesta inicial:

```text
src/
├── Domain/
│   ├── User/
│   ├── Vault/
│   ├── Secret/
│   └── Folder/
│
├── Application/
│   ├── Authentication/
│   ├── Vault/
│   ├── Secret/
│   └── Folder/
│
├── Infrastructure/
│   ├── Persistence/
│   ├── Security/
│   └── Symfony/
│
└── UI/
    └── Http/
```

### Decisión — ubicación de las entidades (2026-10-05, Fase 2)

Las entidades de persistencia viven en `src/Entity/` con atributos ORM,
siguiendo la estructura por defecto de la recipe de `doctrine/bundle`
(`config/packages/doctrine.yaml` mapea `App\Entity` desde `src/Entity`):

```text
src/
├── Entity/          User, Vault, Folder, Secret (+ TimestampableTrait)
├── Repository/      repositorios Doctrine
├── Enum/            SecretType (backed enum, D4)
├── Doctrine/Types/  DateTimeMicroImmutableType (D5)
└── ...
```

Se eligió la convención estándar de Symfony en lugar de `src/Domain/`
puro: evita lucha contra Flex/Autowiring y mantiene el mapping en un
solo sitio. La separación DDD completa (dominio sin Doctrine) queda
pendiente del *Domain skeleton* de `TODO.md` — si se adopta, las
entidades se moverían a `src/Domain/` con el mapping re configurado.

### Domain

No depende de Symfony ni Doctrine.

Contiene:

- entidades
- value objects
- reglas de negocio
- domain services
- domain events

### Application

Orquesta casos de uso.

Ejemplo:

```text
CreateSecret
    ↓
Command
    ↓
Application Service
    ↓
Domain
    ↓
Repository
```

### Infrastructure

Implementa detalles técnicos:

- Doctrine
- persistencia
- criptografía
- filesystem
- Symfony adapters
- Messenger

### UI

Adaptadores de entrada:

- HTTP controllers
- Console commands
- otros transportes futuros

## 3. Controllers

Los controllers deben ser delgados.

```text
HTTP Request
    ↓
Controller
    ↓
DTO / Command
    ↓
Application Service
    ↓
Domain
```

No deben contener lógica de negocio.

## 4. Frontend

Propuesta:

```text
src/app/
├── core/
├── shared/
├── features/
│   ├── auth/
│   ├── vault/
│   ├── secrets/
│   └── folders/
└── layout/
```

Los componentes deben centrarse en UI y composición.

La comunicación HTTP debe estar encapsulada en servicios.

## 5. Dependencias

Regla:

```text
Domain
  ↑
Application
  ↑
Infrastructure / UI
```

El dominio no debe conocer Symfony.

## 6. Testing

Capas:

- Unit tests → Domain
- Application tests → Use cases
- Integration tests → Doctrine / Infrastructure
- API tests → HTTP
- E2E → Angular + backend

## 7. Decisión pendiente

Evaluar si utilizar Symfony como API pura con Angular separado o integrar ambos proyectos mediante una estrategia de despliegue conjunta.
