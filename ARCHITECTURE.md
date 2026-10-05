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
