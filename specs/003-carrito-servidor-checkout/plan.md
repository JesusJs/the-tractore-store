# Implementation Plan: Carrito contra el backend y limpieza del checkout (F3)

**Branch**: `003-carrito-servidor-checkout` | **Date**: 2026-12-20 | **Spec**: [spec.md](./spec.md)

**Input**: `specs/003-carrito-servidor-checkout/spec.md`. Constitución aplicable: **1.0.0** (la vigente en esta rama). Contrato verificado contra `docs/api-contract.md` de `main` del backend (leído el 2026-12-20, secciones *Cart* y *Order*).

## Summary

Cinco entregas en un PR, cada una con test primero (principio III):

1. **P1 Carrito del servidor**: `CartService` (`shared-catalog`) deja de escribir en `localStorage` y de recalcular precios con `CatalogService`; pasa a ser una caché reactiva (signals) de `GET /cart`, `POST /cart/items` y `DELETE /cart/items/{sku}`. Todo error es un `ApiError` y deja el carrito mostrado intacto. Tras el 201 de `POST /orders` quita las líneas una a una. Ver [research.md §1–§4](./research.md) y [contracts/cart-service.md](./contracts/cart-service.md).
2. **P1 Dueño único del estado**: ADR 0005 («Propuesta, pendiente del visto bueno del mentor en el PR») recomienda `CartService` en `shared-catalog`; `CartStore` + CustomEvents tipados queda como alternativa descartada con tradeoffs. Ver [research.md §5](./research.md).
3. **P2 Errores 404/409 en la tarjeta de explore**: el handler ya existe (`machines.component.ts`); falta limpiar el aviso al volver a añadir y probar 404/409/400 reales de `POST /cart/items`.
4. **P2 Un solo checkout**: se conserva `page/checkout` (ya llama al backend) y se elimina `remote-entry/entry.component.*`. El arranque suelto pasa a una raíz mínima con `<router-outlet>` y las rutas montadas bajo `mfe_checkout`, de modo que las URLs son idénticas a las del shell. Ver [research.md §6](./research.md) y [contracts/checkout-standalone.md](./contracts/checkout-standalone.md).
5. **P3 Tests de arranque**: un `main.spec.ts` por app (4) que cubre aviso con URL inválida y ausencia con URL válida. Ver [research.md §7](./research.md).

### Hallazgos del diseño (no estaban en la spec; decididos aquí)

