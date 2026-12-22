---

description: "Lista de tareas de la F3: carrito contra el backend y checkout único"
---

# Tasks: Carrito contra el backend y limpieza del checkout (F3)

**Input**: `specs/003-carrito-servidor-checkout/` (spec.md, plan.md, research.md, data-model.md, contracts/, quickstart.md)

**Prerequisites**: plan.md y spec.md (presentes), constitución 1.0.0. Versiones verificadas en `node_modules` el 2026-12-20: Angular 19.2.22, RxJS 7.8.2.

**Tests**: **obligatorios** (principio III y FR-018): en cada historia el test se escribe y se ve **fallar** antes del código. `HttpTestingController` por endpoint (método, URL, `withCredentials`, cuerpo). Sin backend real en los tests (MSW y Playwright son F4).

**Organization**: por historia de usuario. Una feature = una rama (`003-carrito-servidor-checkout`) = un PR.

**Backend**: el issue para que `POST /orders` vacíe el carrito ya existe: [JesusJs/the-tractor-store-backend-java#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20) (fecha objetivo del backend: 2026-12-30). La fila de deuda del vaciado no atómico lo cita (T045, T046). Esta feature **no** modifica el backend.

## Format: `- [ ] T### [P?] [US#?] Descripción con ruta`

- **[P]**: se puede hacer en paralelo (archivos distintos, sin depender de una tarea sin terminar).
- **[US#]**: historia de la spec (solo en fases de historia).
- Rutas relativas a la raíz del repo. Proyectos Nx: `shared-catalog`, `mfe_checkout`, `mfe_decide`, `mfe_explore`, `shell`.

## Reglas transversales (aplican a todas las tareas)

- Mensajes visibles en **inglés**; código, nombres y commits en inglés (conventional commits); sin `Co-Authored-By`; **sin `git push`**.
- **No** añadir reglas a `eslint.debt.mjs`; **no** relajar `depConstraints`; los MFEs no se importan entre sí.
- Ningún componente construye URLs: solo los tokens (`CART_API_URL`, `ORDER_API_URL`).
- Cada tarea termina diciendo qué se puede **ver** (comando o test) y solo se da por hecha si se ejecutó.

---

## Phase 1: Setup (línea base)

**Purpose**: medir de dónde se parte para poder afirmar que la cobertura no baja (SC-006).

- [X] T001 Confirmar rama `003-carrito-servidor-checkout` y árbol limpio (`git status`); ejecutar `pnpm install --frozen-lockfile`, `pnpm nx run-many -t lint`, `pnpm nx run-many -t test --configuration=ci` y `pnpm nx run-many -t build --configuration=production`; anotar (para el PR) la cobertura de líneas agregada (referencia: **79,8 %**) y por proyecto leyendo `coverage/**/lcov.info`. Ver: los tres comandos en verde antes de tocar nada.
- [X] T002 [P] Inventario de lo que se elimina o cambia: `grep -rn "localStorage" apps packages --include=*.ts`, `grep -rnE "clearCart|hydrateCart|getLocalCart|saveLocalCart|toggleCart|RemoteEntryComponent" apps packages --include=*.ts --include=*.html` y `grep -rn "loadCart" apps packages --include=*.ts`; pegar el resultado en la descripción del PR como "antes". No modifica archivos.

---

## Phase 2: Foundational (bloquea todas las historias)

**Purpose**: tipos y mensajes de error compartidos que usan US1, US3 y US4.

**⚠️ CRITICAL**: ninguna historia empieza antes de que `nx test shared-catalog` esté en verde tras esta fase.

- [X] T003 [P] Añadir `OrderRequestBody` a `packages/shared-catalog/src/models/catalog.models.ts`: `Omit<OrderPayload, 'extraPickups' | 'items'> & { extraPickups?: string; items: OrderPayloadItem[] }`. Restricción verbatim de data-model.md: `extraPickups` es `"a, b" o ausente (el contrato lo recibe como texto)`; regla: «`extraPickups` vacío ⇒ se omite; con elementos ⇒ `join(', ')`». Sin campos nuevos del contrato; exportar solo si un test lo necesita. Ver: `pnpm nx build shared-catalog` compila.
- [X] T004 [P] Test primero en `packages/shared-catalog/src/lib/api-error-message.spec.ts`: con `apiErrorMessage(err, { operation: 'cart-add' })` y `400` + `VALIDATION_ERROR` + **sin** `details` ⇒ «Your basket has reached its limit (50 different items, 99 units each).»; sin segundo argumento, con `details` presentes, o con otro `status`/`code` ⇒ texto genérico de siempre (H8); nunca devuelve `message` ni `details` del backend. Ver: el test falla.
- [X] T005 Implementar el parámetro opcional `ctx?: { operation: 'cart-add' }` en `packages/shared-catalog/src/lib/api-error-message.ts` (tabla fija; sin `ctx` el comportamiento no cambia) y exportar el tipo desde `packages/shared-catalog/src/index.ts` si hace falta. Ver: `pnpm nx test shared-catalog` en verde (T004 pasa).

**Checkpoint**: tipos y mensajes listos; `shared-catalog` en verde.

---

## Phase 3: User Story 2 - Una sola fuente de verdad y una decisión registrada (Priority: P1)

**Goal**: ADR con alternativas y tradeoffs; `CartService` como único dueño. Va **antes** que el código de US1 porque `CLAUDE.md` exige ADR antes de tocar arquitectura.

**Independent Test**: existe `docs/adr/0005-estado-del-carrito.md` con estado «aceptada (2026-12-22, por el autor)», dos alternativas con tradeoffs, recomendación y decisión; `nx lint` y la revisión de arquitectura confirman que el código la cumple (T049).

- [X] T006 [US2] Redactar `docs/adr/0005-estado-del-carrito.md` a partir de `docs/adr/0000-plantilla.md` (en español): estado **«Propuesta»** al redactarla y **«aceptada (2026-12-22, por el autor)»** tras la review del PR #10; contexto (principio IV, «desviación temporal», issue #1); alternativas A `CartService` en `shared-catalog` y B `CartStore` en `mfe-checkout` + CustomEvents tipados con la tabla de tradeoffs de `research.md §5`; **recomendación A** y decisión; consecuencias y limitaciones (vaciado no atómico tras `POST /orders` con enlace a [backend#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20); sin sincronización entre pestañas hasta recargar; `GET /cart/mini` no consumido por diseño; el aviso de vaciado incompleto pierde el `traceId` del `DELETE`); propuesta de **enmienda MINOR** de la constitución sobre la versión vigente en `main` (número exacto al rebasar; **no** se edita `constitution.md` en esta feature, H9); mitigación si se pasa a B (reubicación, API pública estable); y la **decisión del autor de implementar A** (A1). Ver: el archivo existe y no contiene el texto de la plantilla sin rellenar.
- [X] T007 [US2] Registrar la decisión en `docs/cumplimiento-guia.md` (FR-011): fila/nota que enlaza la ADR 0005, su estado «Propuesta» y la enmienda propuesta. Ver: `grep -n "0005" docs/cumplimiento-guia.md`.

**Checkpoint**: decisión registrada antes de reescribir `CartService`.

---

## Phase 4: User Story 1 - El carrito vive en el servidor (Priority: P1) 🎯 MVP

**Goal**: `CartService` pasa a ser caché reactiva de `GET /cart`, `POST /cart/items`, `DELETE /cart/items/{sku}`; precios reales; errores como `ApiError` con `ds-alert`; el pedido vacía el carrito del servidor línea a línea.

**Independent Test**: añadir `AU-07-YE`, recargar y abrir otra pestaña ⇒ 5000 en ambas y coincide con el recibo (tests por endpoint + Q1–Q5 del quickstart).

### Tests de `CartService` (escribir y ver fallar; mismo archivo, en orden)

- [X] T008 [US1] Reescribir `packages/shared-catalog/src/lib/cart.service.spec.ts` (carga): `loadCart` = `GET CART_API_URL`, `withCredentials: true`, respuesta JSON reemplaza `cart()` y fija `loaded()`; error 500 y red (`status 0`) ⇒ `ApiError` y `cart()` sin cambios (FR-005); **H10**: dos suscriptores concurrentes a `loadCart()`/`ensureLoaded()` ⇒ `expectOne` de **un solo** `GET`; con `loaded()` verdadero `ensureLoaded()` emite sin petición; un `loadCart()` posterior sin petición en vuelo sí vuelve a pedir; cookie ausente ⇒ el servidor responde carrito vacío y no hay error; `cart()` muestra exactamente `items`/`totalItems` de la respuesta (las líneas que el servidor omitió no aparecen ni cuentan, US1-AC6).
- [X] T009 [US1] En el mismo spec (mutaciones): `addToCart(sku)` = `POST CART_API_URL/items` cuerpo `{ sku }` (solo ese campo), `withCredentials`; `removeFromCart(sku)` = `DELETE CART_API_URL/items/{encodeURIComponent(sku)}`; respuesta `Cart` **sustituye** el signal tal cual (FR-002: sin recalcular ni precio «desde»); caso **SC-001** `AU-07-YE` con `price` 5000 y totales del servidor; errores 400 `VALIDATION_ERROR`, 404 `VARIANT_NOT_FOUND`, 409 `OUT_OF_STOCK`, 500 y red ⇒ `ApiError` y `cart()` intacto; `cartCount()` = `totalItems`; `removeFromCart` de un SKU ausente ⇒ 200 sin cambios y sin error.
- [X] T010 [US1] En el mismo spec (concurrencia, H3): mismo SKU ya en vuelo ⇒ **no** emite otra petición y devuelve la misma respuesta; SKUs distintos ⇒ una petición cada uno; dos respuestas desordenadas ⇒ solo se aplica la de mayor secuencia (la vieja no pisa el signal); `addToCart` encadenado con `concatMap` (como `decide`) sigue funcionando; **B1** `loadCart()` comparte la secuencia: un `GET` lanzado antes cuya respuesta llega después de la de un `POST` posterior **no** pisa el signal, y un `GET` más nuevo gana sobre una mutación vieja.
- [X] T011 [US1] En el mismo spec (pedido): `placeOrder` construye `items` desde `cart().items` reducidos a `{ variantId, quantity }` (FR-007; antes sin transformar, cambiado en T056) con tipo `OrderRequestBody` (sin `any`); `extraPickups` vacío ⇒ omitido, con valores ⇒ `join(', ')`; `POST ORDER_API_URL` con `withCredentials`; tras **201** quita las líneas **una a una y en secuencia** con `DELETE`, un `DELETE` fallido no cancela los siguientes ni oculta el recibo y el signal queda con lo que devolvió el último `DELETE` exitoso; errores 400, 404 `STORE_NOT_FOUND`/`VARIANT_NOT_FOUND`, 409 `OUT_OF_STOCK`, 500 y red ⇒ `ApiError` y carrito intacto; 409 `CART_EMPTY` ⇒ además `GET CART_API_URL` y se relanza el error; **H11**: con `tractor_cart` presente en `localStorage`, queda ausente tras instanciar el servicio (sin haberla leído) y el servicio nunca llama a `setItem`; `getOrder(id)` sin cambios (`GET ORDER_API_URL/{id}`).
- [X] T012 [US1] Reescribir `packages/shared-catalog/src/lib/cart.service.ts` según `contracts/cart-service.md` y `research.md §1–§4`: `_cart`/`cart`/`cartCount`/`loaded`, `loadCart()`+`ensureLoaded()` con una única petición compartida en vuelo (`shareReplay({ bufferSize: 1, refCount: false })` liberado en `finalize`), `addToCart`/`removeFromCart` con mapa `inFlight` por SKU y contador `seq`/`lastApplied` compartido por `loadCart()` y las mutaciones, `placeOrder` con vaciado `from(skus).pipe(concatMap(sku => remove(sku).pipe(catchError(() => EMPTY))))` y refresco en `CART_EMPTY`, borrado de `tractor_cart` en el constructor (`try/catch`). **Eliminar** `clearCart`, `hydrateCart`, `getLocalCart`, `saveLocalCart`, el uso de `localStorage` como fuente y la dependencia de `CatalogService`; sin `any`. Ver: `pnpm nx test shared-catalog` en verde (T008–T011 pasan) y `pnpm nx lint shared-catalog`.

**Checkpoint**: el servicio funciona solo; no continuar con los consumidores hasta que `shared-catalog` esté en verde.

### Tests de consumidores (en paralelo; cada uno falla antes de su implementación)

- [X] T013 [P] [US1] `packages/mfe-checkout/src/app/remote-entry/checkout.guards.spec.ts`: **H1** carrito sin cargar y servidor con líneas ⇒ el guard **permite** (usa `ensureLoaded()`); servidor vacío ⇒ redirige a `/mfe_explore` y devuelve `false`; error de carga ⇒ deja pasar y la página muestra el `ds-alert` (cambiado en T057); con `loaded()` verdadero no hay `GET`. Mantener los tests existentes de `checkoutFormGuard`.
- [X] T014 [P] [US1] `apps/shell/src/components/header/header.component.spec.ts`: al iniciar llama `loadCart()` una vez y un fallo es **silencioso** (sin excepción ni aviso, a propósito: C1); el contador muestra `cartCount()`; **H5** el componente ya no tiene `toggleCart` ni `console.log`.
- [X] T015 [P] [US1] `packages/mfe-checkout/src/page/cart/cart.component.spec.ts`: estado de carga; muestra precio, subtotal, impuesto y total del servidor; error de carga/quitar ⇒ `ds-alert` con mensaje (`apiErrorMessage`) y `traceId`, carrito sin cambios; quitar una línea deja las demás; carrito vacío por error de carga ⇒ vacío con aviso no bloqueante, nunca pantalla en blanco; quitar un SKU ausente (200 sin cambios) no muestra aviso.
- [X] T016 [P] [US1] `packages/mfe-checkout/src/page/thanks/thanks.component.spec.ts`: **H6/D1** con `history.state` `{ clearIncomplete: true }` y `cartCount() > 0` tras `loadCart()` muestra el `ds-alert` no bloqueante «Your order was placed, but some items are still in your basket.» y nunca oculta el recibo; **sin** ese state y con `cartCount() > 0` (volver a `thanks` tras añadir productos nuevos) **no** hay aviso; con el state pero carrito vacío tras `loadCart()` tampoco; `ngOnInit` llama `loadCart()`; error de `getOrder` ⇒ `ds-alert` con `traceId`.
- [X] T017 [P] [US1] `packages/mfe-checkout/src/page/checkout/checkout.component.spec.ts` (solo errores/carga; el resto va en US4): `loadCart` al iniciar con su `ds-alert` si falla; error de `placeOrder` (incluido 409 `CART_EMPTY`) ⇒ `ds-alert` con `traceId` y carrito intacto; tras el recibo navega a `thanks` con `state { clearIncomplete: true }` solo si `cartCount() > 0`, y sin state si el carrito quedó vacío.
- [X] T018 [P] [US1] `packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts`: casos 404 `VARIANT_NOT_FOUND`, 409 `OUT_OF_STOCK` y 400 de límites de `POST /cart/items` ⇒ `ds-alert` con el texto correcto (el de límites solo con `{ operation: 'cart-add' }`) y `traceId`; el carrito refleja lo que el servidor aceptó antes del fallo (`addToCart` ×N con `concatMap`).

### Implementación de consumidores

- [X] T019 [US1] `packages/mfe-checkout/src/app/remote-entry/checkout.guards.ts`: `cartNotEmptyGuard` pasa a retornar `Observable<boolean | UrlTree>` con `inject(CartService).ensureLoaded()` (error ⇒ carrito vacío ⇒ redirige). Ver: T013 pasa. **Actualizado (2026-12-20, a petición del autor): el guard devuelve `UrlTree` a `/mfe_explore` en lugar de `navigate` + `false`.**
- [X] T020 [US1] `apps/shell/src/components/header/header.component.ts` (y `.html` si referencia `toggleCart`): `loadCart()` en `ngOnInit` con `subscribe({ error: () => {} })`; eliminar `toggleCart` y su `console.log` (el botón ya navega con `routerLink`). Ver: T014 pasa y `grep -rn "console.log" apps/shell/src --include=*.ts | grep -v spec` sin resultados.
- [X] T021 [US1] `packages/mfe-checkout/src/page/cart/cart.component.{ts,html}`: estado de carga, `ds-alert` con `apiErrorMessage` + `traceId`, sin recalcular importes. Ver: T015 pasa.
- [X] T022 [US1] `packages/mfe-checkout/src/page/thanks/thanks.component.{ts,html}`: llamar `loadCart()` en `ngOnInit` y mostrar el aviso solo con `history.state.clearIncomplete` y `cartCount() > 0` (T016). Ver: T016 pasa.
- [X] T023 [US1] `packages/mfe-checkout/src/page/checkout/checkout.component.{ts,html}`: `loadCart()` al iniciar con su aviso y manejo de errores de `placeOrder` con `apiErrorMessage` + `traceId` y, tras el recibo, navegar a `thanks` con `state: { clearIncomplete: true }` solo si `cartCount() > 0`. Ver: T017 pasa.
- [X] T024 [US1] `packages/mfe-decide/src/app/remote-entry/entry.component.{ts,html}`: pasar `{ operation: 'cart-add' }` a `apiErrorMessage` y mostrar `ds-alert` con `traceId`. Ver: T018 pasa.

**Checkpoint**: `pnpm nx run-many -t test --projects=shared-catalog,mfe_checkout,mfe_decide,shell --configuration=ci` y `pnpm nx run-many -t lint` en verde. US1 usable por sí sola (precios reales, persistencia en servidor, errores visibles, pedido que vacía).

---

## Phase 5: User Story 3 - ~~Errores 404/409 al añadir desde la tarjeta de explore~~ (Priority: P2) — RETIRADA 2026-12-20 (T052)

> **Retirada por decisión del autor (2026-12-20): no aplica según la guía (cita del autor, 2026-12-20; la guía no está en el repo): Sesión 1, Fase 9 (Micro-Frontends y Module Federation), hito del Tractor Store, «El AddToCart del decide dispara el evento; el MiniCart del checkout lo escucha y recarga», y Sesión 1, Fase 5 (Storybook y Chromatic), `ts-product-card` «con y sin precio».** Añadir al carrito vive en decide. T025/T026 se hicieron y después se revirtieron en T052; FR-009 de la 002 queda cerrado como «no aplica».

**Goal**: la tarjeta de `mfe-explore` muestra 404 `VARIANT_NOT_FOUND` y 409 `OUT_OF_STOCK` con `traceId`, sin cambiar el contador (cierra FR-009 de la 002 en esa parte).

**Independent Test**: simular a nivel HTTP un 404 y un 409 en `POST /cart/items` y ver texto y `traceId` en el listado con el contador intacto.

- [X] ~~T025 [US3] Test primero en `packages/mfe-explore/src/page/machines/machines.component.spec.ts`: 409 ⇒ `ds-alert` «out of stock» con `traceId` y `cartCount()` igual; 404 ⇒ aviso de variante inexistente; 400 sin `details` ⇒ texto de límites (`{ operation: 'cart-add' }`); cerrar con ✕ lo quita; añadir otro producto con éxito lo quita; el componente **no** llama `loadCart()` (H2); clics repetidos del mismo SKU no duplican peticiones; no hay aviso de carga en explore (la carga del contador es del encabezado y silenciosa, C1). Ver: falla.~~ **Retirada: su código y tests se revirtieron en T052 (2026-12-20); no está entregada.**
- [X] ~~T026 [US3] `packages/mfe-explore/src/page/machines/machines.component.{ts,html}`: limpiar el aviso al volver a añadir con éxito y al cerrar; pasar `{ operation: 'cart-add' }`; **quitar** la llamada a `loadCart()` («so the guard works»). Ver: T025 pasa y `pnpm nx test mfe_explore`.~~ **Retirada: su código y tests se revirtieron en T052 (2026-12-20); no está entregada.**

**Checkpoint**: US3 verificable aunque el checkout siga igual.

---

## Phase 6: User Story 4 - Un solo formulario de checkout (Priority: P2)

**Goal**: una sola implementación del formulario y del modal de tiendas; `mfe_checkout` suelto hace el pedido contra el backend como en el shell.

**Independent Test**: arrancar `mfe_checkout` suelto y en el shell, hacer un pedido en ambos y comprobar errores, validaciones y recibo idénticos; `grep` muestra una sola plantilla del modal.

- [X] T027 [US4] **Antes de borrar nada**: leer `packages/mfe-checkout/src/app/remote-entry/entry.component.spec.ts` y listar los tests de a11y/modal/formulario que **no** tengan equivalente en `packages/mfe-checkout/src/page/checkout/checkout.component.spec.ts`; portarlos allí (adaptados a `CheckoutPageComponent`). Ver: `pnpm nx test mfe_checkout` en verde y la lista de tests portados en el mensaje del commit.
- [X] T028 [US4] Test primero en `packages/mfe-checkout/src/page/checkout/checkout.component.spec.ts`: flujo feliz (formulario válido + tienda ⇒ `placeOrder` con las líneas del carrito del servidor ⇒ navega a `/mfe_checkout/thanks` con `orderId` y sin `state` si el carrito quedó vacío); modal con `role="dialog"` y `aria-modal="true"`, Escape lo cierra y **H4** el foco vuelve al botón «CHOOSE A STORE» (comprobar `document.activeElement`). Ver: el test de foco falla.
- [X] T029 [US4] `packages/mfe-checkout/src/page/checkout/checkout.component.{ts,html}`: `openModal()` guarda `document.activeElement` y enfoca el diálogo; `closeModal()` restaura el foco tras la detección de cambios; conservar `role="dialog"`, `aria-modal` y Escape (FR-014). Ver: T028 pasa.
- [X] T030 [P] [US4] Test primero `packages/mfe-checkout/src/app/app.component.spec.ts` (nuevo): `selector` de `AppComponent` = tag de `packages/mfe-checkout/src/index.html` (contrato de selector movido del spec borrado) y la plantilla contiene `<router-outlet>`. Ver: falla (no existe).
- [X] T031 [P] [US4] Test primero `packages/mfe-checkout/src/app/app.routes.spec.ts` (nuevo): `mfe_checkout` carga `remoteRoutes` (carrito `''`, `checkout`, `thanks`), `''` exacto y `**` redirigen a `mfe_checkout`. Ver: falla.
- [X] T032 [US4] Crear `packages/mfe-checkout/src/app/app.component.ts` (standalone, `selector: 'app-mfe-checkout-entry'`, solo `<router-outlet />`) y actualizar `packages/mfe-checkout/src/app/app.routes.ts` según `contracts/checkout-standalone.md`; `packages/mfe-checkout/src/bootstrap.ts` arranca `AppComponent`. `index.html`, `main.ts`, `entry.routes.ts` y `module-federation.config.ts` **sin cambios**. Ver: T030 y T031 pasan.
- [X] T033 [US4] Eliminar `packages/mfe-checkout/src/app/remote-entry/entry.component.{ts,html,scss,spec.ts}` (`git rm`) y retirar cualquier import restante. Ver: `grep -rn "RemoteEntryComponent" packages/mfe-checkout/src` sin resultados y `grep -rn "Choose a Store" packages/mfe-checkout/src --include=*.html` con **una** coincidencia.
- [X] T034 [US4] Verificar el checkout único: `pnpm nx test mfe_checkout`, `pnpm nx lint mfe_checkout`, `pnpm nx build mfe_checkout --configuration=production` y confirmar que `module-federation.config.ts` sigue exponiendo solo `./Routes`. Ver: los tres en verde.
- [X] T035 [US4] Prueba manual del arranque suelto (quickstart §C; requiere el backend del repo hermano en `http://localhost:5271`): `pnpm nx serve mfe_checkout`, redirige a `/mfe_checkout`, pedido llega al backend (`GET /api/v1/orders/{id}`), mismo `ds-alert` con backend parado, Escape y retorno de foco, `/mfe_explore…` vuelve al carrito (limitación aceptada). Si no hay backend disponible, **decirlo** y dejar la comprobación pendiente en el PR; no afirmar que pasa. **EJECUTADA 2026-12-20 (Chrome + Playwright, backend dev real en :5271, `nx serve mfe_checkout` en :4203): 5/5 PASS.** (1) `/` redirige a `/mfe_checkout` y muestra el carrito; (2) pedido con `AU-07-YE`: `POST /orders` → `DELETE /cart/items/AU-07-YE` → recibo `$6,050.00`, y `GET /api/v1/orders/{id}` del backend devuelve `total=6050`, `storeId=store-a`; (3) con `POST /orders` bloqueado en el navegador (el backend no se paró): `ds-alert` «Cannot reach the server…», sigue en `/checkout` y el servidor conserva la línea; (4) con teclado (Tab×4, Enter): el foco entra en el diálogo (`aria-modal=true`), Escape cierra y el foco vuelve a «CHOOSE A STORE»; (5) `/mfe_explore/machines` termina en `/mfe_checkout`.

**Checkpoint**: US4 completa; solo hay un formulario y un modal.

---

## Phase 7: User Story 5 - El arranque de las apps tiene tests (Priority: P3)

**Goal**: cubrir el aviso de arranque con URL inválida y su ausencia con URL válida en las 4 apps (hallazgo #13 de la 002).

**Independent Test**: `pnpm nx run-many -t test --configuration=ci` incluye los 4 `main.spec.ts`; quitar el `catch` de un `main.ts` hace fallar al menos uno.

Cada spec usa `jest.isolateModulesAsync`, `jest.doMock('./environments/environment', …)` (`apiBaseUrl: ''` frente a `'http://localhost:5271'`) y un mock de `bootstrapApplication` de `@angular/platform-browser` (research §7). Inválida ⇒ aparece `[data-boot-error]` y `bootstrapApplication` **no** se llama; válida ⇒ se llama una vez y no hay aviso.

- [X] T036 [P] [US5] `apps/shell/src/main.spec.ts` (nuevo) con los dos casos anteriores.
- [X] T037 [P] [US5] `packages/mfe-explore/src/main.spec.ts` (nuevo).
- [X] T038 [P] [US5] `packages/mfe-decide/src/main.spec.ts` (nuevo).
- [X] T039 [P] [US5] `packages/mfe-checkout/src/main.spec.ts` (nuevo).
- [X] T040 [US5] Si `jest-preset-angular` no transforma el `import()` dinámico (único `[NEEDS CLARIFICATION]` de research §7), aplicar el **plan B**: extraer `startApp(importBootstrap, importBootError)` a un archivo cubierto invocado por cada `main.ts`, sin cambiar el comportamiento ni importar `shared-catalog` estáticamente en `main.ts`; registrar la decisión en el commit. Si el plan A funciona, marcar la tarea como no necesaria con una línea en el PR. **No necesaria (2026-12-20): el plan A funciona con `jest.requireActual("./main")` dentro de `isolateModulesAsync`.**
- [X] T041 [US5] Mutación (test del test, `quickstart.md`): quitar temporalmente el `.catch` de `packages/mfe-explore/src/main.ts`, confirmar que `main.spec.ts` falla y **revertir** (`git diff packages/mfe-explore/src/main.ts` vacío). Ver: fallo y luego verde.

**Checkpoint**: las 5 historias funcionan de forma independiente.

---

## Phase 8: Polish, documentación y cierre (FR-017)

**Purpose**: cerrar la deuda con fecha, medir y dejar el PR listo.

- [X] T042 Ejecutar `pnpm nx run-many -t test --configuration=ci` y leer las cifras reales de `coverage/**/lcov.info`: agregado ≥ **79,8 %** y ningún proyecto tocado por debajo de su línea base de T001 (R4: se borra un componente de 116 líneas y se reescribe `CartService`). Si baja, añadir tests antes de seguir. Ver: cifras medidas, no estimadas.
- [X] T043 [P] `TESTING.md`: **retirar** las filas cerradas (carrito del servidor/issue #1 y decisión CartStore, checkout duplicado, aviso del checkout duplicado, tests de `boot-error`/`main.ts` #13, `console.log` del encabezado); **conservar** la fila del deshabilitado «Out of stock» de la tarjeta de explore acotada a ese punto, con fecha 2026-12-30; actualizar la línea de `mfe-checkout` (72,5 %) y las cifras con lo medido en T042. **Superado por T052 (2026-12-20): la fila del «Out of stock» ya no se conserva.**
- [X] T044 [P] `docs/cumplimiento-guia.md`: retirar las mismas filas cerradas, conservar la de «Out of stock» (2026-12-30), actualizar la nota F7 («Aún falta: el 404/409 real…», checkout duplicado) el punto F1/F7 de calidad base, la fila F6 (cifra de `mfe-checkout`, hoy 61,7 % frente al 72,5 % de `TESTING.md`), cerrar el enlace al issue #1 (`cart.service.ts` ya no usa `localStorage`) y añadir la nota «`GET /cart/mini` no consumido por diseño» (research §3). **Superado por T052 (2026-12-20): la fila del «Out of stock» ya no se conserva.**
- [X] T045 [P] **Fila de deuda del vaciado no atómico** en `TESTING.md`: «Vaciado del carrito del servidor tras `POST /orders` línea a línea con `DELETE /cart/items/{sku}` (no atómico; N+1 peticiones; puede quedar a medias). Definitivo cuando el backend vacíe el carrito en la misma transacción: [JesusJs/the-tractor-store-backend-java#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20); entonces se quita el vaciado línea a línea de `CartService.placeOrder` y se actualiza `contracts/cart-service.md`» | F3 / backend | 2026-12-30.
- [X] T046 [P] En `docs/cumplimiento-guia.md`, tabla de deuda con fecha: una fila breve que enlaza a la de `TESTING.md` (T045) y a [backend#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20) sin repetir el texto completo (evita desincronización).
- [X] T047 [P] Verificar que `spec.md` ya enlaza backend#20 en Clarifications, FR-006 y Assumptions (actualizado tras `/speckit-analyze`). Ver: `grep -rnE "lo crea el autor|issue propuesto|Se propone un issue" specs/003-carrito-servidor-checkout` sin resultados.
- [X] T048 Comprobaciones de código de `quickstart.md §A`: `grep -rn "localStorage" apps packages --include=*.ts | grep -v spec` (una sola coincidencia: `removeItem('tractor_cart')` en `cart.service.ts`), sin `RemoteEntryComponent`, una sola plantilla «Choose a Store», sin `console.log` en el shell; y `git diff --stat main -- eslint.debt.mjs` vacío (sin reglas nuevas).
- [X] T049 Validación final: `pnpm nx run-many -t lint`, `pnpm nx run-many -t test --configuration=ci`, `pnpm nx run-many -t build --configuration=production` en los 6 proyectos en verde (FR-016, principio VIII); confirmar US2-2 («único dueño del estado»): ningún MFE guarda ni cachea el carrito fuera de `CartService`.
- [X] T050 Pruebas manuales Q1–Q8 de `quickstart.md §B` con el backend real (precio 5000 de `AU-07-YE`, persistencia en otra pestaña, una sola cookie y un solo `GET /api/v1/cart` al arrancar con sesión nueva, pedido, 404/409, límite, servidor caído). Lo que no se pueda ejecutar se declara pendiente en el PR. **EJECUTADA 2026-12-20 (Chrome + Playwright, backend dev real): 7 PASS + 1 limitación de datos (Q7).** Q1 PASS: línea `$5,000.00` (servidor `price=5000`), total `$6,050.00`. Q2 PASS: recargar y otra pestaña = misma línea y contador 1, `localStorage=[]`, una `tractor_cart` sembrada se borra sin leerse. Q3 PASS: 3→2 líneas (`DELETE`→200), total mostrado = total del servidor. **Q4 PASS con el criterio ajustado** («una sola sesión (un `Set-Cookie`); los `GET /cart` que coinciden en vuelo se comparten; la página de carrito refresca al entrar a propósito»): carrito vacío sin error, 1 cookie y 1 `Set-Cookie`; se observan 2 `GET /cart` en `/mfe_checkout…` (encabezado + refresco de la página, ~40 ms) y 1 en explore y decide. Q5 PASS: recibo `$6,050.00` = total visto, `DELETE` por línea, servidor y contador a 0, sin aviso de vaciado incompleto. Q6 PASS (en la página de producto de decide, donde vive añadir): 409 real (`CL-01-GY`, stock 0) y 404 real (`NOPE-00-XX`) con `ds-alert` y `Reference: <traceId>`, contador intacto, ✕ cierra y un añadido correcto lo quita; el listado de explore tiene 0 botones de añadir (esperado). **Q7 = limitación de los datos dev** (stock máx. 10, aplicado de forma acumulada, y 47 variantes: ni 99 unidades ni 50 líneas son alcanzables); el límite se verifica con test unitario (`api-error-message.spec.ts`, `entry.component.spec.ts` de decide) y con Q7b (UI con un 400 **simulado**) PASS. Q8 PASS: con `/api/v1/**` bloqueado, estado vacío + un solo `ds-alert` «Cannot reach the server…», encabezado sin aviso, contador 0. Guion: `evidencia/manual-checks.cjs`.
- [X] T051 Antes de cada commit: `git diff --cached --stat` y comprobar que el contenido coincide con el mensaje (conventional commits, en inglés, sin `Co-Authored-By`; incluir en un commit `docs(spec)` el borrado del borrador y el enlace a backend#20). **No** hacer `git push`. **Nota: el «borrador» ya no existía en la carpeta de la spec al implementar; el enlace a backend#20 ya estaba en `spec.md` (3 sitios). Sin `git push`.**

- [X] T052 [US3] **Retirar la parte de añadir de explore** (2026-12-20): eliminado `onAddToCart` y la dependencia de `CartService` de `machines.component` (y el enlace `(addToCart)` de su plantilla), y `addToCart`, `onAddToCartClick` y `selectedVariant` de `ds-product-card`, con sus tests; nuevos tests: explore no toca el carrito ni tiene botón de añadir, la tarjeta se renderiza sin API de añadir, y `registerCustomElements` (para no bajar la cobertura de `ts-design-system`).
- [X] T053 **Criterio de Q4 ajustado** (2026-12-20, decisión del autor, sin tocar código): «una sola sesión (un `Set-Cookie`); los `GET /cart` que coinciden en vuelo se comparten; la página de carrito refresca al entrar a propósito». Q4 → PASS.
- [X] T054 Guion de las pruebas manuales copiado a `specs/003-carrito-servidor-checkout/evidencia/manual-checks.cjs` (se volvió a ejecutar desde esa ruta el 2026-12-20: 13 PASS + Q7 como limitación de datos).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (1)** → **Foundational (2)** → historias. Foundational bloquea todo.
- **US2 (Phase 3)** va primero entre las historias: la ADR precede al código (`CLAUDE.md`).
- **US1 (Phase 4)** depende de Foundational (T003–T005). Dentro de US1: T008–T012 (servicio) **antes** de T013–T024 (consumidores).
- **US3 (Phase 5)** depende de T012 (el servicio del servidor produce los 404/409) y de T005.
- **US4 (Phase 6)** depende de US1 (T017/T023 tocan el mismo `checkout.component.*`; ejecutar US1 antes) y de T012.
- **US5 (Phase 7)** es independiente del resto y puede hacerse en paralelo desde Foundational.
- **Polish (8)** depende de todas las historias deseadas.

### Within Each Story

Test que falla → implementación → test en verde. Servicio antes que componentes. Portar tests (T027) antes de borrar (T033).

### Dependencias entre historias

- US1 ⟵ Foundational. US2 ⟵ nada (documental). US3 ⟵ US1 (servicio). US4 ⟵ US1 (mismo componente de checkout). US5 ⟵ nada.

---

## Parallel Opportunities

- **Fase 1**: T002 en paralelo con T001 (solo lectura).
- **Fase 2**: T003 y T004 en paralelo.
- **US1, tests de consumidores** (tras T012): T013, T014, T015, T016, T017, T018 en paralelo (paquetes y archivos distintos); luego sus implementaciones T019–T024 también en paralelo entre sí (cada una depende solo de su test).
- **US4**: T030 y T031 en paralelo.
- **US5**: T036–T039 en paralelo.
- **Polish**: T043–T047 en paralelo (archivos distintos).
- **Entre historias** (con equipo): US2 y US5 pueden ir en paralelo con Foundational/US1.

### Ejemplo: tests de consumidores de US1

```bash
# Tras T012 (cart.service.ts en verde), en paralelo:
Task: "T013 guard asíncrono en packages/mfe-checkout/src/app/remote-entry/checkout.guards.spec.ts"
Task: "T014 loadCart al iniciar en apps/shell/src/components/header/header.component.spec.ts"
Task: "T015 errores y totales en packages/mfe-checkout/src/page/cart/cart.component.spec.ts"
Task: "T016 aviso derivado en packages/mfe-checkout/src/page/thanks/thanks.component.spec.ts"
Task: "T018 casos 404/409/400 en packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts"
```

---

## Implementation Strategy

### MVP primero (US1, con la ADR delante)

1. Fase 1 y 2 (línea base, `OrderRequestBody`, mensaje de límites).
2. US2 mínima: ADR en estado «Propuesta» (T006–T007).
3. US1: servicio (T008–T012) → **parar y validar** `nx test shared-catalog` → consumidores (T013–T024).
4. **Validar US1** de forma independiente (tests + Q1–Q5) y, si se quiere, mostrar el MVP.

### Entrega incremental

1. US1 + US2 → precios reales, carrito persistente en el servidor y decisión registrada.
2. ~~US3 → errores 404/409 en explore~~ (retirada 2026-12-20, T052).
3. US4 → checkout único (la más invasiva en archivos; commit propio).
4. US5 → tests de arranque.
5. Polish → deuda con fecha, cobertura medida, PR.

### Riesgos a vigilar

- **R1** se pasa a `CartStore`: reubicación, no reescritura (API pública estable).
- **R3** sesiones duplicadas con cookie ausente: cubierto por T008 (un solo `GET`) y Q4.
- **R4** cobertura: medirla en T042 antes de dar por cerrado SC-006.

## Notes

## Review 003 (2026-12-20) — correcciones

- [X] T055 `CartService.mutate`: libera la clave de `inFlight` en `tap({ complete, error })` antes de que el `complete` llegue a los suscriptores (`finalize` solo para unsubscribe); tests: 3 `addToCart` del mismo SKU encadenados con `concatMap` = 3 `POST` y 3 unidades, reintento tras error, y decide con cantidad 3 y `CartService` real (review #1).
- [X] T056 `getOrder` con `encodeURIComponent` y `placeOrder` con solo `variantId` y `quantity` (`OrderRequestItem`), con tests (review #3, #4).
- [X] T057 El guard del checkout deja pasar si la carga falla (la página muestra el `ds-alert`), con tests; `logHttpError` (solo status, code y traceId) en recomendaciones y `boot-error`; comentario obsoleto de `cart.component.ts` (review BAJA).
- [X] T058 Eliminado `ds-checkout-store` (sin consumidores) con su spec; tokens en lo nuevo y barato de los SCSS; T025/T026 marcadas como retiradas; spec en `Implemented` y sin «explore» en US1-AC4/FR-004/SC-003 (review #6–#9).
- [X] T059 `TESTING.md`: filas fechadas de CSRF/CORS (2026-12-30, backend) y de valores fijos en SCSS; cifras al día (263 tests, 90,3 % de líneas).

## Hallazgos de prueba manual (2026-12-22)

- [X] T060 [H-M1] Tests primero (rojo confirmado: 9 fallos en `mfe_decide` y suite de `shared-catalog` sin compilar): `api-error-message.spec.ts` (texto «Added X of N units…» con `added`/`requested`, singular, sin conteos, otros errores, sin texto del backend) y `entry.component.spec.ts` (`+` se detiene en el stock, descuenta lo que ya está en el carrito solo para ese SKU, 0 disponibles, cantidad mayor no envía nada, el límite sigue a la variante, 409 a medias = aviso `warning` con conteos, referencia en `<small>` y recarga del carrito, 409 en la primera unidad, recarga fallida sin ocultar el aviso, cerrar/cambiar de variante lo limpia, y con `CartService` real: 7 `POST`, 409 y un `GET /cart`).
- [X] T061 [H-M1] `apiErrorMessage` acepta `added` y `requested` en el contexto `cart-add` (FR-020); `entry.component` limita la cantidad con `available` = stock − unidades en el carrito de ese SKU (FR-019), cuenta las unidades aceptadas, muestra el aviso `warning`, recarga carrito y stock.
- [X] T062 [H-M1] Guion `evidencia/manual-checks.cjs` (Q6): el 409 ahora se espera como aviso «out of stock»/«Only N available» con etiqueta «Warning» (ver T066). El guion no se pudo volver a ejecutar aquí (necesita el backend dev y los servidores en marcha).
- [X] T063 [H-M2] Tests primero (rojo confirmado: 5 fallos en `mfe_checkout`) en `checkout.component.spec.ts`: sin texto, etiqueta ni input «Store ID»; el valor vive en el `FormControl` (obligatorio); elegir en el modal lo fija, es válido al instante y muestra el nombre (no el id); sin error antes de intentarlo; cerrar el modal sin elegir muestra «Choose a store»; elegir después lo quita; el pedido se envía con el id elegido; el test de a11y de etiquetas pasa de «≥ 5» a 4 inputs.
- [X] T064 [H-M2] `checkout.component.html` sin el campo ni su aviso «Verifying store…»; `checkout.component.ts` sin la validación asíncrona de 400 ms (el valor solo puede venir de la lista) y con `markAsTouched` al cerrar el modal (FR-021). `manual-checks.cjs` no dependía del campo: sin cambios.
- [X] T066 [H-M1] Ajuste (2026-12-22): con `added = 0` el aviso dice «This item is out of stock.» u «Only N available» (si queda stock) y «Added X of N units…» solo con `added ≥ 1`; con todas las unidades ya en el carrito, «All available units are already in your basket» en lugar de «Only 0 available». Tests primero (rojo: 4 fallos en `mfe_decide` y 3 errores de compilación en `shared-catalog`); `apiErrorMessage` recibe `available`; el refresco de stock tras el 409 conserva el último valor mientras llega el nuevo (sin parpadeo). Q6 del guion acepta «out of stock» u «Only N» y exige que no diga «Added» (no se pudo ejecutar aquí: necesita el backend dev).
- [X] T065 Cifras de `TESTING.md` al día tras ambos hallazgos.


- Flujo posterior (lo lanza el usuario, no es una tarea): `/speckit-analyze`, aprobación, `/clear`, `/speckit-implement`; después `/review-spec` (agentes `architecture-reviewer`, `spec-reviewer`, `security-reviewer`), `/pr` y `/log-practica`.
- `[P]` = archivos distintos y sin dependencia sin terminar. Commit por tarea o grupo lógico.
- Nada se afirma como verde sin haberlo ejecutado; lo manual que dependa del backend se declara pendiente si no se pudo correr.
- El contrato del backend es la fuente de verdad; ante un campo que falte, marcar `[NEEDS CLARIFICATION]` y preguntar, no inventar.
