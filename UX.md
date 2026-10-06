# mln-vaults — UX & Information Architecture

## Objetivo

Definir una estructura de navegación estable para que `mln-vaults` pueda
crecer desde un pequeño password manager hasta una herramienta completa
para developers.

Principios:

- Separar claramente marketing, autenticación y aplicación.
- Separar funcionalidades globales de funcionalidades propias de un
  Vault.
- No añadir funcionalidades futuras al menú hasta que existan.
- Mantener un Application Shell único.
- Toda nueva feature debe tener una ruta y un nivel claro dentro de la
  arquitectura.

---

## 1. Estructura general

```text
PUBLIC
├── Landing
├── Login
├── Register
└── Docs

AUTHENTICATED APP
├── Overview
├── Vaults
│   ├── Secrets
│   ├── Folders
│   └── Tags
├── Tools
│   ├── Password Generator
│   ├── Audit Log
│   └── Backups
├── Security
└── Settings
```

---

## 2. Application Shell

Una vez autenticado, todas las páginas utilizan el mismo shell:

```text
┌─────────────────────────────────────────────────────────────┐
│ mln-vaults             Search        Lock   user@example   │
├────────────────┬────────────────────────────────────────────┤
│ Overview       │                                            │
│ Vaults         │                                            │
│                │                 PAGE CONTENT               │
│ TOOLS          │                                            │
│ Generator      │                                            │
│ Audit Log      │                                            │
│ Backups        │                                            │
│                │                                            │
│ ACCOUNT        │                                            │
│ Security       │                                            │
│ Settings       │                                            │
└────────────────┴────────────────────────────────────────────┘
```

Desktop:

- Sidebar persistente de aproximadamente 240–280px.
- Topbar con búsqueda global, lock y usuario.
- Sidebar colapsable en el futuro.
- Mobile: drawer o navegación inferior.

No crear una navegación distinta para cada página.

---

## 3. Sidebar

Primera versión:

```text
mln-vaults

⌂ Overview
▣ Vaults

TOOLS
⌘ Password Generator
◷ Audit Log
↓ Backups

ACCOUNT
◇ Security
⚙ Settings

🔒 Lock
user@example.com
```

No mostrar todavía elementos como TOTP, CLI, Browser Extension, Sharing
o Teams si no existen.

---

## 4. Overview

Ruta:

```text
/app
```

Es la pantalla posterior al login.

Debe ser pequeña y útil:

- saludo/contexto
- número de secretos
- número de Vaults
- actividad reciente
- acciones rápidas

Ejemplo:

```text
Good morning

Tus secretos están seguros.

[ Secrets ] [ Vaults ] [ Security ]

Recientes
- GitHub
- AWS
- Stripe

Acciones rápidas
[ Nuevo secreto ]
[ Generar password ]
[ Crear carpeta ]
```

No convertir el dashboard en una colección de estadísticas innecesarias.

---

## 5. Vaults

Ruta:

```text
/app/vaults
```

La pantalla actual de `Tus vaults` debe convertirse en esta sección.

```text
Vaults

[ + Nuevo vault ]

Trabajo
24 secretos · 6 carpetas
Actualizado hace 5 min

Personal
18 secretos · 4 carpetas
Actualizado ayer
```

Mostrar como mínimo:

- nombre
- cantidad de secretos
- cantidad de carpetas
- última modificación

El backup que actualmente aparece en esta pantalla debe salir de aquí.

---

## 6. Dentro de un Vault

Ruta:

```text
/app/vaults/:vaultId
```

Un Vault contiene:

```text
Secrets
Folders
Tags
```

Usar breadcrumb y/o tabs contextuales, no una segunda sidebar.

Ejemplo:

```text
Trabajo / Secrets

[ Secrets ] [ Folders ] [ Tags ]
```

El usuario debe saber siempre en qué Vault está trabajando.

---

## 7. Secrets

Ruta:

```text
/app/vaults/:vaultId/secrets
```

Pantalla principal de gestión de secretos.

Debe permitir:

- listar
- buscar
- filtrar
- ordenar
- crear
- editar
- eliminar
- favoritos
- mover a carpeta
- tags

Ejemplo:

```text
Trabajo

[ Buscar secretos... ] [ Filtros ] [ + Nuevo secreto ]

Todos  Credenciales  API Keys  Notas  Servidores

GitHub
milon@example.com
DEV

AWS Console
milon-dev
CLOUD

Stripe API
sk_live_••••••
API

PostgreSQL
postgres://••••••
DATABASE
```

---

## 8. Secret Detail

Ruta:

```text
/app/vaults/:vaultId/secrets/:secretId
```

Cada secreto tiene una pantalla propia.

Mostrar:

- título
- tipo
- username
- password/secret
- URL
- notas
- tags
- metadata
- última modificación