| # | Hallazgo (evidencia) | Decisión |
|---|---|---|
| H1 | `cartNotEmptyGuard` lee `cartCount()` de forma **síncrona**. Con el carrito en el servidor, un enlace directo o una recarga en `/mfe_checkout/checkout` ve `0` (aún no cargado) y redirige a explore (`checkout.guards.ts`). | El guard pasa a **asíncrono**: `CartService.ensureLoaded()` carga si hace falta y decide con el resultado. Test de regresión incluido. |
| H2 | Hoy solo `machines.component` (explore) y las páginas de checkout llaman a `loadCart()`; nadie lo hace al arrancar. Con el carrito en el servidor, tras recargar en cualquier ruta el contador del encabezado mostraría 0. | El `HeaderComponent` del shell llama a `loadCart()` al iniciar (fallo silencioso: las páginas que cargan ya muestran su aviso). Se retira la llamada de `machines.component` («so the guard works»), que ya cubre H1. |
| H3 | Las respuestas de dos mutaciones, o de un `GET /cart` y una mutación, pueden llegar desordenadas y la más vieja pisaría el signal. | Número de secuencia por petición, **incluida `loadCart()`**: solo se aplica una respuesta más nueva que la última aplicada (un `GET` lento y antiguo no pisa un `POST` posterior). Alternativa (cola `concatMap`) descartada por coste. [research.md §2](./research.md). |
| H4 | `page/checkout` no devuelve el foco al cerrar el modal; la spec (US4-3, FR-014) lo exige. Ninguna de las dos copias lo hace hoy. | Se añade en la única implementación, con test. |
| H5 | `toggleCart` del encabezado es código muerto: el botón ya navega con `routerLink="/mfe_checkout"` y el método solo hace `console.log`. | Se elimina `toggleCart` (cierra la fila de deuda del `console.log`). |
| H6 | `thanks` no puede conocer un fallo del vaciado a partir de `placeOrder` sin pasar estado entre rutas. | `CheckoutPageComponent`, tras recibir el recibo, navega a `thanks` con `state: { clearIncomplete: true }` solo si `cartCount() > 0` (el vaciado falló); `thanks` muestra el aviso solo con ese state y con líneas aún en el carrito tras `loadCart()`. Sin estado nuevo en `CartService` y sin falsos positivos al volver a `thanks` con productos nuevos. [research.md §4](./research.md). |
| H7 | `OrderPayload.extraPickups` está tipado `string[]` pero el backend recibe `string` (`"a, b"`); hoy se arregla con `any`. | Tipo `OrderRequestBody` interno que elimina los 4 `any` de `cart.service.ts` (parte de la deuda de lint fechada). No cambia el contrato. |
| H8 | `VALIDATION_ERROR` sin `details` en `POST /cart/items` significa límite de 50 líneas / 99 unidades; hoy cae en el texto genérico «The request could not be processed.». | **Cerrado.** El texto de límite se aplica **solo** a `POST /cart/items` + `400` + `VALIDATION_ERROR` + sin `details`: `apiErrorMessage(err, { operation: 'cart-add' })` (parámetro opcional; sin él el comportamiento no cambia) y solo `machines` y `decide` lo pasan. El `400` de `DELETE` o de `POST /orders` mantiene el texto genérico. |
| H9 | La enmienda de la constitución debe tener una versión. | **Cerrado.** La ADR propone una enmienda **MINOR** sobre la versión vigente en `main`; el número exacto se fija al rebasar la rama. No se toca `constitution.md` en esta feature. |
| H10 | `loadCart()` y `ensureLoaded()` llamados a la vez (encabezado, guard y página al arrancar) harían varios `GET /cart` y, con cookie ausente, el servidor podría crear sesiones distintas (R3). | **`loadCart()` y `ensureLoaded()` comparten una única petición `GET /cart` en vuelo** (`shareReplay` liberado en `finalize`). Test: dos suscriptores concurrentes ⇒ `expectOne` de un solo `GET`. **Criterio aceptado (Q4, 2026-12-20):** una sola sesión (un `Set-Cookie`); los `GET /cart` que coinciden en vuelo se comparten; la página de carrito refresca al entrar a propósito (por eso en `/mfe_checkout…` se observan 2 `GET` no simultáneos: encabezado + página). |
| H11 | Quien usó versiones anteriores conserva `tractor_cart` en `localStorage` (dato huérfano). | Al construirse `CartService` se **borra** esa clave (`try/catch`, sin leerla). Test: clave presente ⇒ ausente tras instanciar. |

## Technical Context

**Language/Version**: TypeScript 5.6 · Angular 19.2 (standalone + signals; versión verificada en `node_modules` durante `/speckit-tasks`) · Node 22 · pnpm 10 · Nx 20.8.4

**Primary Dependencies**: `@angular/common/http` (`HttpClient`, `HttpTestingController`), RxJS (`concatMap`, `from`, `finalize`), `@angular/router` (guards funcionales con retorno `Observable`). **Sin dependencias nuevas.**

**Storage**: N/A en el cliente. El carrito vive en el servidor, ligado a la cookie HttpOnly `ts_session` que el front no lee. Se elimina el uso de `localStorage` como fuente; solo queda el borrado único de la clave antigua `tractor_cart` (H11).

**Testing**: Jest 29 + jest-preset-angular, TestBed, `HttpTestingController` por endpoint (método, URL, `withCredentials`); sin llamar al backend real. MSW y Playwright quedan para F4.

**Target Platform**: navegadores modernos; shell (host) + 3 remotes, cada uno arrancable suelto.

**Project Type**: monorepo Nx con micro-frontends.

**Performance Goals**: sin objetivo medible; evitar peticiones duplicadas (guard con carga compartida; un `GET /cart` por navegación de página como máximo salvo recarga explícita).

**Constraints**: MFEs no se importan entre sí; `shared-catalog` sin dependencias del workspace; `depConstraints` intactos; cobertura de proyectos tocados sin bajar (agregado ≥ 79,8 %); `eslint.debt.mjs` no recibe reglas; backend sin cambios; mensajes en inglés.

