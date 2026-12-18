# Documentación Técnica: The Tractor Store

[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=JesusJs_the-tractore-store&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=JesusJs_the-tractore-store)

Bienvenido a la documentación oficial del frontend de **The Tractor Store**. Este proyecto nace de la necesidad de escalar una arquitectura compleja manteniendo una separación clara de dominios, implementada como un Monolito Modular que escala hacia Micro-Frontends (MFE).

<img width="800" height="450" alt="2026-05-2514-20-12-ezgif com-video-to-gif-converter" src="https://github.com/user-attachments/assets/3dfbed2e-e6e5-4f95-a7c8-38ef98b1ba17" />


## 1. Arquitectura y Stack Tecnológico
El proyecto utiliza un monorepo Nx gestionado con pnpm, lo que nos permite compartir lógica, tipos y componentes de diseño entre aplicaciones independientes manteniendo una fuente única de verdad.

### Stack Base
- **Framework:** Angular v19 (Adoptando Standalone Components y Signals para reactividad).
- **Gestor:** pnpm (con `pnpm-workspace.yaml` para links locales).
- **Arquitectura:** Micro-Frontends (MFE) mediante Webpack Module Federation.
- **Estilos:** SCSS puro y Tailwind CSS (preset compartido).
- **Calidad:** Jest (Unit Testing), Playwright (E2E; hoy solo la plantilla de Nx), Storybook (Documentación visual). Ver `TESTING.md`.

## 2. Estructura del Workspace
La arquitectura está organizada para que cada dominio sea independiente pero interoperable:

```text
the-tractor-store/
├── apps/
│   └── shell/               # Host: Orquestación y layout principal.
├── packages/
│   ├── mfe-explore/         # MFE: Home, Categorías, Tiendas.
│   ├── mfe-decide/          # MFE: Detalle, Variantes, Inventario.
│   ├── mfe-checkout/        # MFE: Carrito, Checkout, Gracias.
│   ├── mfe-*-e2e/           # Proyectos Playwright de cada MFE (plantilla de Nx por ahora).
│   ├── shared-catalog/      # Lógica compartida: Servicios, Modelos, Comunicación con API.
│   ├── ts-design-system/    # UI: componentes del sistema de diseño.
│   ├── design-tokens/       # Tokens CSS en 3 capas (primitives, semantic, components).
│   └── tailwind-preset/     # Preset de Tailwind que mapea los tokens.
└── package.json
```
Los límites entre proyectos se imponen con tags de Nx (`type:app`, `type:mfe`, `type:lib-shared`, `type:lib-ui`) y `@nx/enforce-module-boundaries`: los MFEs solo dependen de `shared-catalog` y `ts-design-system`, nunca entre ellos.

## 3. Guía de Desarrollo y Comandos
Gracias a Nx, gestionamos el ciclo de vida de todo el ecosistema desde la raíz.

### Instalación
Node según `.nvmrc` (22) y pnpm según `packageManager` en `package.json` (10.x).
```bash
pnpm install --frozen-lockfile
```

### Desarrollo
Para levantar la solución completa con el Host y los remotes cargados en memoria:
```bash
pnpm nx run-many -t serve --projects="shell,mfe_explore,mfe_decide,mfe_checkout"
```
Acceso principal: `http://localhost:4200`

### Pruebas y Producción
- **Unit testing:** `pnpm nx run-many -t test`
- **End-to-End (E2E):** `pnpm nx run-many -t e2e`
- **Storybook (Design System):** `pnpm nx run ts-design-system:storybook`
- **Build de producción:** `pnpm nx run-many -t build --projects="shell,mfe_explore,mfe_decide,mfe_checkout"`

## 4. Gestión de Estado y Comunicación
He implementado una estrategia de estado que evita el boilerplate excesivo (sin Redux ni NgRx):

- **Signals:** Utilizo `signal()` y `computed()` en `shared-catalog/CartService` para manejar el estado del carrito. El contenido del carrito se persiste en `localStorage` (clave `tractor_cart`) y se hidrata con precios del catálogo; el carrito del servidor aún no se consume. Esto permite que el header en el shell reaccione instantáneamente a cambios originados en cualquier otro micro-frontend (ej. `mfe-decide` o `mfe-checkout`).
- **Comunicación Cross-MFE:** En lugar de depender de Eventos Personalizados del DOM (Custom Events), he optado por inyectar **Servicios Compartidos** (como `shared-catalog`) en memoria para todos los remotos. Esto asegura un tipado fuerte de TypeScript y sincronización de estado reactivo (Angular Signals), logrando una integración limpia, robusta y con una única fuente de la verdad.

## 5. Integración con el Backend (Spring Boot)
El frontend interactúa con la API REST del backend (Spring Boot) configurando el flujo de sesión de forma segura:

- **Persistencia:** La sesión se controla mediante la cookie `ts_session` (generada por el servidor como HttpOnly). Para obtener esa cookie, `CartService.loadCart()` hace `GET /api/v1/cart` (solo para recibir la cookie: la respuesta no se usa y los errores se ignoran) y lo invocan las páginas de categoría (explore), carrito y checkout al iniciarse; no ocurre en la carga del shell. El carrito en sí vive en `localStorage`.
- **Configuración:** Todos los servicios HTTP utilizan `{ withCredentials: true }` para asegurar el envío y recepción de la cookie en el flujo CORS (que apunta hacia el puerto 5271 localmente).
- **Resiliencia:** Hay un interceptor global (`http-error.interceptor.ts`) que registra el error en consola y lo relanza como `Error` con un mensaje de texto. Limitaciones conocidas: pierde el `status` y el cuerpo estructurado, y la interfaz todavía no muestra los errores 404/409 al usuario.

## 6. Despliegue
`deploy.yml` (GitHub Pages) está en modo manual (`workflow_dispatch`) hasta que se aborde el despliegue (C6 de `docs/cumplimiento-guia.md`). La CI (`ci.yml`) corre lint, test y build en cada PR y en `main`.

## 7. Design System y Estilos
He optado por un enfoque híbrido de estilos:

- **Design Tokens:** Definidos como variables CSS (Custom Properties) en `packages/design-tokens` para asegurar la consistencia cromática y de espaciado en todo el Workspace.
- **Tailwind CSS:** Utilizado en algunos módulos para la orquestación rápida de layouts utilitarios, agilizando el maquetado.
- **CSS BEM:** Aplicado en los componentes aislados de alta complejidad dentro de `ts-design-system` (ej. `<ds-button>`) donde la especificidad y encapsulación requieren un control manual y estricto, independiente de las clases utilitarias.