Acciones:

```text
[ Editar ]
[ Copiar ]
[ Mostrar ]
[ Eliminar ]
```

No crear una pantalla de edición gigantesca dentro de un modal.

---

## 9. Folders

Ruta:

```text
/app/vaults/:vaultId/folders
```

Las carpetas pertenecen a un Vault.

Ejemplo:

```text
Trabajo

Development
  GitHub
  GitLab
  APIs

Infrastructure
  AWS
  Cloudflare

Servers
  Production
  Staging
```

Las carpetas organizan secretos; no deben convertirse en otro sistema
de navegación complejo.

---

## 10. Tags

Ruta:

```text
/app/vaults/:vaultId/tags
```

Tags para clasificación transversal:

```text
DEV
PROD
CLOUD
API
DATABASE
PERSONAL
WORK
IMPORTANT
```

Los tags deben poder utilizarse posteriormente como filtros.

---

## 11. Favorites

Inicialmente no necesita una página propia.

Preferir:

```text
Secrets
  All
  Favorites
```

Solo crear `/app/favorites` si el uso real justifica una sección
independiente.

---

## 12. Tools

Las herramientas son globales y no pertenecen a ningún Vault.

```text
TOOLS
├── Password Generator
├── Audit Log
└── Backups
```

Futuras posibilidades:

- TOTP Generator
- Password Health
- Breach Check
- Import
- Export
- CLI
- Browser Extension

---

## 13. Password Generator

Ruta:

```text
/app/tools/password-generator
```

Debe funcionar independientemente de crear un secreto.

```text
Password Generator

┌────────────────────────────────────┐
│ 7fK!qP2#xL9@...             [ ⧉ ] │
└────────────────────────────────────┘

Length [────────●──────] 24

☑ Uppercase
☑ Lowercase
☑ Numbers
☑ Symbols

[ Generate ]

[ Usar al crear secreto ]
```

La generación debe ser independiente de un Vault.

---

## 14. Audit Log

Ruta:

```text
/app/tools/audit
```

La auditoría es transversal y pertenece al sistema de seguridad.

Ejemplo:

```text
10:32  Secret viewed     GitHub
10:28  Secret updated    AWS
10:10  Login successful
09:52  Vault unlocked    Work
09:30  Secret created    Stripe
```

Nunca registrar passwords, API keys, contenido de secretos ni ciphertext
innecesario.

---

## 15. Backups

Ruta:

```text
/app/tools/backups
```

La funcionalidad de backup actualmente visible en `Tus vaults` debe
moverse aquí.

Separar claramente:

```text
Export
Import
```

y explicar las implicaciones de seguridad.

Ejemplo:

```text
Backups

Export your encrypted vault data.

[ Export backup ]

Restore backup

[ Import backup ]

Security warning
Store exported files securely.
```

Si en el futuro existe exportación en claro, debe ser una operación
diferente, explícita y con confirmación.

---

## 16. Security

Ruta:

```text
/app/security
```

Configuración y estado de seguridad de la cuenta.

Futuras secciones:

```text
Master password
Two-factor authentication
Active sessions
Trusted devices
Security events
Auto-lock
Recovery
```

Debe estar separada de Settings generales.

---

## 17. Settings

Ruta:

```text
/app/settings
```

Agrupar:

```text
General
- Appearance
- Language
- Notifications

Security
- Authentication
- Sessions
- Auto-lock

Vaults
- Default vault
- Default folder

Integrations
- Browser extension
- API access

Advanced
- Developer settings
```

No hacer una única pantalla con todas las opciones.

---

## 18. Browser Extension

No implementar todavía como navegación principal.

Futuro:

```text
/app/settings/integrations/browser-extension
```

Aquí se podrá gestionar:

- instalación
- estado de conexión
- autofill
- dominios permitidos
- configuración de lock

---

## 19. Authentication

Las páginas públicas tienen un layout distinto.

```text
/
├── /login
├── /register
└── /docs
```

No mostrar el sidebar autenticado en estas páginas.

### Login

Interfaz mínima:

```text
mln-vaults

Welcome back

Email
[                         ]

Password
[                         ]

[ Login ]

Forgot password?
Create account
```

### Register

Mantenerlo igualmente simple y pedir únicamente los datos necesarios.

---

## 20. Landing

La landing inicial debe ser deliberadamente pequeña:

```text
Header
Hero
Features
Security
Developer focused
How it works
CTA
Footer
```

Header:

```text
mln-vaults

Features
Security
Docs

[ Login ]
[ Create account ]
```

No convertirla todavía en una web corporativa enorme.

---

## 21. Lock vs Logout

Son conceptos diferentes y deben mantenerse así.

### Lock