**Scale/Scope**: 1 servicio reescrito, 1 guard, 3 páginas de checkout, 1 componente de explore, 1 del shell, 1 componente eliminado + 1 raíz nueva, 4 `main.spec.ts`, 1 ADR, 1 fila de issue de backend.

## Constitution Check (1.0.0)

*GATE: pasa antes de Phase 0; re-evaluado tras Phase 1.*

| Principio | Evaluación | Estado |
|---|---|---|
| I Contrato primero | Se consumen `GET /cart`, `POST /cart/items` (`{ sku }`), `DELETE /cart/items/{sku}` y `POST /orders` solo con los campos del contrato; URL desde `CART_API_URL`/`ORDER_API_URL`; `withCredentials` en todas; 404/409 visibles con `ds-alert`. `GET /cart/mini` **no** se usa (research §3). Cierra la deuda «consumir el carrito del servidor». | ✅ |
| II Fronteras | Toda la lógica nueva en `shared-catalog` (sin depender de nadie) y en cada MFE solo desde `shared-catalog`/`ts-design-system`. `CartService` deja de depender de `CatalogService` (misma lib). El shell importa `shared-catalog` como hoy. Sin imports entre MFEs. `nx lint` lo verifica. | ✅ |
| III Pruebas primero | Cada tarea empieza por un test que falla (orden en [research.md §8](./research.md)); `HttpTestingController` por endpoint; regresión para H1 (guard) y para el precio «desde» (SC-001). | ✅ (se verifica en `/speckit-analyze`) |
| IV Estado y comunicación | **Punto de la decisión.** La constitución dice «hasta entonces no se amplía el uso de `CartService` a estado nuevo». Esta feature **sustituye la fuente de verdad** (de `localStorage` al servidor) manteniendo el mismo signal y casi la misma API pública, y **añade solo metadatos de caché** (`loaded`, petición en vuelo, `seq`), sin datos de dominio nuevos; elimina la copia en el navegador (lo que pide el principio). El autor decidió implementar la opción A antes del visto bueno del mentor. La ADR 0005 recomienda confirmar el servicio compartido y queda «Propuesta, pendiente del visto bueno del mentor». Mitigación si el mentor elige `CartStore`: la API pública de `CartService` no cambia, así que mover el dueño a `mfe-checkout` es una reubicación. | ⚠️ Condicionado al visto bueno del mentor (documentado en Complexity Tracking) |
| V Design system / a11y | Avisos con `ds-alert` (`role="alert"`); el modal conserva `role="dialog"`/`aria-modal` y gana retorno de foco; sin valores fijos de color. Sin componentes nuevos en `ts-design-system`. | ✅ |
| VI Seguridad | El front no lee `ts_session`; se elimina `localStorage` del carrito (ningún dato del usuario persiste en el navegador); el texto del aviso viene de una tabla fija, no del `message` del backend; el `console.error` del interceptor sigue sin cuerpo ni cabeceras. Sin `innerHTML`. | ✅ |
| VII Simplicidad | Se elimina código (componente duplicado, `hydrateCart`, `localStorage`, `toggleCart`). La única pieza no trivial añadida (número de secuencia, H3) se justifica en Complexity Tracking. | ✅ |
| VIII Entregable | `lint`, `test` y `build:production` de los 6 proyectos en verde (quickstart). El cambio del arranque suelto toca `bootstrap.ts` e `index.html` de `mfe_checkout`: se verifica con `build` y servido suelto. | ✅ |
| Gobernanza | El cambio de arquitectura va primero en ADR (0005). La enmienda de la constitución se **propone** en la ADR y no se aplica sin aprobación del autor/mentor (H9). | ✅ |

**Re-evaluación tras el diseño (Phase 1)**: sin cambios. El único ⚠️ (principio IV) es la propia decisión que entrega la feature.

## Project Structure

### Documentation (this feature)

```text
specs/003-carrito-servidor-checkout/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── cart-service.md              # API pública de CartService y mapeo HTTP ↔ estado
│   ├── checkout-standalone.md       # rutas y raíz del arranque suelto de mfe_checkout
│   └── (el issue del backend ya existe: JesusJs/the-tractor-store-backend-java#20)
└── tasks.md            # lo genera /speckit-tasks
```

### Source Code (repository root)

