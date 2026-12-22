# Feature Specification: Carrito contra el backend y limpieza del checkout (F3)

**Feature Branch**: `003-carrito-servidor-checkout`

**Created**: 2026-12-20

**Status**: Implemented

**Input**: User description: "F3 del front: carrito contra el backend y limpieza del checkout. Alcance: (1) el carrito deja de ser solo local y usa la API de carrito del backend (cookie ts_session, withCredentials), con los errores mostrados por ApiError y ds-alert como en la F2; cierra el issue #1; (2) decidir CartService vs CartStore como fuente única del estado del carrito y registrarlo en un ADR con alternativas y tradeoffs; (3) FR-009 diferido de la 002: el botón de añadir en la tarjeta de explore muestra los errores 404/409 al usuario; (4) eliminar la duplicación del checkout (entry.component vs checkout.component: formulario y modal de tiendas), diferida de la 002 como T011/T025 y hallazgo #8, sin romper el arranque standalone del MFE; (5) hallazgo #13 diferido: tests de arranque. Fuera de alcance: MSW y Playwright (F4), migración de Angular y Nx, despliegue. La rama sale de 002-errores-url-lint porque depende de su código."

**Base**: la rama sale de `002-errores-url-lint` porque depende de su código (`ApiError`, `ds-alert`, URL por entorno).