Mantiene la sesión pero elimina/descarta el estado sensible local.

```text
Vault locked

Enter your master password

[ Unlock ]
```

### Logout

Finaliza la sesión.

```text
Session closed
```

El botón de Lock debe ser accesible desde el Application Shell.

---

## 22. Global Search

Futuro:

```text
/app/search
```

Shortcut:

```text
Cmd/Ctrl + K
```

Buscar:

- secrets
- folders
- tags
- vaults

La búsqueda debe respetar el modelo criptográfico. No diseñar una
arquitectura que obligue a enviar secretos descifrados al backend.

---

## 23. Mobile

En mobile no intentar reproducir literalmente el sidebar desktop.

Prioridad:

```text
Home
Vaults
Search
Tools
Settings
```

Las acciones secundarias pueden aparecer mediante drawer.

Las tablas deben convertirse en listas/cards.

---

## 24. Jerarquía UX

La aplicación debe respetar tres niveles:

```text
LEVEL 1 — APPLICATION

Overview
Vaults
Tools
Security
Settings


LEVEL 2 — VAULT

Secrets
Folders
Tags


LEVEL 3 — SECRET

View
Edit
Metadata
```

Esto evita mezclar:

```text
Account
Vault
Secret
Tool
```

en la misma navegación.

---

## 25. Reglas para nuevas features

Antes de añadir una feature:

1. ¿Es global o pertenece a un Vault?
2. ¿Es una herramienta, configuración o recurso?
3. ¿Se utiliza frecuentemente?
4. ¿Necesita página propia?
5. ¿Puede ser una acción contextual?
6. ¿Debe aparecer en navegación?

Ejemplos:

```text
Password Generator
→ Global / Tool / página propia

Create Secret
→ Acción contextual dentro de Vault

Edit Secret
→ Acción contextual dentro de Secret

Browser Extension
→ Integration dentro de Settings

Audit
→ Global / Security / página propia
```

No añadir enlaces al sidebar simplemente porque exista una nueva
funcionalidad.

---

## 26. Rutas objetivo

```text
PUBLIC

/
├── /login
├── /register
└── /docs


APP

/app

/app/vaults
/app/vaults/:vaultId
/app/vaults/:vaultId/secrets
/app/vaults/:vaultId/secrets/:secretId
/app/vaults/:vaultId/folders
/app/vaults/:vaultId/tags

/app/tools/password-generator
/app/tools/audit
/app/tools/backups

/app/security
/app/settings
```

---

## 27. MVP UX

La primera versión no necesita más navegación que:

```text
PUBLIC
├── Landing
├── Login
└── Register

APP
├── Overview
├── Vaults
│   ├── Secrets
│   ├── Folders
│   └── Tags
├── Password Generator
├── Audit Log
├── Backups
├── Security
└── Settings
```

Esto proporciona una estructura suficiente para crecer sin sobrediseñar.

---

## 28. Orden de implementación

### 1. Application Shell

Implementar:

- Sidebar
- Topbar
- Main content
- Lock
- User menu

### 2. Vaults

Mover la pantalla actual a:

```text
/app/vaults
```

### 3. Dashboard

Crear:

```text
/app
```

### 4. Vault context

Crear:

```text
Vault
├── Secrets
├── Folders
└── Tags
```

### 5. Backups

Mover desde la pantalla actual a:

```text
/app/tools/backups
```

### 6. Password Generator

Crear:

```text
/app/tools/password-generator
```

### 7. Audit

Crear:

```text
/app/tools/audit
```

### 8. Account

Crear:

```text
/app/security
/app/settings
```

Aunque inicialmente tengan pocas opciones.

---

## 29. Regla para el agente de implementación

Este documento define la **arquitectura UX**, no obliga a implementar
todas las funcionalidades inmediatamente.

El agente debe:

1. respetar el Application Shell
2. respetar las rutas
3. separar global vs Vault
4. reutilizar componentes del Design System
5. no introducir navegación paralela
6. no añadir funcionalidades ficticias al menú
7. dejar preparada la arquitectura para futuras features
8. mantener la UX coherente entre desktop y mobile

Si una decisión técnica requiere modificar esta estructura, actualizar
primero este documento.

---

## 30. Resultado buscado

La sensación final debe ser:

```text
                 mln-vaults
                      │
        ┌─────────────┼─────────────┐
        │             │             │
      Vaults        Tools         Account
        │             │             │
   ┌────┼────┐    ┌───┼────┐    ┌──┼────┐
   │    │    │    │   │    │    │  │    │
Secrets Folders Tags Gen Audit Backup Security Settings
```

La navegación debe resultar sencilla para alguien que acaba de
registrarse, pero no debe obligarnos a rediseñar el Application Shell
cuando `mln-vaults` incorpore nuevas capacidades.
