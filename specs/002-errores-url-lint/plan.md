# Implementation Plan: Errores visibles, URL de API por entorno y deuda de lint (F2)

**Branch**: `002-errores-url-lint` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

**Input**: `specs/002-errores-url-lint/spec.md`. Constitución aplicable: **1.1.0** (`git show origin/001-sonarcloud:.specify/memory/constitution.md`; PR #3 sin fusionar). Contrato verificado contra `docs/api-contract.md` de `main` del backend (leído el 2026-12-18).

## Summary

Tres entregas en un PR, cada una con test primero:

1. **P1 Errores visibles**: el interceptor deja de aplanar el error y produce un `ApiError` tipado (`shared-catalog`); un `ds-alert` presentacional (`ts-design-system`, sin dependencias de dominio) lo muestra; la traducción `ApiError → texto` es una función pura de `shared-catalog`. Cada flujo (carrito, tiendas, checkout) guarda un `signal<ApiError | null>` local. Ver [research.md §2](./research.md).
2. **P2 URL por entorno**: configuración **en runtime** (`config.json` + `provideAppInitializer`), un único `provideApiConfig()` en `shared-catalog` que usan las cuatro apps. Es una decisión de arquitectura: **ADR 0004 antes de tocar código**. Ver [research.md §1](./research.md).
3. **P3 Lint**: 25 avisos en 11 archivos. Ninguna corrección rompe el contrato entre MFEs (el shell carga los remotes por `./Routes`, no por selector); solo hay que actualizar los `index.html` propios de cada MFE. Ver [contracts/lint-debt-inventory.md](./contracts/lint-debt-inventory.md).

### Hallazgos que cambiaron el alcance de la spec (decididos el 2026-12-18)

| # | Hallazgo (evidencia) | Decisión |
|---|---|---|
| H1 | `CartService.addToCart` no llama al backend: solo escribe en `localStorage`. `POST /cart/items` (el que devuelve 404/409) no se usa hasta F3. | **Opción A**: manejo de `ApiError` completo y probado con un `CartService` simulado; 404/409 reales en `POST /orders`. Se anota en `docs/cumplimiento-guia.md` que el 404/409 de `POST /cart/items` llega con F3. |
| H2 | `ds-product-card` no tiene botón "Add to basket" (`onAddToCartClick` es inalcanzable) y `CategoryListing` no trae stock (contrato). | **FR-009 aplazado a F3 (2026-12-30)** con fila en `TESTING.md`; spec actualizada. |
| H3 | `traceId` va en el cuerpo y en `X-Trace-Id`, pero el contrato no dice que la cabecera esté en `Access-Control-Expose-Headers`. | `traceId` del cuerpo primero, cabecera como respaldo. Issue en el backend: [#19](https://github.com/JesusJs/the-tractor-store-backend-java/issues/19). |
| H4 | El código dice `tractor_session`; el contrato, `ts_session` (`cart.service.ts`, solo comentarios). | Corregir los comentarios al tocar el archivo. |
| H5 | ADR 0002 y 0003 existen en `origin/001-sonarcloud`. | La ADR de la URL por entorno es la **0004**. |
| H6 | Código muerto. `mfe-decide/src/pages/produc-detail`: sin ruta, sin `exposes`, sin `index.html`, solo su propio spec → **eliminado** (commit `f402850`). `mfe-checkout/.../remote-entry/entry.component.ts`: **no es muerto**, `bootstrap.ts` lo usa como raíz del arranque suelto e `index.html` usa su selector → se conserva y se corrige su lint. | mfe-decide queda con 0 tests hasta que esta feature añada los suyos. |

## Technical Context

**Language/Version**: TypeScript 5.6 · Angular 19.2.22 (verificado en `node_modules`; standalone + signals) · Node 22 · pnpm 10
**Primary Dependencies**: `@angular/common/http` (interceptores funcionales, `HttpTestingController`), `provideAppInitializer` (existe en 19.2.22; `APP_INITIALIZER` está marcado *deprecated* en su `index.d.ts`), Module Federation vía `@nx/module-federation` (Nx 20.8.4). Sin dependencias nuevas.
**Storage**: N/A (el carrito sigue en `localStorage`, fuera de alcance)
**Testing**: Jest 29 + jest-preset-angular, TestBed, `HttpTestingController`; sin llamadas al backend real. Storybook 10 para la story de `ds-alert`.
**Target Platform**: navegadores modernos; 4 apps Angular (shell host + 3 remotes)
**Project Type**: monorepo Nx con micro-frontends
**Performance Goals**: `config.json` es una petición pequeña antes del arranque; sin objetivo medible adicional
**Constraints**: los MFEs no se importan entre sí; `shared-catalog` sin dependencias del workspace; `depConstraints` intactos; cobertura de proyectos tocados sin bajar; sin secretos en `config.json`
**Scale/Scope**: 4 apps, 2 libs, 25 avisos de lint en 11 archivos, ~6 archivos nuevos

## Constitution Check (1.1.0)

| Principio | Evaluación | Estado |
|---|---|---|
| I Contrato primero | `ApiError` sigue `{ code, message, details?, traceId }` + `X-Trace-Id` (verificado, [contracts/api-error.md](./contracts/api-error.md)); `/api/v1` y `withCredentials` se conservan; los tokens siguen siendo el único sitio donde se compone la URL. Se cierra la deuda "errores en la UI / interceptor / URL por entorno" de este principio. | ✅ |
| II Fronteras | `ApiError` y el mapeo en `shared-catalog` (sin dependencias). `ds-alert` es presentacional y **no importa `shared-catalog`**, por lo que ni siquiera usa la excepción de la ADR 0001. MFEs solo importan de las dos libs. | ✅ |
| III Pruebas primero | Cada tarea empieza por un test que falla (ver orden en [research.md §5](./research.md)); `HttpTestingController` para interceptor/config; regresión para cada bug. | ✅ (se verifica en `/speckit-analyze`) |
| IV Estado | Estado de error **local por página** con signals; no se añade estado compartido nuevo ni se amplía `CartService`. | ✅ |
| V Design system / a11y | `ds-alert` con `role="alert"`, cerrable por teclado, tokens (no valores fijos) y story. P3 cierra las 6 reglas. | ✅ |
| VI Seguridad | `config.json` solo contiene la URL pública; se valida (`http(s)`, sin credenciales en la URL); sin `innerHTML`; el texto del aviso es de una tabla fija, no el `message` del backend. | ✅ |
| VII Simplicidad | Sin servicio global de errores, sin librería de estado; solo lo exigido. Deuda aplazada con fila fechada (H1, H2: FR-009 aplazado a F3). | ✅ |
| VIII Entregable | CI (`lint`, `test`, `build` prod) debe pasar; `config.json` se copia al `dist` de las 4 apps; desbloquea C6 (cambiar URL sin recompilar). | ✅ |
| Gobernanza | La opción elegida en (1) **no se aparta de ninguna regla escrita en la constitución**; sí es una decisión de arquitectura nueva → ADR 0004 (CLAUDE.md: "cambios de arquitectura → /adr antes de tocar código"). La guía original no está en el repo: `docs/cumplimiento-guia.md` (F7) solo pide "configuración por entorno" sin fijar mecanismo. Si tu guía exige `environment.ts`, la ADR registra la desviación. | ⚠️ ADR 0004 pendiente |

**Re-evaluación tras el diseño (Phase 1)**: sin cambios; ningún elemento exige "Complexity Tracking".

## Project Structure

### Documentation (this feature)

```text
specs/002-errores-url-lint/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── api-error.md
│   ├── runtime-config.md
│   ├── ds-alert.md
│   └── lint-debt-inventory.md
└── tasks.md            # lo genera /speckit-tasks
```

### Source Code (repository root)

```text
config/
└── config.json                              # NUEVO: única fuente; se copia al dist de las 4 apps (assets glob)

packages/shared-catalog/src/lib/
├── api-error.ts (+ .spec.ts)                # NUEVO: ApiError, parseApiError(), toApiError()
├── api-error-message.ts (+ .spec.ts)        # NUEVO: apiErrorMessage(err) → texto de usuario (inglés)
├── api-config.ts (+ .spec.ts)               # NUEVO: ApiConfig, loadApiConfig(), provideApiConfig(), showFatalError()
├── tokens.ts                                # MOD: sin BACKEND_BASE; deriva de API_BASE_URL
├── http-error.interceptor.ts (+ .spec.ts)   # MOD: lanza ApiError (hoy lanza Error y pierde status/cuerpo)
└── cart.service.ts                          # MOD: solo comentarios (H4); sin cambios de lógica

packages/ts-design-system/src/lib/alert/     # NUEVO: ds-alert (+ spec + story)
packages/ts-design-system/src/lib/checkout-store/  # MOD: outputs renombrados (P3)

apps/shell/src/{app/app.config.ts,bootstrap.ts}     # MOD: provideApiConfig(), error fatal visible
packages/mfe-*/src/{app/app.config.ts,bootstrap.ts,index.html}  # MOD (standalone dev): igual + selector renombrado
packages/mfe-decide/src/app/remote-entry/entry.component.*      # MOD: ds-alert, disponibilidad, a11y
packages/mfe-checkout/src/page/{cart,checkout}/                 # MOD: ds-alert, a11y (componentes enrutados)
packages/mfe-checkout/src/app/remote-entry/entry.component.*    # MOD: solo a11y/selector (duplicado no enrutado)
packages/mfe-explore/src/page/stores/                           # MOD: aviso en fallo de tiendas
eslint.debt.mjs                                                 # MOD: vaciado (solo se quitan reglas)
docs/adr/0004-config-api-en-runtime.md                          # NUEVO (vía /adr, antes del código)
TESTING.md, docs/cumplimiento-guia.md, CLAUDE.md (URL del backend)  # MOD: deuda/estado
```

**Structure Decision**: sin proyectos nuevos; los cambios caben en `shared-catalog`, `ts-design-system` y los cuatro apps existentes. `config/config.json` en la raíz evita cuatro copias (se referencia con un `glob` de assets en cada `project.json`).

## Complexity Tracking

Sin violaciones de la constitución que justificar. Nota de deuda (no es violación): el checkout sigue duplicado. Las rutas cargan `page/{cart,checkout,thanks}`; `remote-entry/entry.component` duplica el checkout y solo es la raíz del arranque suelto (`bootstrap.ts`). Esta feature corrige el lint de **ambos** (si no, `eslint.debt.mjs` no queda vacío) y aplica el comportamiento nuevo (avisos) en el componente enrutado, más el mínimo para que el duplicado no pierda errores. Unificarlos queda fuera (fila existente en `TESTING.md`, F2/F3). La página de producto duplicada ya se eliminó (H6), así que el comportamiento de disponibilidad se aplica en `remote-entry/entry.component` de decide, la única.