```text
packages/shared-catalog/src/lib/cart.service.ts            # REESCRITO: servidor como fuente; GET único en vuelo (H10); borra tractor_cart (H11); sin hydrate/any
packages/shared-catalog/src/lib/cart.service.spec.ts       # REESCRITO: HttpTestingController por endpoint
packages/shared-catalog/src/lib/api-error-message.ts       # MOD: texto de límites solo con { operation: 'cart-add' } (H8)
packages/shared-catalog/src/lib/api-error-message.spec.ts  # MOD
packages/shared-catalog/src/models/catalog.models.ts       # MOD: OrderRequestBody (sin any); Cart/CartItem sin cambios

packages/mfe-checkout/src/app/app.component.ts             # NUEVO: raíz con <router-outlet>, selector app-mfe-checkout-entry
packages/mfe-checkout/src/app/app.component.spec.ts        # NUEVO: contrato selector ↔ index.html (movido del spec borrado)
packages/mfe-checkout/src/app/app.routes.ts                # MOD: montar remoteRoutes bajo 'mfe_checkout' + redirecciones
packages/mfe-checkout/src/bootstrap.ts                     # MOD: arranca AppComponent
packages/mfe-checkout/src/app/remote-entry/entry.component.{ts,html,scss,spec.ts}  # ELIMINADOS (duplicado)
packages/mfe-checkout/src/app/remote-entry/checkout.guards.ts (+ .spec)            # MOD: guard asíncrono (H1)
packages/mfe-checkout/src/page/cart/cart.component.{ts,html,spec.ts}               # MOD: estado de carga y aviso de error
packages/mfe-checkout/src/page/checkout/checkout.component.{ts,html,spec.ts}       # MOD: foco del modal; CART_EMPTY refresca; navega a thanks con state si el vaciado falló
packages/mfe-checkout/src/page/thanks/thanks.component.{ts,html,spec.ts}           # MOD: aviso solo con state { clearIncomplete: true } (H6)

packages/mfe-explore/src/page/machines/machines.component.{ts,spec.ts}  # MOD: limpiar aviso al añadir; quitar loadCart()
packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts       # MOD: casos 404/409/400 de POST /cart/items
apps/shell/src/components/header/header.component.{ts,spec.ts}         # MOD: loadCart() al iniciar; quitar toggleCart (H2, H5)

apps/shell/src/main.spec.ts, packages/mfe-{explore,decide,checkout}/src/main.spec.ts  # NUEVOS (FR-015)

docs/adr/0005-estado-del-carrito.md           # NUEVA (Propuesta)
docs/cumplimiento-guia.md, TESTING.md         # MOD: cerrar filas, fechas, cifras medidas al final
docs/practicas-ia.md                          # lo actualiza /log-practica
```

**Structure Decision**: sin proyectos Nx nuevos. La lógica de carrito se queda en `shared-catalog` (único dueño, ADR 0005); el checkout se reduce a las tres páginas lazy de `entry.routes.ts` más una raíz mínima solo para el arranque suelto.

## Complexity Tracking

| Elemento | Por qué hace falta | Alternativa más simple descartada porque |
|---|---|---|
| Número de secuencia por petición en `CartService` (H3) | Dos mutaciones, o un `GET` y una mutación, pueden responder desordenadas; sin esto, un 200 viejo deja el contador y la lista desactualizados hasta recargar (FR-002, SC-002). ~6 líneas. | «La última respuesta gana» sin más: incorrecto bajo carga normal (clic en dos tarjetas). Cola `concatMap` global: serializa también las lecturas y complica el manejo de errores por operación. |
| Guard asíncrono con `ensureLoaded()` (H1) | Sin él, recargar en `/mfe_checkout/checkout` redirige a explore: regresión funcional frente a hoy (el `localStorage` era síncrono). | Mantener el guard síncrono y cargar el carrito en cada página: la redirección ocurre antes de que cargue la página. |
| `ApiError` → texto de límites (H8) | La spec pide «mensaje comprensible, no el texto técnico» para 50/99. | Dejar el genérico: el usuario no sabe qué hacer. |
| Estado de la ADR «Propuesta» con la feature ya implementada sobre la opción recomendada | La spec (FR-010) y el principio IV lo piden así; el autor decidió implementar la opción A antes del visto bueno del mentor, que decide en el PR; si elige `CartStore`, pasar a él es una reubicación (API pública estable). | Esperar a la ADR aceptada: bloquea la feature entera y contradice la fecha 2026-12-30. |