**Contrato de referencia (Principio I)**: [`docs/api-contract.md` en `main` del backend](https://github.com/JesusJs/the-tractor-store-backend-java/blob/main/docs/api-contract.md), secciones *Cart* y *Order*. El error único es `{ code, message, details?, traceId }`. Cierra el issue [#1](https://github.com/JesusJs/the-tractore-store/issues/1).

## Clarifications

### Session 2026-12-20

- Q: ¿Qué se hace con el carrito que versiones anteriores guardaron en el navegador? → A: Se descarta; el servidor es la única fuente de verdad.
- Q: ¿Qué entrega esta spec de FR-009 de la 002? → A: **Nada: FR-009 queda cerrado como «no aplica según la guía»** (decisión del autor, 2026-12-20). Añadir al carrito vive en decide (según la guía (cita del autor, 2026-12-20; la guía no está en el repo): Sesión 1, Fase 9 (Micro-Frontends y Module Federation), hito del Tractor Store, «El AddToCart del decide dispara el evento; el MiniCart del checkout lo escucha y recarga», y Sesión 1, Fase 5 (Storybook y Chromatic), `ts-product-card` «con y sin precio»); la tarjeta de explore solo muestra el producto. Se retira de la US3 el manejador de añadir de explore (antes se pensaba entregar solo los errores 404/409 en la tarjeta y diferir el «Out of stock» al 2026-12-30).
- Q: ¿Cómo se vacía el carrito del servidor tras el pedido, si `POST /orders` no lo hace? → A: El front quita las líneas una a una tras el 201. No es atómico y se documenta. Issue creado: [backend#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20) («`POST /orders` debe vaciar el carrito en la misma transacción»); esta spec no toca el backend.
- Q: ¿Qué recomienda la ADR sobre el dueño del estado del carrito? → A: `CartService` en `shared-catalog` como único dueño; `CartStore` en `mfe-checkout` con eventos tipados queda como alternativa descartada, con sus tradeoffs. Estado de la ADR: «aceptada (2026-12-22, por el autor)»; la decisión es del autor (principio IV).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - El carrito vive en el servidor (Priority: P1)

Una persona añade tractores al carrito, ve el precio real de cada variante, recarga la página o abre otra pestaña con la misma sesión y su carrito sigue igual; al quitar una línea o hacer el pedido, el carrito refleja siempre lo que el servidor tiene.

**Why this priority**: es la desviación temporal más antigua de la guía (issue #1) y hoy el carrito muestra el precio "desde" en 7 de 23 productos mientras el recibo cobra el precio real.

**Independent Test**: con el backend real o simulado a nivel HTTP, añadir `AU-07-YE`, recargar y abrir otra pestaña: el carrito muestra 5000 en ambas y coincide con el recibo del pedido.

**Acceptance Scenarios**:

1. **Given** un carrito vacío, **When** la persona añade una variante, **Then** el carrito (página y contador del encabezado) muestra la línea con el precio real de la variante que devuelve el servidor.
2. **Given** un carrito con líneas, **When** recarga la página o abre otra pestaña con la misma sesión, **Then** ve el mismo contenido sin depender del almacenamiento del navegador.
3. **Given** un carrito con varias líneas, **When** quita una, **Then** las demás no cambian y el total se recalcula con lo que devuelve el servidor.
4. **Given** una petición de carrito que falla (404, 409, 400, 500 o red), **When** la persona intenta añadir o quitar, o cargar el carrito en las pantallas de carrito y checkout, o añadir desde la página de producto de decide, **Then** ve un `ds-alert` con el mensaje y el `traceId`, y el carrito mostrado no cambia. La carga inicial del contador del encabezado falla en silencio a propósito (el contador queda en 0).
5. **Given** un carrito con líneas, **When** hace el pedido con éxito, **Then** el carrito (servidor y pantalla) queda vacío y el recibo coincide con el total que veía.
6. **Given** que el backend omite líneas cuyo SKU ya no está en el catálogo, **When** se carga el carrito, **Then** esas líneas no aparecen ni cuentan en el contador.

---

### User Story 2 - Una sola fuente de verdad y una decisión registrada (Priority: P1)

El equipo deja decidido y documentado dónde vive el estado del carrito y cómo lo comparten los MFEs, de forma que no haya dos fuentes de verdad.

**Why this priority**: la constitución (principio IV) pide esta decisión en F3 y condiciona el diseño de la historia 1; sin ella no se amplía el uso de `CartService`.

**Independent Test**: existe una ADR (estado «aceptada (2026-12-22, por el autor)») con alternativas y tradeoffs, y `nx lint` y la revisión de arquitectura confirman que el código la cumple.

**Acceptance Scenarios**:

1. **Given** las alternativas `CartService` compartido en `shared-catalog` y `CartStore` en `mfe-checkout` con eventos tipados, **When** se redacta la ADR, **Then** recoge ambas con ventajas, costes, la recomendación y la decisión.
2. **Given** la decisión recomendada en la ADR, **When** se revisa el código, **Then** hay un único dueño del estado del carrito y el navegador ya no guarda el carrito como fuente de verdad.
3. **Given** que la decisión cambia lo dicho en la constitución (principio IV), **When** el autor acepta la ADR, **Then** se registra en `docs/cumplimiento-guia.md` y se propone la enmienda de la constitución con su versión.

---

### User Story 3 - ~~Errores 404/409 al añadir desde la tarjeta de explore~~ (Priority: P2) — **RETIRADA el 2026-12-20: no aplica según la guía (cita del autor, 2026-12-20; la guía no está en el repo): Sesión 1, Fase 9 (Micro-Frontends y Module Federation), hito del Tractor Store, «El AddToCart del decide dispara el evento; el MiniCart del checkout lo escucha y recarga», y Sesión 1, Fase 5 (Storybook y Chromatic), `ts-product-card` «con y sin precio»**

> Los errores 404/409/400 de `POST /cart/items` siguen cubiertos donde sí se añade: la página de producto de decide (US1, T018/T024, y Q6 en el navegador). El texto siguiente se conserva como histórico.

Desde el listado de `mfe-explore`, al pulsar añadir en una tarjeta, la persona ve un aviso claro si la variante no existe (404 `VARIANT_NOT_FOUND`) o no hay existencias (409 `OUT_OF_STOCK`).

**Why this priority**: cierra FR-009 de la 002 en lo que ya se puede entregar; depende de la historia 1 porque solo el carrito del servidor produce esos errores.

**Independent Test**: simular a nivel HTTP un 404 y un 409 en `POST /cart/items` y comprobar texto y `traceId` en el listado, con el contador sin cambios.

**Acceptance Scenarios**:

1. **Given** el listado de explore, **When** el servidor responde 409 `OUT_OF_STOCK`, **Then** se muestra el aviso con su `traceId` y el carrito no cambia.
2. **Given** el listado de explore, **When** el servidor responde 404 `VARIANT_NOT_FOUND`, **Then** se muestra el aviso correspondiente y el carrito no cambia.
3. **Given** un aviso visible, **When** la persona lo cierra o pulsa añadir en otro producto con éxito, **Then** el aviso desaparece.

---

### User Story 4 - Un solo formulario de checkout (Priority: P2)

El checkout tiene un único formulario y un único modal de tiendas, y la aplicación del MFE sigue arrancando suelta (en su propio puerto) igual que integrada en el shell.

**Why this priority**: hoy el formulario y el modal existen dos veces (`entry.component` y `checkout.component`), cada cambio se aplica dos veces y la copia del arranque suelto no llama al backend al hacer el pedido (T011/T025 y hallazgo #8 de la 002).

**Independent Test**: arrancar `mfe_checkout` suelto y dentro del shell, hacer un pedido en ambos y comprobar que el comportamiento (errores, validaciones, recibo) es idéntico.

**Acceptance Scenarios**:

1. **Given** el MFE arrancado suelto, **When** la persona completa el formulario y confirma, **Then** el pedido llega al backend y ve el recibo, igual que dentro del shell.
2. **Given** un fallo del backend al pedir, **When** ocurre en cualquiera de los dos modos de arranque, **Then** se muestra el mismo aviso con `traceId` y el carrito queda intacto.
3. **Given** el modal de tiendas, **When** se abre con el teclado, **Then** se cierra con Escape, devuelve el foco y mantiene `role="dialog"` y `aria-modal`.
4. **Given** el código fuente, **When** se busca el formulario o el modal de tiendas, **Then** existe una sola implementación.

---

### User Story 5 - El arranque de las apps tiene tests (Priority: P3)

Los fallos de arranque (URL de API inválida) quedan cubiertos por tests en las cuatro apps y sus `main.ts`, no solo en `shared-catalog`.

**Why this priority**: es deuda de la review 002 (#13), de bajo riesgo pero con fecha.

**Independent Test**: `pnpm nx run-many -t test --configuration=ci` incluye los tests de arranque y pasan; romper el `catch` de un `main.ts` hace fallar al menos un test.

**Acceptance Scenarios**:

1. **Given** un `apiBaseUrl` inválido, **When** arranca cada una de las 4 apps, **Then** se muestra el aviso de arranque y no se monta la aplicación.
2. **Given** un `apiBaseUrl` válido, **When** arranca cada app, **Then** no aparece el aviso.

---

### Edge Cases

- Cookie `ts_session` ausente o inválida: el servidor trata la petición como carrito vacío de una sesión nueva y fija la cookie; la UI muestra un carrito vacío sin error.
- Límites del servidor: 50 líneas por carrito y 99 unidades por línea (400 `VALIDATION_ERROR` sin `details`): se muestra un mensaje comprensible, no el texto técnico.
- Dos pestañas añaden el mismo SKU a la vez: el servidor serializa y deja cantidad 2; ambas pestañas convergen al recargar.
- Quitar un SKU que ya no está en el carrito: el servidor responde 200 sin cambios; la UI no muestra error.
- El servidor no responde (BD caída, 500 o red caída) al cargar: en carrito y checkout se ve un carrito vacío con aviso no bloqueante, nunca una pantalla en blanco; el contador del encabezado queda en 0 sin aviso, y en explore y decide el error se ve al añadir.
- El pedido tiene éxito pero falla el vaciado del carrito del servidor (el vaciado línea a línea no es atómico y puede quedar a medias): la persona ve el recibo y un aviso no bloqueante (el checkout navega a `thanks` con `state { clearIncomplete: true }` solo en ese caso); el carrito muestra lo que el servidor conserve y se resincroniza al recargar.
- `POST /orders` devuelve 409 `CART_EMPTY` (carrito vacío en otra pestaña): se muestra el aviso y se refresca el carrito.
- Clics repetidos en añadir: no deben duplicar peticiones en vuelo ni dejar el botón inconsistente.
- Quien tenía productos en el carrito local antes de esta versión: ese carrito se descarta y se ve el del servidor (vacío si la sesión es nueva).

## Hallazgos de prueba manual (2026-12-22)

Dos fallos encontrados probando a mano la versión implementada. Cada uno se corrigió con el test primero (rojo → verde) y en un commit propio.

### H-M1 — `mfe-decide`: pedir más unidades que el stock deja el carrito a medias y muestra «Error»

**Síntoma**: con 9 unidades pedidas y 7 disponibles, la página añadía de una en una hasta que la octava recibía 409; el carrito quedaba con 7 y salía un `ds-alert` titulado «Error», sin decir cuántas unidades entraron.

**Comportamiento esperado**:

1. El selector de cantidad no supera las unidades disponibles de la variante elegida (stock menos las que ya están en el carrito para ese SKU); el botón `+` se desactiva y se muestra «Only N available».
2. Si la cantidad supera lo disponible, no se envía ninguna petición.
3. Si aun así llega un 409 `OUT_OF_STOCK` (stock desactualizado), se muestra un aviso con tono de advertencia (no «Error»), con la referencia en pequeño; después se recarga el carrito y el stock. Si se añadió al menos una unidad, dice cuántas se añadieron y cuántas no («Added X of N units…»). Si no se añadió ninguna, dice «This item is out of stock.» o, si queda stock pero menos que lo pedido, «Only N available».
5. Si todas las unidades disponibles ya están en el carrito, en lugar de «Only 0 available» se muestra «All available units are already in your basket».
4. Los textos están en inglés, salen de la tabla de `apiErrorMessage`, nunca del texto del backend. `ds-alert` ya tiene la variante `warning` (con test y story), no hace falta tocar `ts-design-system`.

### H-M2 — `mfe-checkout`: aparece un campo «Store ID» editable tras elegir tienda

**Síntoma**: al elegir una tienda en el modal aparecía debajo un campo de texto «Store ID» con el identificador, editable a mano (y con una validación asíncrona de 400 ms para detectar ids inventados).

**Comportamiento esperado**: la vista no muestra ese campo. El valor vive solo en el `FormControl` `storeId` (obligatorio), se fija únicamente desde el modal de tiendas, y la tienda elegida se muestra con su nombre. Sin tienda (por ejemplo, al cerrar el modal sin elegir), se muestra el error «Choose a store.». Como el valor solo puede venir de la lista, la validación asíncrona deja de tener sentido y se elimina. El guion `evidencia/manual-checks.cjs` no dependía del campo (usa el modal), así que no cambia por este hallazgo.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST obtener el contenido del carrito de `GET /cart`, añadir con `POST /cart/items` (una unidad por llamada) y quitar con `DELETE /cart/items/{sku}`, siempre con `withCredentials` y con la URL base de los tokens.
- **FR-002**: El sistema MUST mostrar precio, cantidades, subtotal, impuesto y total tal como los devuelve el servidor, sin recalcularlos ni aplicar precios "desde".
- **FR-003**: El sistema MUST NOT usar el almacenamiento del navegador como fuente de verdad del carrito; el contenido sobrevive a recargar y a abrir otra pestaña por la sesión del servidor.
- **FR-004**: El sistema MUST convertir toda respuesta fallida de las operaciones de carrito en un `ApiError` y mostrarlo con `ds-alert` (mensaje y `traceId`) en cada pantalla que las dispare: al añadir en decide; al quitar y al cargar en carrito y checkout. La carga inicial del contador del encabezado falla en silencio a propósito.
- **FR-005**: Un error de cualquier operación de carrito MUST dejar el carrito mostrado sin cambios.
- **FR-006**: Tras un pedido con éxito (201), el sistema MUST quitar del carrito del servidor las líneas una a una (`DELETE /cart/items/{sku}`) y dejar vacío el mostrado, porque el backend no lo vacía en `POST /orders` y no hay endpoint de vaciado. El proceso no es atómico: un fallo en el vaciado se avisa sin ocultar el recibo, y la limitación se documenta con el enlace al issue del backend [#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20).
- **FR-007**: El pedido MUST construirse a partir del carrito del servidor, con las líneas tal como las devuelve (el backend ignora precio y nombres y usa SKU y cantidad).
- **FR-008**: El contador del encabezado MUST reflejar `totalItems` del servidor y actualizarse al añadir, quitar y hacer el pedido.
- **FR-009** *(RETIRADO el 2026-12-20)*: ~~La tarjeta de producto de `mfe-explore` MUST mostrar los errores 404/409 del alta en carrito~~. No aplica según la guía (cita del autor, 2026-12-20; la guía no está en el repo): Sesión 1, Fase 9 (Micro-Frontends y Module Federation), hito del Tractor Store, «El AddToCart del decide dispara el evento; el MiniCart del checkout lo escucha y recarga», y Sesión 1, Fase 5 (Storybook y Chromatic), `ts-product-card` «con y sin precio»: añadir al carrito vive en decide; el listado de explore no añade. Cierra también FR-009 de la 002 como «no aplica».
- **FR-010**: El estado del carrito MUST tener un único dueño, decidido en una ADR con alternativas (`CartService` compartido en `shared-catalog` frente a `CartStore` en `mfe-checkout` con eventos tipados), tradeoffs, recomendación y decisión. La ADR recomienda `CartService` en `shared-catalog` como único dueño y recoge `CartStore` con eventos tipados como alternativa descartada con sus tradeoffs; queda con estado «aceptada (2026-12-22, por el autor)» (principio IV).
- **FR-011**: La decisión de FR-010 MUST registrarse en `docs/cumplimiento-guia.md` y, si cambia la constitución, proponer su enmienda versionada.
- **FR-012**: El formulario de checkout y el modal de tiendas MUST existir una sola vez; `page/checkout` y `remote-entry/entry.component` comparten esa implementación (o una sustituye a la otra).
- **FR-013**: El arranque suelto de `mfe_checkout` MUST seguir funcionando (`bootstrap.ts`, `index.html`, rutas) y hacer el pedido contra el backend como en el shell, con los mismos errores y validaciones.
- **FR-014**: El modal de tiendas MUST conservar `role="dialog"`, `aria-modal` y cierre con Escape.
- **FR-015**: Las 4 apps y sus `main.ts` MUST tener tests que cubran el aviso de arranque con URL inválida y su ausencia con URL válida.
- **FR-016**: Las fronteras de Nx MUST seguir verificándose con `nx lint` sin relajar `depConstraints`; los MFEs no dependen entre sí.
- **FR-017**: Todo lo diferido MUST quedar con fila fechada en `TESTING.md` o `docs/cumplimiento-guia.md`, y se retiran las filas cerradas por esta spec (issue #1, errores de FR-009, checkout duplicado, #13, `console.log` del encabezado). La fila del deshabilitado «Out of stock» en la tarjeta de explore **se retira**: FR-009 de la 002 queda cerrado como «no aplica según la guía» (2026-12-20).
- **FR-018**: Cada comportamiento nuevo o modificado MUST llevar su test escrito antes del código (principio III), con `HttpTestingController` por endpoint (método, URL, `withCredentials`), y la cobertura de los proyectos tocados MUST NOT bajar.
- **FR-021** (H-M2): El checkout MUST NOT mostrar un campo editable para el identificador de la tienda; el valor MUST vivir solo en el `FormControl` `storeId` (obligatorio), fijarse únicamente desde el modal de tiendas, mostrarse con el nombre de la tienda y, si falta, mostrar «Choose a store».
- **FR-019** (H-M1): En la página de producto de decide, la cantidad MUST NOT superar el stock de la variante menos las unidades que ya están en el carrito para ese SKU; el botón `+` MUST desactivarse mostrando «Only N available», y una cantidad mayor que lo disponible MUST NOT enviar ninguna petición. Si ya están en el carrito todas las unidades disponibles, MUST mostrar «All available units are already in your basket» en lugar de «Only 0 available».
- **FR-020** (H-M1): Ante un 409 `OUT_OF_STOCK` al añadir varias unidades, el sistema MUST mostrar un `ds-alert` con severidad `warning` (no «Error») que, si se añadió al menos una unidad, diga cuántas se añadieron y cuántas no; si no se añadió ninguna, que diga «This item is out of stock.» o «Only N available» (si queda stock pero menos que lo pedido). Lleva la referencia (`traceId`) en pequeño, y MUST recargar el carrito y el stock. El texto sale de `apiErrorMessage`, nunca del backend.

### Key Entities *(include if feature involves data)*

- **Cart**: carrito de la sesión: líneas, `totalItems`, `subTotal`, `tax`, `total`; lo calcula el servidor.
- **CartItem**: línea con SKU (`variantId`), nombre, precio real de la variante, cantidad e imagen.
- **MiniCart**: solo `totalItems`; para el contador.
- **ApiError**: error tipado `{ status, code, message, details?, traceId }` de la 002.
- **OrderPayload / OrderReceipt**: datos del pedido y recibo (ver contrato).
- **Sesión (`ts_session`)**: cookie HttpOnly del backend; el front no la lee.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En los 23 productos, el precio por línea y el total del carrito coinciden con los del recibo del pedido (0 diferencias; hoy fallan 7 productos).
- **SC-002**: Un carrito con líneas es idéntico tras recargar y en una segunda pestaña de la misma sesión (100 % de los casos de prueba).
- **SC-003**: Todo fallo simulado (404, 409, 400, 500, red) en añadir (decide), quitar, pedir y cargar (carrito y checkout) muestra un aviso con `traceId` cuando el servidor lo envía, y el carrito no cambia (100 % de los casos de prueba). La carga del contador del encabezado falla en silencio por diseño.
- **SC-004**: Existe una sola implementación del formulario de checkout y del modal de tiendas, y el pedido funciona igual arrancando el MFE suelto y dentro del shell.
- **SC-005**: Una ADR documenta la decisión del estado del carrito con al menos dos alternativas y sus tradeoffs.
- **SC-006**: Los cuatro `main.ts` tienen test de arranque; `lint`, `test` y `build` en verde en todos los proyectos y cobertura agregada sin bajar del 79,8 % de líneas.

## Assumptions

- **Backend**: ya entrega los 4 endpoints de carrito (spec 005 del backend, contrato del 2026-12-04); no hay cambios de backend en esta spec. No existe endpoint para cambiar cantidad ni restar: solo sumar una unidad y quitar la línea completa, y la interfaz actual ya ofrece solo esas dos acciones.
- **Carrito local previo**: el carrito guardado en el navegador por versiones anteriores se descarta (la demo no tiene login ni datos a conservar); el servidor es la única fuente.
- **FR-009 de la 002**: cerrado como «no aplica» (según la guía (cita del autor, 2026-12-20; la guía no está en el repo): Sesión 1, Fase 9 (Micro-Frontends y Module Federation), hito del Tractor Store, «El AddToCart del decide dispara el evento; el MiniCart del checkout lo escucha y recarga», y Sesión 1, Fase 5 (Storybook y Chromatic), `ts-product-card` «con y sin precio»); no hay deuda fechada por este punto.
- **Vaciado tras pedido**: se hace quitando las líneas del carrito del servidor una a una tras el 201, porque no hay endpoint de vaciado y no es atómico. Issue creado: [backend#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20) («`POST /orders` debe vaciar el carrito en la misma transacción»); esta spec no modifica el backend.
- **ADR**: la ADR recomienda `CartService` en `shared-catalog`, queda «aceptada (2026-12-22, por el autor)» y, como ajusta lo dicho en el principio IV de la constitución, se propone su enmienda versionada si se acepta.
- **Mensajes**: en inglés, como la interfaz actual.
- **Fuera de alcance**: MSW y Playwright (F4), migración de Angular y Nx, despliegue (C6), cambios de contrato en el backend, edición de cantidades.
- **Dependencias**: spec 002 y el contrato del backend; el backend ya expone `X-Trace-Id` en CORS desde el 20-nov, así que no hay dependencia pendiente por ese motivo: el `traceId` se toma del cuerpo y la cabecera es el respaldo.
