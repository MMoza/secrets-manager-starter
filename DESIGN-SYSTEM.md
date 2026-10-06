# DESIGN-SYSTEM — mln-vaults

> Sistema de diseño completo de **mln-vaults**: gestor de contraseñas, API keys,
> credenciales, secrets, variables de entorno y notas privadas para developers.
>
> Identidad: **SECURITY + DEVELOPER TOOL + MODERN SAAS + PRIVACY**.
> Estética objetivo: *"Linear + GitHub + developer tooling + security"* con
> identidad propia. Equilibrio: **70% SaaS profesional / 20% developer tooling /
> 10% security visual language**.
>
> Stack de implementación previsto: **Angular + TypeScript + Tailwind CSS +
> CSS variables**. Este documento es la especificación que guía esa
> implementación.

---

## Índice

1. [Brand identity](#1-brand-identity)
2. [Color tokens](#2-color-tokens)
3. [Typography tokens](#3-typography-tokens)
4. [Spacing scale](#4-spacing-scale)
5. [Border radius](#5-border-radius)
6. [Shadows](#6-shadows)
7. [Iconography](#7-iconography)
8. [Buttons](#8-buttons)
9. [Inputs](#9-inputs)
10. [Forms](#10-forms)
11. [Cards](#11-cards)
12. [Badges](#12-badges)
13. [Navigation](#13-navigation)
14. [Tables](#14-tables)
15. [Modals](#15-modals)
16. [Toasts](#16-toasts)
17. [Empty states](#17-empty-states)
18. [Loading states](#18-loading-states)
19. [Security components](#19-security-components)
20. [Secret components](#20-secret-components)
21. [Dark mode](#21-dark-mode)
22. [Light mode](#22-light-mode)
23. [Responsive rules](#23-responsive-rules)
24. [Accessibility](#24-accessibility)
25. [Developer-specific visual language](#25-developer-specific-visual-language)

---

## 1. Brand identity

### 1.1 Nombre

- Nombre completo: **mln-vaults** (siempre en minúsculas, con guion).
- Wordmark particionado:
  - `mln-` → color oscuro de texto (`--color-text` según tema; en oscuro `#F8FAFC`, en claro `#0F172A`).
  - `vaults` → naranja de marca `#F97316`.
- En la práctica, el wordmark se implementa como un `<span class="brand">` con
  dos hijos, nunca como imagen, para que escale y respete contraste en ambos temas.

### 1.2 Logotipo

- Candado estilizado:
  - **Cuerpo**: hexagonal / tipo escudo.
  - **Relleno**: gradiente naranja — `#FB923C` (arriba/luces) → `#F97316` (medio) → `#EA580C` (zonas profundas), con matices **rojo/naranja** (`#EF4444` solo en las zonas más profundas del gradiente, sutil).
  - **Arco del candado**: oscuro (`#0F172A` en tema claro / `#080B10` en tema oscuro, o bien neutro `#0F172A` siempre para consistencia).
  - **Keyhole**: oscuro, mismo valor que el arco.
- Profundidad permitida **solo en el logo** (gradiente + sombra mínima opcional). La UI es plana: sin 3D, biselados ni reflejos en componentes.
- Variantes requeridas:
  | Variante | Uso | Fondo |
  |---|---|---|
  | Full (símbolo + wordmark) | Navbar, landing, login | oscuro y claro |
  | Símbolo solo | Favicon, app icon, sidebar colapsada, extensión | oscuro y claro |
  | Monocromo | Watermarks, contexts reducidos | cualquier fondo |
- Favicon: símbolo solo, legible a 16×16 (sin gradiente complejo; versión simplificada plana si hace falta).
- El símbolo de marca **nunca** se usa como icono funcional (no representa acciones).

### 1.3 Personalidad

Técnica · segura · precisa · minimalista · profesional · ligeramente industrial ·
developer-first · moderna · rápida · sin decoración innecesaria.

**Prohibido explícitamente**: glassmorphism excesivo, neumorphism, sombras de
landing, gradientes por todas partes, ciberpunk, estética "hacker", emojis en la
UI principal, decoración por decoración.

---

## 2. Color tokens

### 2.1 Principios

- Todos los colores se consumen **como variables CSS semánticas**. Nunca se
  escriben hex literales en componentes.
- Dos capas de tokens:
  1. **Primitivos** (`--orange-500`, `--slate-950`…): la paleta cruda, no se usa en componentes directamente.
  2. **Semánticos** (`--color-bg`, `--color-surface`, `--color-brand`…): lo que usan los componentes; se redefinen por tema.
- El naranja es **color de marca y acción**, no decoración. No cubre más de ~10% de píxeles en pantalla.

### 2.2 Paleta primitiva

```css
:root {
  /* Brand orange */
  --orange-400: #FB923C;   /* Orange Light  */
  --orange-500: #F97316;   /* Brand Orange  */
  --orange-600: #EA580C;   /* Orange Dark   */
  --red-500:    #EF4444;   /* Accent Red    */

  /* Neutrales (slate) */
  --slate-950:  #080B10;
  --slate-900:  #0F141B;
  --slate-850:  #151B23;
  --slate-800:  #1B2430;
  --slate-750:  #27313D;
  --slate-700:  #364150;
  --slate-600:  #64748B;
  --slate-300:  #CBD5E1;
  --slate-200:  #E2E8F0;
  --slate-100:  #F1F5F9;
  --slate-50:   #F8FAFC;
  --slate-900b: #0F172A;   /* slate-900 canónico (texto claro) */
  --slate-600b: #334155;   /* slate-600 canónico (texto claro) */

  /* Semantic */
  --green-500:  #22C55E;   /* success */
  --amber-500:  #F59E0B;   /* warning */
  --red-600:    #EF4444;   /* danger  (= accent red) */
  --blue-500:   #3B82F6;   /* info    */
}
```

### 2.3 Tokens semánticos — DARK (tema principal de marca)

```css
[data-theme="dark"] {
  --color-bg:            #080B10;
  --color-bg-secondary:  #0F141B;
  --color-surface:       #151B23;
  --color-surface-elevated: #1B2430;
  --color-border:        #27313D;
  --color-border-strong: #364150;

  --color-text:        #F8FAFC;
  --color-text-secondary: #CBD5E1;
  --color-text-muted:  #64748B;
  --color-text-inverse: #080B10;

  --color-success: #22C55E;
  --color-warning: #F59E0B;
  --color-danger:  #EF4444;
  --color-info:    #3B82F6;
}
```

### 2.4 Tokens semánticos — LIGHT

```css
[data-theme="light"] {
  --color-bg:            #F8FAFC;
  --color-bg-secondary:  #F1F5F9;
  --color-surface:       #FFFFFF;
  --color-surface-elevated: #FFFFFF;
  --color-border:        #E2E8F0;
  --color-border-strong: #CBD5E1;

  --color-text:        #0F172A;
  --color-text-secondary: #334155;
  --color-text-muted:  #64748B;
  --color-text-inverse: #FFFFFF;

  --color-success: #22C55E;
  --color-warning: #F59E0B;
  --color-danger:  #EF4444;
  --color-info:    #3B82F6;
}
```

### 2.5 Tokens de marca y estados (compartidos)

```css
:root {
  --color-brand:        #F97316;
  --color-brand-hover:  #FB923C;
  --color-brand-active: #EA580C;
  --color-brand-subtle: rgba(249, 115, 22, 0.12);  /* fondos tintados */
  --color-brand-text:   #F97316;                   /* links/acentos de texto */

  /* Sobre fondos naranja el texto es oscuro (contraste AA/AAA) */
  --color-on-brand: #080B10;

  --color-focus-ring: rgba(249, 115, 22, 0.55);
}
```

### 2.6 Estados de superficie y overlays

```css
:root {
  --overlay-scrim: rgba(8, 11, 16, 0.60);   /* modales, drawers */
  --hover-surface: color-mix(in srgb, var(--color-text) 5%, transparent);
  --active-surface: color-mix(in srgb, var(--color-text) 9%, transparent);
}
```

### 2.7 Reglas de uso

| Token | Uso permitido | Uso prohibido |
|---|---|---|
| `--color-brand` | CTA primarios, links importantes, estados activos, focus, branding | Fondos grandes, párrafos, bordes decorativos |
| `--color-success` | Estados seguros/ok (cifrado activo, sync ok) | Decoración |
| `--color-warning` | Avisos (sesión a punto de caducar, débil) | Decoración |
| `--color-danger` | Acciones destructivas y errores | Cualquier otro uso |
| `--color-info` | Información neutral | Decoración |

Colores semánticos **exclusivamente para comunicar estados**, nunca como adorno.

---

## 3. Typography tokens

### 3.1 Fuentes

| Rol | Fuente | Uso |
|---|---|---|
| Primary | **Inter** | navegación, títulos, botones, formularios, labels, contenido general |
| Monospace | **JetBrains Mono** | API keys, usernames técnicos, dominios, comandos, código, env vars, IDs, timestamps, snippets, secretos parcialmente ocultos, badges técnicos |

- Carga: `font-display: swap`; fallbacks `system-ui, sans-serif` y
  `ui-monospace, SFMono-Regular, Menlo, monospace`.
- La monospace es un **recurso visual importante**, pero la interfaz no se
  convierte en terminal: usar mono con intención, no globalmente.

```css
:root {
  --font-sans: "Inter", system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
}
```

### 3.2 Escala tipográfica

```css
:root {
  --text-display: 3rem;      /* 48px — 48–64px según contexto (landing: 64px) */
  --text-h1:      2.5rem;    /* 40px (rango 40–48) */
  --text-h2:      2rem;      /* 32px (rango 32–40) */
  --text-h3:      1.5rem;    /* 24px (rango 24–28) */
  --text-body:    1rem;      /* 16px (rango 15–16) */
  --text-small:   0.875rem;  /* 14px (rango 13–14) */
  --text-code:    0.875rem;  /* 14px (rango 13–14) */

  --leading-tight: 1.15;
  --leading-normal: 1.5;
  --leading-relaxed: 1.65;

  --weight-regular: 400;
  --weight-medium: 500;
  --weight-semibold: 600;
  --weight-bold: 700;
}
```

### 3.3 Reglas

- Títulos: `--weight-semibold`, `--leading-tight`, sin letter-spacing negativo
  salvo display (>40px → `letter-spacing: -0.02em`).
- Body: 15–16px, `--leading-normal`; párrafos largos `--leading-relaxed`.
- Code/mono: 13–14px, `--leading-normal`, `font-variant-ligatures: none` en
  inputs de secretos.
- Números tabulares (`font-variant-numeric: tabular-nums`) en tablas,
  timestamps y contadores.
- NUNCA usar monospace para texto prosaico ni para botones largos.

---

## 4. Spacing scale

Escala base 4. Sin valores arbitrarios.

```css
:root {
  --space-1:  4px;
  --space-2:  8px;
  --space-3:  12px;
  --space-4:  16px;
  --space-5:  20px;
  --space-6:  24px;
  --space-8:  32px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;
  --space-20: 80px;
  --space-24: 96px;
}
```

- Todo espacio (padding, margin, gap, inset) ∈ esta escala.
- En Tailwind: `p-4`, `gap-6`, `mt-10`… (equivalencias 1:1).

---

## 5. Border radius

```css
:root {
  --radius-sm:   6px;   /* badges, chips, controles pequeños */
  --radius-md:   8px;   /* botones, inputs, elementos por defecto */
  --radius-lg:   10px;  /* cards pequeñas, dropdowns */
  --radius-xl:   12px;  /* cards importantes, modales, paneles */
  --radius-full: 9999px; /* pills, avatares, switches */
}
```

- Default de la app: **8px**. Elementos importantes: **12px**.
- Prohibido: radius > 16px en superficies (se percibe "infantil"), y radius 0
  en cards (inconsistente).

---

## 6. Shadows

Sombras muy sutiles. La profundidad en oscuro la dan `bg → surface → elevated`
y los **bordes**, no las sombras.

```css
[data-theme="dark"] {
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.40);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.45);
  --shadow-lg: 0 12px 32px rgba(0, 0, 0, 0.55);   /* modales/dropdowns */
}

[data-theme="light"] {
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06);
  --shadow-md: 0 4px 12px rgba(15, 23, 42, 0.08);
  --shadow-lg: 0 12px 32px rgba(15, 23, 42, 0.12);
}
```

Reglas:
- Cards en reposo: **sin sombra** o `--shadow-sm` + borde.
- Elevación real (dropdown, modal, toast): `--shadow-lg` + borde.
- Nunca sombras coloreadas ni enormes tipo landing.
- Ningún componente usa `box-shadow` literal: siempre la variable.

---

## 7. Iconography

- Set: **Lucide Icons** (lineales, técnicos, minimalistas).
- Tamaños permitidos: **16 / 18 / 20 / 24 px**. Nada fuera de esa escala en UI.
  - 16px: inline en botones y badges.
  - 18px: en filas de navegación y listas.
  - 20px: botones icon-only, campos con icono.
  - 24px: estados vacíos y encabezados de sección.
- Color: `currentColor`; se hereda del texto (muted por defecto, brand en activo).
- Grosor: 1.5–2 px (los defaults de Lucide: `stroke-width="2"` a 24px).
- El icono del candado de marca es **independiente** de los funcionales.
- **Sin emojis** en la interfaz principal.
- Iconos funcionales frecuentes: `Lock`, `Unlock`, `Shield`, `KeyRound`,
  `Search`, `Copy`, `Eye`, `EyeOff`, `Folder`, `Tag`, `Settings`, `Activity`,
  `Plus`, `Trash2`, `ChevronRight`, `Check`, `AlertTriangle`, `Loader2`.

---

## 8. Buttons

### 8.1 Variantes

| Variante | Background | Texto | Borde | Uso |
|---|---|---|---|---|
| **Primary** | `--color-brand` | `--color-on-brand` (#080B10) | none | CTA principal, máx. 1 por vista/área |
| **Secondary** | transparent / `--color-bg-secondary` | `--color-text` | 1px `--color-border-strong` | Acciones de soporte ("Ver documentación") |
| **Ghost** | transparent | `--color-text-secondary` | none | Acciones de bajo peso en toolbars |
| **Danger** | `--color-danger` | `#FFFFFF` | none | Solo acciones destructivas |
| **Danger ghost** | transparent | `--color-danger` | 1px `--color-danger` | Destructivas en contexto de bajo ruido |
| **Icon button** | transparent | `--color-text-secondary` | 1px `--color-border` (opcional) | Acciones conocidas, **siempre** con `aria-label` |

Ejemplos:
- Primary: `[ Crear cuenta → ]`
- Secondary: `[ Ver documentación ]`

### 8.2 Tamaños

| Tamaño | Alto | Padding X | Font | Radius |
|---|---|---|---|---|
| `sm` | 32px | 12px | `--text-small` | 6px |
| `md` (default) | 36–40px | 16px | `--text-body` 500 | 8px |
| `lg` | 44–48px | 20px | 16px 600 | 8px |

### 8.3 Estados (obligatorios en todos)

| Estado | Regla |
|---|---|
| default | según variante |
| hover | primary → `--color-brand-hover`; secondary → `--hover-surface`; danger → `#DC2626` |
| active | primary → `--color-brand-active`; `transform: translateY(1px)` opcional (1px, no más) |
| focus | `outline: 2px solid var(--color-focus-ring); outline-offset: 2px` — **nunca** eliminar |
| disabled | `opacity: 0.5; cursor: not-allowed`; sin hover |
| loading | spinner 16px inline + `aria-busy="true"`, ancho estable (no reflow), disabled implícito |

- Duración de transición: **120ms** (`--motion-fast`).
- Mínimo de área de clic: 40×40px (ver §24).

---

## 9. Inputs

### 9.1 Estructura

```
┌──────────────────────────────────────┐
│ Label                                │
│ ┌──────────────────────────────────┐ │
│ │ [icono]  valor                  ›│ │
│ └──────────────────────────────────┘ │
│ Helper text / error                  │
└──────────────────────────────────────┘
```

### 9.2 Tokens de campo

```css
.input {
  background: var(--color-bg-secondary); /* ligeramente distinto a surface */
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);       /* 8px */
  color: var(--color-text);
  padding: 10px var(--space-3);
  min-height: 40px;
  transition: border-color 120ms, box-shadow 120ms;
}
.input:focus {
  outline: none;
  border-color: var(--color-brand);
  box-shadow: 0 0 0 3px var(--color-focus-ring);   /* focus ring naranja */
}
.input[aria-invalid="true"] {
  border-color: var(--color-danger);
}
.input::placeholder { color: var(--color-text-muted); }
```

### 9.3 Variantes

- **Text**: estándar.
- **Password**: input `type="password"` + botón eye/eyeOff (`aria-label`
  "Mostrar contraseña"/"Ocultar"); nunca autocompletar el master password.
- **Search**: icono `Search` a la izquierda, fondo `--color-surface`, radius
  completo o 8px, atajo `⌘K`/`Ctrl+K` opcional en monospace.
- **Select**: nativo estilizado; chevron propio; opciones en `--text-small`.
- **Textarea**: mismo estilo, resize vertical, min-height 96px.

### 9.4 Contenido técnico (regla clave)

Cuando el contenido es técnico (API key, username técnico, dominio, env var,
ID, timestamp, secreto oculto) el campo usa **monospace**:

```
┌──────────────────────────────────────┐
│ API key                              │
│ sk_live_••••••••••••••••••••         │  ← font-mono, letter-spacing normal
└──────────────────────────────────────┘
```

- Máscara: `•` (U+2022) en bloques de 4, o `••••` continuo; nunca revelar
  longitud real exacta si es sensible.
- Acciones (copiar, mostrar) como `icon button` dentro del campo, a la derecha.

---

## 10. Forms

### 10.1 Piezas

| Pieza | Estilo | Regla |
|---|---|---|
| **Label** | `--text-small` 500 `--color-text-secondary` | siempre visible; placeholder ≠ label |
| **Helper** | `--text-small` `--color-text-muted` | instrucciones, formatos |
| **Error** | `--text-small` `--color-danger` + icono `AlertTriangle` 14px | inline bajo el campo, `aria-describedby` |
| **Success** | `--text-small` `--color-success` + `Check` | solo si aporta info (p.ej. disponibilidad) |
| **Required** | sufijo `*` en `--color-danger` | con `aria-required` |

### 10.2 Estados de campo

`default → focus → filled → error → disabled (opacity .5, bg --color-surface)`.

### 10.3 Validación

- Errores **al enviar** o al blur (no al primer keystroke).
- El mensaje nombra la solución: "La contraseña debe tener al menos 12 caracteres".
- Campos con `aria-invalid` + `aria-describedby` apuntando al mensaje.
- Errores de formulario: `Alert` de peligro arriba del form, focus al primer
  campo inválido.
- Alineación: labels alineados a la izquierda, campos full-width en forms de
  settings; en dialogs, acciones a la derecha (`Cancelar` ghost + acción primaria).

---

## 11. Cards

### 11.1 Tokens base

```css
.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);   /* 12px */
  padding: var(--space-5);           /* 20px */
}
```

### 11.2 Variantes

| Variante | Diferencia | Uso |
|---|---|---|
| **Default** | base | agrupadores de contenido |
| **Interactive** | `cursor: pointer`; hover → `--color-surface-elevated` + `--color-border-strong`; focus-visible ring; 120ms | items navegables |
| **Security** | borde izquierdo 2px `--color-success` o accent sutil `--color-brand-subtle` de fondo | bloques de estado de seguridad |
| **Secret** | ver §20 | items de secretos |
| **Stats** | valor grande (`--text-h2` mono, `tabular-nums`), label `--text-small` muted, delta con color semántico | resumen |

Reglas: sin sombra en reposo; jerarquía por `bg` + borde; padding constante
dentro de una misma grilla; gap de grilla ∈ `--space-4`…`--space-6`.

---

## 12. Badges

```css
.badge {
  display: inline-flex; align-items: center; gap: 4px;
  font: 500 var(--text-small)/1 var(--font-mono);   /* técnico → mono */
  padding: 4px 8px;
  border-radius: var(--radius-sm);                  /* 6px */
  border: 1px solid transparent;
}
```

Variantes:

| Tipo | Background | Texto/Borde | Ejemplo |
|---|---|---|---|
| Neutral | `--color-bg-secondary` | `--color-text-secondary` / `--color-border` | `API` |
| Brand | `--color-brand-subtle` | `--color-brand-text` | estado activo |
| Success | `rgba(34,197,94,.12)` | `#22C55E` | `PROD` seguro, `OK` |
| Warning | `rgba(245,158,11,.12)` | `#F59E0B` | `STAGING` |
| Danger | `rgba(239,68,68,.12)` | `#EF4444` | `REVOCADA` |
| Info | `rgba(59,130,246,.12)` | `#3B82F6` | `DEV` |

- Tags de entorno: **`DEV` `STAGING` `PROD` `API` `DATABASE` `CLOUD` `PERSONAL`**
  en monospace, uppercase, letter-spacing `.02em`.
- **Tag** vs **Badge**: badge = estado/categoría técnica (mono); tag = etiqueta
  de usuario (sans, radius-full, borde `--color-border`).
- Los colores de badge son derivados (12% alpha) del semántico; si el alpha no
  está disponible, usar `--color-brand-subtle`.

---

## 13. Navigation

### 13.1 Topbar (app autenticada)

- Alto: 56px; fondo `--color-bg-secondary`; borde inferior `--color-border`.
- Izquierda: wordmark (`mln-` texto + `vaults` brand).
- Derecha: `Search...` (con atajo `⌘K` en mono), estado de sesión, avatar/menú.

### 13.2 Sidebar

- Ancho: **248px** (rango 240–280); fondo `--color-bg-secondary`; borde derecho `--color-border`.
- Grupos: secciones separadas con label `--text-small` uppercase
  `--color-text-muted`, letter-spacing `.06em`.
- Item:
  - alto 36px, radius 8px, gap icono(18px)+label, padding-x 12px;
  - default `--color-text-secondary` transparent;
  - hover `--hover-surface` + `--color-text`;
  - **activo**: `--color-brand-subtle` bg + `--color-brand` texto/icono
    (naranja solo aquí) + indicador opcional 2px a la izquierda;
  - focus-visible ring obligatorio.
- Iconos: 18px.
- Secciones de la app: `Inicio · Secretos · Carpetas · Etiquetas · Favoritos ·
  Compartidos` y grupo `Seguridad · Auditoría · Ajustes`.

### 13.3 Breadcrumb

- `--text-small`; separadores `ChevronRight` 14px muted; último item
  `--color-text` 500; anteriores son links (`--color-text-secondary`, hover brand).

### 13.4 Tabs

- Alto 40px; borde inferior 1px `--color-border` en el contenedor.
- Tab: `--text-small` 500 `--color-text-muted`; hover `--color-text`.
- Activo: `--color-text` + subrayado 2px `--color-brand`.
- Transición 120ms; `role="tablist"` + `aria-selected`; navegable con flechas.

### 13.5 Landing

- Navbar: transparente sobre hero oscuro, wordmark a la izquierda, links
  `--color-text-secondary`, CTA primario a la derecha; en scroll → fondo
  `--color-bg-secondary` con borde inferior (120–160ms).
- Responsive: móvil → menú drawer (ver §23).

---

## 14. Tables

```css
.table { width: 100%; border-collapse: separate; border-spacing: 0; }
.table th {
  font: 500 var(--text-small)/1.4 var(--font-sans);
  color: var(--color-text-muted);
  text-align: left;
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
  position: sticky; top: 0; background: var(--color-bg);
}
.table td {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
  color: var(--color-text-secondary);
}
.table tbody tr:hover td { background: var(--hover-surface); }
```

- Números/timestamps: `font-mono` + `tabular-nums`, `--text-small`.
- Headers: ordenables con icono de sort y `aria-sort`.
- Acciones por fila: `icon button` al final, siempre con `aria-label`.
- Filas seleccionables: bg `--color-brand-subtle`.
- Estados: carga (skeleton), vacío (§17), error (Alert + reintento).
- En <1024px: la tabla se convierte en **lista de cards** (ver §23).

---

## 15. Modals / Dialogs

```css
.modal {
  background: var(--color-surface-elevated);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);      /* 12px */
  box-shadow: var(--shadow-lg);
  padding: var(--space-6);
  width: min(520px, calc(100vw - 32px));
}
```

- Scrim: `--overlay-scrim`.
- Apertura: opacity 0→1 + `translateY(8px)`→0, **150ms** (`--motion-normal`).
- Estructura: título (`--text-h3`) → contenido → acciones (derecha:
  ghost/cancelar + primaria/peligro).
- **Confirmation**: para destructivas; botón peligroso; opcionalmente exigir
  escribir el nombre del recurso; nunca cerrar con la destructiva enfocada por defecto.
- Focus trap obligatorio; `Esc` cierra; `role="dialog" aria-modal="true"`;
  foco inicial en el título o primer campo; foco devuelto al trigger al cerrar.
- Anchos: sm 400px · md 520px · lg 720px · fullscreen en móvil.

---

## 16. Toasts

- Posición: **esquina inferior derecha** (desktop) / arriba en móvil, a 16px.
- Ancho: 320–400px; `--color-surface-elevated` + borde + `--shadow-lg`;
  radius `--radius-lg` (10px).
- Estructura: icono 16px (semántico) + mensaje (`--text-small`) + acción
  opcional (link/ghost) + close.
- Variantes: `success` (Check, verde) · `error` (AlertTriangle, rojo) ·
  `info` (Info, azul) · `warning` · `brand` (sync/lock).
- Duración: 4s success/info; errores persisten hasta cerrarlos.
- Entrada: `translateY(8px)` + fade, 150ms; salida 120ms; stagger 50ms máx.
- `role="status"` (polite) para éxito/info; `role="alert"` para errores.
- Nunca más de 3 a la vez (apilar, no acumular).

---

## 17. Empty states

Estructura: icono 24px (o ilustración lineal mínima) + título (`--text-h3`,
o 16px 600 en contextos pequeños) + descripción (`--text-small`
`--color-text-muted`, 1–2 líneas) + CTA primario/ghost.

Variantes:
- **Primera vez**: CTA principal ("Crear tu primer secreto →").
- **Sin resultados de búsqueda**: icono `Search`, mensaje
  "No encontramos resultados para «query»" (query en mono), acción "Limpiar filtros".
- **Sección no usada**: más sobrio, sin CTA obligatorio.

Reglas: nunca pantalla vacía en blanco; siempre contexto + siguiente acción;
mantener el layout estable (sin saltos al poblar datos).

---

## 18. Loading states

- **Skeleton** preferido para contenido con forma conocida (listas, cards,
  tablas): bloques `--color-surface-elevated` con shimmer sutil
  (gradiente en movimiento, 1.2s, `prefers-reduced-motion` → estático).
- **Spinner** (16/20/24px) para acciones y transiciones cortas; `Loader2`
  de Lucide con rotación.
- **Botón loading**: spinner inline + `aria-busy`, ancho congelado.
- **Indicador de progreso** para operaciones por lotes: barra 4px
  `--color-brand` sobre `--color-bg-secondary`, con texto mono "n de m".
- Nunca bloquear la UI completa salvo operaciones críticas (unlock).
- Skeletons y spinners deben respetar `prefers-reduced-motion`.

---

## 19. Security components

Lenguaje visual de seguridad: **lock states, shields, indicadores de cifrado,
estados verdes sutiles, iconos de llave, metadata técnica**. Sin clichés
(cadenas, hackers, lluvia de código, calaveras, circuitos, cyberpunk).

### 19.1 Password strength

- 4 barras de 4px (radio 2px) + label en `--text-small` mono.
- Escala: `Muy débil` (danger) · `Débil` (warning) · `Media` (info) ·
  `Fuerte` (success) · `Muy fuerte` (success).
- Colores solo comunican estado; el label siempre presente (no solo color).

### 19.2 Security score

- Valor en `--text-h2` **mono** `tabular-nums` + sufijo `/100` muted.
- Barra de progreso 6px con color semántico por tramo (<40 danger, 40–70
  warning, >70 success).
- Lista de checks con `Check`/`X` 16px.

### 19.3 Lock state

- Chip en topbar/sidebar: `Lock` + "Bloqueado" (muted) /
  `Unlock` + "Desbloqueado" (success).
- Al auto-lock próximo: warning "Se bloqueará en 2 min" (`--color-warning`).
- Botón bloquear: `icon button` con `Lock`, `aria-label="Bloquear vault"`.

### 19.4 Encryption state

- Badge mono: `AES-256-GCM` con icono `Shield`, tone success.
- Metadata técnica: `iv: 96-bit`, `v: 1` en mono muted dentro de panels de
  seguridad (§25).

### 19.5 Session state

- "Sesión activa · hace 3 min" (timestamp mono, `tabular-nums`).
- Aviso de expiración: `Alert` de warning persistente con acción "Seguir aquí".

### 19.6 Panels de seguridad (`/app/security`, `/app/tools/audit`)

Superficie `--color-surface`, bordes de tabla, metadata en mono; estados con
badge semántico; nunca dramatizar (sin rojos por doquier: rojo = peligro real).

---

## 20. Secret components

### 20.1 Ficha de secreto (detalle)

Ejemplo conceptual:

```
┌────────────────────────────────────────────┐
│ GitHub                    [API]  [DEV]     │  ← título sans-semibold + badges mono
│ Credential                                 │
│                                            │
│ Usuario                                     │
│ milon@example.com                     mono  │  + [Copiar] [Mostrar]
│                                            │
│ Contraseña                                 │
│ ••••••••••••••••                     mono  │  + [Copiar] [Mostrar]
│                                            │
│ Actualizado  2026-10-06 09:41         mono  │
└────────────────────────────────────────────┘
```

Reglas:
- Campos: label `--text-small` muted; valor mono (`--text-code`); acciones
  `icon button` (Copy / Eye / EyeOff) con `aria-label`.
- El valor **nunca domina visualmente**: mismas dimensiones que el resto,
  jerarquía por label, no por tamaño.
- Secrets revelados se auto-ocultan al perder foco o con auto-lock.

### 20.2 Item de lista

```
[ícono tipo]  GitHub            API     DEV    hace 2 h
              milon@…  (muted)
```

- Layout horizontal: icono 18px · columna (título 500 sans + subtitle mono
  muted) · badges (tipo, entorno) · timestamp mono derecho.
- Hover: `--hover-surface` + borde `--color-border-strong`; activo:
  `--color-brand-subtle`.
- Para distinguir rápido: **Title · Type · Environment · Last updated**
  siempre visibles en la misma posición.

### 20.3 Password field compartido

- Valor oculto por defecto; revelado solo con `EyeOff` explícito; se copia sin
  revelar (copy devuelve éxito vía toast, valor nunca en claro en toasts/logs).

---

## 21. Dark mode

- **Moda principal de marca.** Default del producto.
- Nunca negro puro: base `#080B10`.
- Profundidad por capas: `bg → bg-secondary → surface → surface-elevated` +
  `border → border-strong`, no por sombras.
- Reglas de contraste: texto primario ≥ 7:1; secundario ≥ 4.5:1;
  `--color-text-muted` (#64748B) solo para metadata no esencial (≥3:1 sobre
  surface, nunca para instrucciones críticas).
- Imágenes/ilustraciones: variantes oscuras; evitar blancos puros grandes.
- Foco y estados: mismo lenguaje, el ring naranja funciona sobre `#080B10`.

## 22. Light mode

- **Completamente funcional**, no una inversión del dark.
- Base `#F8FAFC` con superficies **blancas** (`--color-surface: #FFFFFF`);
  la jerarquía se logra con `bg → bg-secondary → surface` (más claro) + bordes.
- Naranja de marca **sin cambios** (`#F97316`); sobre blancos, los textos de
  marca usan `--color-brand-active` (#EA580C) cuando necesiten contraste AA.
- Sombras suaves (`--shadow-sm/md`), nunca duras.
- Badges: mismos tonos con alpha 12–14% sobre blanco.
- Logo: arco/keyhole en `#0F172A`; wordmark `mln-` en `#0F172A`.

### 21/22. Cambio de tema

- Persistencia: preferencia del sistema por defecto + toggle manual
  (`localStorage`); `<html data-theme="dark|light">`.
- Transición de cambio: 120ms solo en colores de superficie (evitar
  parpadeo); respetar `prefers-reduced-motion`.
- Componentes **solo** consumen variables → el cambio es instantáneo y
  consistente; prohibido `@apply` de colores fijos en componentes.

---

## 23. Responsive rules

Mobile-first. Breakpoints (Tailwind):

| Token | px | Uso |
|---|---|---|
| `sm` | 640 | phones landscape |
| `md` | 768 | tablets pequeñas |
| `lg` | 1024 | desktop, aparece sidebar |
| `xl` | 1280 | desktop ancho |
| `2xl` | 1536 | wide |

Layouts:
- **App**: sidebar 248px fijo en ≥1024px; <1024px → **drawer** (con scrim y
  focus-trap) + bottom navigation de 5 ítems (Inicio, Secretos, búsqueda,
  Auditoría, Ajustes). Topbar siempre visible.
- **Content**: max-width `1240px` (rango 1200–1280), padding-x 16/24/32px según breakpoint.
- **Landing**: 12 columnas; hero <768px → vertical, snippets técnicos
  apilados/degradados.
- **Cards**: grilla auto-fit `minmax(280px, 1fr)`; <640px → 1 columna (stack).
- **Tables**: <1024px → lista de filas tipo card (label/value apilados, mono en valores).
- **Forms**: 1 columna en móvil; labels arriba.
- **Acciones**: <640px botones full-width en dialogs y CTAs principales.
- Nada crítico a <360px; targets táctiles ≥44px.

---

## 24. Accessibility

- **Contraste**: texto primario ≥7:1 (AAA donde sea posible, mínimo AA 4.5:1);
  texto muted solo metadata; botón primario `#080B10` sobre `#F97316` → alto contraste.
- **Focus visible**: `:focus-visible` con ring naranja 2px + offset 2px en
  **todo** interactivo. **Nunca eliminar el focus visible.**
- **Keyboard**: toda la app operable con teclado; orden lógico; `Esc` cierra
  capas; `⌘K`/`Ctrl+K` abre búsqueda; atajos documentados y remapeables (futuro).
- **Targets**: mínimo 40×40px (44px táctil).
- **Semántica**: landmarks (`header/nav/main/aside`), headings jerárquicos,
  `aria-label` en icon-only, `aria-describedby` en errores, `aria-invalid`,
  `aria-current="page"` en nav activa, `aria-sort` en tablas.
- **Announcements**: toasts `role="status|alert"`; cambios de estado de
  unlock/lock anunciados.
- **Reduced motion**: `prefers-reduced-motion: reduce` → desactivar
  shimmer/entradas, conservar solo cambios de opacidad mínimos.
- **Color**: nunca única señalizadora de estado (siempre icono o texto).
- **Zoom**: 200% sin pérdida de funcionalidad; sin `user-scalable=no`.
- **Screen readers**: valores sensibles ocultos con `aria-hidden` cuando el
  visual usa bullets; alternativas textuales disponibles bajo demanda.

---

## 25. Developer-specific visual language

Detalles técnicos **sutiles** (70/20/10): no convertir la app en terminal ni
en estética hacker/cyberpunk.

### 25.1 Vocabulario visual

| Elemento | Uso | Regla |
|---|---|---|
| Bloques de código / snippets | landing, docs, panels técnicos | fondo `--color-bg-secondary`, borde, radius 8px, mono 13px |
| Terminal prompt `$` `>_` | CTAs técnicos, snippets | prompt en `--color-brand`, salida en `--color-text-secondary` |
| Comentarios `//` | subtítulos sutiles, captions | mono, `--color-text-muted`, nunca en labels accionables |
| JSON / curl / API responses | hero y sección developer de la landing | syntax mínima: claves muted, strings success sutil, números info — sin tema completo |
| IDs tipo `sec_01HB8Q…` | listas y detalle | mono, muted; prefijo `sec_` visible + resto con ellipsis |
| Timestamps | todas las vistas | mono, `tabular-nums`, `--text-small`, muted |
| Badges técnicos | tipos/entornos | mono uppercase (§12) |
| Grids sutiles | fondo del hero/landing | 8px grid, `--color-border` al 30–40% opacidad, degradado hacia bordes |
| Puntos/líneas de conexión | ilustraciones de la landing | 1px `--color-border-strong`, puntos 3px brand |
| Indicadores de estado | sidebar/topbar | dot 6px semántico + label |

### 25.2 Reglas de contención

- Como máximo **1 bloque de código / snippet por viewport** en la app
  autenticada (la app es una herramienta, no un playground).
- Snippets solo donde aportan: landing, developer section, panels de seguridad
  (metadata de cifrado), empty states técnicos.
- Prompt `>` y `$` **solo** en contextos de terminal reales, no como decoración
  de botones genéricos.
- Nada de lluvia de código de fondo, skulls, cadenas ni circuitos.

### 25.3 Motion

```css
:root {
  --motion-fast: 120ms;
  --motion-normal: 150ms;
  --motion-slow: 200ms;
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
}
```

- Solo para: hover, focus, apertura de dialogs/dropdowns, navegación, loading,
  estados de éxito. **100–200ms**, easing out.
- Prohibidas animaciones constantes (salvo spinner/shimmer de carga).
- Todo respeta `prefers-reduced-motion`.

### 25.4 Layout del resumen (ejemplo de aplicación de tokens)

```
┌──────────────────────────────────────────────────────────────┐
│ mln-vaults                      Search... ⌘K          [🔒] 👤│  ← topbar 56px
├──────────────┬───────────────────────────────────────────────┤
│ Inicio       │  Mis secretos                    [+ Nuevo]    │
│ Secretos     │                                               │
│ Carpetas     │  GitHub            API     DEV    hace 2 h    │
│ Etiquetas     │  AWS Console       Cloud   PROD  hace 1 d    │
│ Favoritos     │  Stripe            API     PROD  hace 3 h    │
│ Compartidos  │  PostgreSQL        DATABASE DEV   hace 5 h    │
│              │                                               │
│ ─────────    │  [Backup] [Importar] [Exportar]   (sección)   │
│ Seguridad    │                                               │
│ Auditoría    │  ⚠ Borde izquierdo solo en cards Security     │
│ Ajustes      │                                               │
└──────────────┴───────────────────────────────────────────────┘
```

- Sidebar oscura (`--color-bg-secondary`), contenido limpio.
- Naranja **solo** para: CTA "Nuevo", item activo del sidebar, focus, badges
  de estado de marca, enlaces destacados.

---

## Anexo A — Inventario de componentes a componetizar

Prioridad de reutilización (Angular standalone + Tailwind). Cada componente
expone variantes por inputs/inputs signals, nunca por duplicación de markup:

**Primitivos**: `Button` (variant × size × loading × icon), `IconButton`,
`Input` (text/password/search/textarea), `Select`, `Checkbox`, `Switch`,
`Badge`, `Tag`, `Avatar`, `Spinner`, `Skeleton`, `Tooltip`, `Icon`.

**Forms**: `FormField` (label + helper + error), `FormActions`, `PasswordStrength`,
`SecretField` (mono + copiar/mostrar).

**Estructura**: `Card` (default/interactive/security/secret/stats),
`Panel`, `PageHeader`, `Section`, `Tabs`, `Breadcrumb`, `Sidebar`, `Topbar`,
`BottomNav`, `Drawer`.

**Datos**: `Table`, `List`/`ListItem`, `EmptyState`, `Pagination`,
`SearchInput`, `StatusDot`, `Timestamp` (mono+relativo).

**Feedback**: `Toast` (+ `ToastService`), `Alert`, `Modal`/`Dialog`,
`ConfirmDialog`, `Progress`, `CopyButton` (con feedback "Copiado ✓").

**Seguridad**: `LockIndicator`, `EncryptionBadge`, `SessionIndicator`,
`SecurityScore`, `AuditEventBadge`.

**Developer**: `CodeBlock`, `TerminalLine`, `MonoValue`, `ResourceId`
(elipsis con copy).

## Anexo B — Nombres de tokens (resumen para Tailwind/CSS)

```
--color-bg, --color-bg-secondary, --color-surface, --color-surface-elevated,
--color-border, --color-border-strong,
--color-text, --color-text-secondary, --color-text-muted, --color-text-inverse,
--color-brand, --color-brand-hover, --color-brand-active, --color-brand-subtle,
--color-brand-text, --color-on-brand, --color-focus-ring,
--color-success, --color-warning, --color-danger, --color-info,
--font-sans, --font-mono,
--text-display … --text-code, --weight-*, --leading-*,
--space-1 … --space-24,
--radius-sm/md/lg/xl/full,
--shadow-sm/md/lg,
--motion-fast/normal/slow, --ease-out
```

Todos los componentes consumen exclusivamente estos tokens: así el sistema
evoluciona (nuevos temas, alta densidad, marca futura) sin tocar componentes.
