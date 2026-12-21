# Feature Specification: Errores visibles, URL de API por entorno y deuda de lint (F2)

**Feature Branch**: `002-errores-url-lint`

**Created**: 2026-12-18

**Status**: Implemented

**Deferred**: T011/T025 to F3 (2026-12-30). **FR-009 closed as «no aplica según la guía» on 2026-12-20 (spec 003)**: adding to the basket lives in decide (según la guía (cita del autor, 2026-12-20; la guía no está en el repo): Sesión 1, Fase 9 (Micro-Frontends y Module Federation), hito del Tractor Store, «El AddToCart del decide dispara el evento; el MiniCart del checkout lo escucha y recarga», y Sesión 1, Fase 5 (Storybook y Chromatic), `ts-product-card` «con y sin precio»).

**Input**: User description: "F2 del front (ciclo completo): P1 errores visibles (ApiError tipado, aviso reutilizable, mensajes 404 VARIANT_NOT_FOUND y 409 OUT_OF_STOCK, botón deshabilitado 'Out of stock'), P2 URL de la API por entorno, P3 vaciar eslint.debt.mjs. Fuera de alcance: audit bloqueante, subida de Angular, carrito del servidor (F3), MSW/E2E (F4)."

**Contrato de referencia (Principio I)**: [`docs/api-contract.md` en `main` del backend](https://github.com/JesusJs/the-tractor-store-backend-java/blob/main/docs/api-contract.md). El error único del backend es `{ code, message, details?, traceId }` y la respuesta lleva la cabecera `X-Trace-Id`. Ningún campo se inventa: lo que no esté en el contrato se marca `[NEEDS CLARIFICATION]`.

## Clarifications

### Session 2026-12-18

- Q: ¿Qué hace el botón "Add to basket" en `mfe-decide` mientras el inventario carga o si falla? → A: Se deshabilita en ambos casos; en el fallo se muestra "Availability unavailable".
- Q: ¿Qué se hace con el 404/409 al añadir al carrito, si el carrito sigue en `localStorage` y `addToCart` no llama al backend? → A: Opción A. El manejo de `ApiError` en el flujo de añadir queda completo y probado con un `CartService` simulado que devuelve `ApiError`; los 404/409 reales se verifican en `POST /orders`. El 404/409 real de `POST /cart/items` llega con F3 (2026-12-30), anotado en `docs/cumplimiento-guia.md`.
- Q: ¿FR-009 (botón deshabilitado en la tarjeta de `mfe-explore`)? → A: Aplazado a F3 (2026-12-30), con fila en `TESTING.md`: la tarjeta no tiene botón y el listado no trae stock (haría falta una petición de inventario por producto).
- Q: ¿Qué `traceId` se muestra? → A: El del cuerpo; la cabecera `X-Trace-Id` solo como respaldo, porque el contrato no dice que esté expuesta por CORS. Issue en el backend: https://github.com/JesusJs/the-tractor-store-backend-java/issues/19.
- Q: ¿Mecanismo de la URL por entorno? → A: build-time, según la guía (Sesión 3, C6): `environment.ts` / `environment.prod.ts` con `fileReplacements`, y un `InjectionToken` de URL base en `shared-catalog` del que derivan los 4 tokens. Sin `config.json` ni `provideAppInitializer` (más complejo; la guía considera suficiente build-time). Cambiar la URL exige recompilar. ADR 0004 aceptada (2026-12-18). Las URLs de los remotes en producción quedan para C6 (2026-12-30, por confirmar), porque salen de `webpack.prod.config.ts`, no del `environment`. El valor de `apiBaseUrl` de producción aún se desconoce `[NEEDS CLARIFICATION]`.
- Q: ¿Código muerto duplicado? → A: Se eliminó `mfe-decide/src/pages/produc-detail` (sin ruta ni importadores; commit aparte). El `entry.component` de checkout **no** se borra: es la raíz del arranque suelto (`bootstrap.ts`, `index.html`).
- Q: ¿Dónde está la constitución 1.1.0? → A: En el PR #3 (rama `origin/001-sonarcloud`), aún sin fusionar; esta spec y el Constitution Check del plan se basan en ella. Cuando se fusione el #3, la rama `002-errores-url-lint` se rebasará sobre `main`. Cambios relevantes de la 1.1.0: la gobernanza exige una ADR para desviarse de la guía (ADR 0003); el principio II remite a la ADR 0001 (`ts-design-system` puede depender de `shared-catalog`); el principio VIII anota que el Quality Gate de Sonar bloquea desde el job `main`.
- Q: ¿Idioma de los mensajes de error? → A: Inglés, igual que la interfaz actual.
- Q: ¿`CartService.loadCart` traga el error del `GET /cart`? → A: Hoy sí (`catchError(() => of(null))`). Pasa a propagar el `ApiError` sin bloquear: deja el carrito local en `cart()` y luego emite el error; la página muestra un `ds-alert` no bloqueante y el carrito local sigue visible (2026-12-18, hallazgo C1 de `/speckit-analyze`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver y entender los errores del backend (Priority: P1)

Una persona compradora añade un producto al carrito o confirma un pedido y el backend responde con un error (producto o SKU inexistente, o sin existencias). Hoy el error se pierde en silencio y la pantalla no cambia. Con esta historia ve un aviso claro, en su idioma, que explica qué pasó y puede dar al soporte un identificador de traza. Además, un producto sin existencias se muestra como tal y no se puede añadir.

**Why this priority**: es la deuda de contrato más visible (Principio I: la UI MUST mostrar 404 y 409) y afecta directamente a la compra; sin ella el usuario no sabe por qué falla su acción.

**Independent Test**: con el backend simulado (sin llamar al real) devolviendo 404 `VARIANT_NOT_FOUND` y 409 `OUT_OF_STOCK`, añadir al carrito y confirmar el pedido muestra el aviso correspondiente; con inventario en cero el botón aparece deshabilitado con "Out of stock".

**Acceptance Scenarios**:

1. **Given** un producto o SKU que el backend no conoce (404 `VARIANT_NOT_FOUND`), **When** la persona intenta añadirlo al carrito, **Then** ve un aviso de que el producto o la variante ya no existe y el carrito no cambia. *(Hoy verificable con `CartService` simulado; el 404 real de `POST /cart/items` llega con F3.)*
2. **Given** un SKU sin existencias suficientes (409 `OUT_OF_STOCK`), **When** la persona intenta añadirlo al carrito, **Then** ve un aviso de que no hay existencias y el carrito no cambia. *(Ídem: simulado ahora, real con F3.)*
3. **Given** un carrito con un SKU que dejó de existir o se agotó, **When** la persona confirma el pedido, **Then** ve el aviso del error correspondiente (404 o 409), el pedido no se confirma y conserva el carrito.
4. **Given** cualquier error del backend con `traceId`, **When** se muestra el aviso, **Then** el identificador de traza queda disponible para que la persona lo comunique a soporte.
5. **Given** un fallo al cargar carrito, tiendas o checkout (red caída, 5xx), **When** ocurre, **Then** la persona ve un aviso genérico en lugar de una pantalla vacía o sin cambios. El aviso no bloquea: si hay carrito local, sigue visible.
6. **Given** un producto cuyo inventario es cero (página de detalle de `mfe-decide`; la tarjeta de `mfe-explore` queda aplazada a F3), **When** se muestra, **Then** el botón "Add to basket" está deshabilitado y dice "Out of stock".
7. **Given** el inventario de un producto aún cargando, **When** se muestra la página de detalle, **Then** el botón "Add to basket" está deshabilitado hasta conocer la disponibilidad.
8. **Given** que la carga del inventario falla, **When** se muestra la página de detalle, **Then** el botón sigue deshabilitado y se muestra el texto "Availability unavailable".

---

### User Story 2 - Apuntar a distintos backends sin recompilar a mano (Priority: P2)

Quien despliega o desarrolla necesita que la aplicación use la URL del backend propia de cada entorno (local, pruebas, producción) en lugar de una dirección fija en el código. Las cuatro aplicaciones (shell y los tres MFEs) comparten el mismo origen de configuración.

**Why this priority**: bloquea despliegues reales (Principio I) pero no cambia lo que ve la persona usuaria; depende de poco más que de una decisión técnica en el plan.

**Independent Test**: cambiar la URL del `environment` de un entorno y recompilar hace que todas las peticiones de las cuatro aplicaciones vayan a esa URL, sin editar código fuente de componentes ni servicios; en local sigue funcionando sin configuración extra.

**Acceptance Scenarios**:

1. **Given** una URL de backend distinta para un entorno, **When** se construye o arranca la aplicación para ese entorno, **Then** shell y los tres MFEs envían sus peticiones a esa URL.
2. **Given** el entorno de desarrollo local, **When** se arranca sin configuración adicional, **Then** se usa un valor por defecto documentado equivalente al actual.
3. **Given** que la URL del entorno está vacía o es inválida, **When** arranca la aplicación, **Then** falla de forma clara y visible en lugar de enviar peticiones a un destino incorrecto.
4. **Given** el repositorio, **When** se busca una URL de backend fija en el código de la librería compartida, **Then** no existe.

---

### User Story 3 - Lint sin deuda (Priority: P3)

El equipo quiere que la verificación de estilo y accesibilidad valga lo mismo para todo el código: que las seis reglas hoy degradadas a aviso vuelvan a ser errores y el archivo de deuda quede vacío, sin cambiar el comportamiento visible ni romper la comunicación entre MFEs.

**Why this priority**: es higiene que reduce riesgo futuro, pero no entrega valor al usuario final; cuanto más tarde, más código nuevo la acumula.

**Independent Test**: `pnpm nx run-many -t lint` termina sin errores ni avisos de las seis reglas con `eslint.debt.mjs` sin reglas; los tests y el build de los cuatro proyectos siguen pasando.

**Acceptance Scenarios**:

1. **Given** el lint actual con 25 avisos de las seis reglas (selectores de componente, outputs con nombre de evento nativo, `label` sin control asociado, `click` sin teclado, elementos interactivos sin foco, función vacía), **When** se aplican las correcciones, **Then** el lint no emite ninguno de esos avisos.
2. **Given** las plantillas con acciones por clic, **When** la persona usa solo teclado, **Then** puede activar esas acciones y los campos de formulario se anuncian con su etiqueta.
3. **Given** componentes cuyo selector u output cambia de nombre, **When** los consumen otros MFEs o el shell, **Then** el contrato entre MFEs sigue funcionando (consumidores actualizados en el mismo cambio) y el aislamiento entre MFEs no se relaja.
4. **Given** `eslint.debt.mjs`, **When** termina la historia, **Then** no contiene reglas (solo se quitan, nunca se añaden) y la deuda queda actualizada en `TESTING.md` y `docs/cumplimiento-guia.md`.

---

### Edge Cases

- Respuesta de error sin cuerpo o con cuerpo que no cumple `{ code, message, details?, traceId }` (p. ej. fallo de red, 502 de un proxy): se muestra un aviso genérico y se usa `X-Trace-Id` si está presente.
- Código `code` desconocido para el front (distinto de `VARIANT_NOT_FOUND` y `OUT_OF_STOCK`): se muestra el `message` del backend o uno genérico, sin romper.
- Varios errores seguidos: el aviso se actualiza o se acumula sin tapar la pantalla y puede cerrarse.
- Error 409 al confirmar con varios SKUs: el aviso indica el problema sin inventar campos de `details` que el contrato no documente (solo se usa `message`, `code` y `traceId`).
- Inventario que cambia entre mostrar el botón y pulsar: el 409 del backend manda y se muestra.
- Aviso accesible: debe anunciarse a lectores de pantalla y no depender solo del color.
- Cambio de nombre de selector/output: un consumidor sin actualizar rompería en ejecución, no en compilación, por lo que debe cubrirlo un test.

## Requirements *(mandatory)*

### Functional Requirements

**P1 — Errores visibles**

- **FR-001**: El sistema MUST conservar, ante una respuesta de error del backend, el `status` HTTP y el cuerpo, expuestos como un error tipado con los campos del contrato (`code`, `message`, `details` opcional, `traceId`) y el valor de la cabecera `X-Trace-Id`.
- **FR-002**: El sistema MUST tolerar respuestas de error que no cumplan el contrato (sin cuerpo, no JSON, fallo de red) produciendo un error tipado con valores por defecto, sin lanzar excepciones adicionales.
- **FR-003**: El sistema MUST ofrecer un aviso o banner reutilizable en la librería de diseño (`ts-design-system`), accesible (rol de alerta o estado, cerrable por teclado) y sin dependencias de dominio.
- **FR-004**: El sistema MUST mostrar un mensaje específico ante 404 `VARIANT_NOT_FOUND` (producto o SKU inexistente) y ante 409 `OUT_OF_STOCK` al añadir al carrito y al confirmar el pedido.
- **FR-005**: El sistema MUST mostrar un mensaje genérico para cualquier otro error al cargar o modificar carrito, tiendas y checkout; ninguno de esos flujos puede ignorar un error en silencio.
- **FR-006**: El sistema MUST mantener el estado del carrito sin cambios cuando la operación de añadir o confirmar falla.
- **FR-007**: El sistema MUST mostrar el `traceId` en el aviso cuando exista, de forma que pueda copiarse o leerse.
- **FR-008**: El sistema MUST deshabilitar "Add to basket" y mostrar "Out of stock" en la página de producto de `mfe-decide` cuando el inventario indique que no hay existencias, y mantenerlo deshabilitado mientras el inventario carga o si su carga falla, mostrando en el fallo el texto "Availability unavailable" (escenarios 7 y 8).
- **FR-009** *(CERRADO el 2026-12-20 por la spec 003: no aplica según la guía (cita del autor, 2026-12-20; la guía no está en el repo): Sesión 1, Fase 9 (Micro-Frontends y Module Federation), hito del Tractor Store, «El AddToCart del decide dispara el evento; el MiniCart del checkout lo escucha y recarga», y Sesión 1, Fase 5 (Storybook y Chromatic), `ts-product-card` «con y sin precio»; ya no hay fila en `TESTING.md`)*: El sistema MUST deshabilitar "Add to basket" y mostrar "Out of stock" en la tarjeta de producto (`ds-product-card`) de `mfe-explore` cuando el producto esté agotado.
- **FR-010**: Los textos de usuario MUST estar en el mismo idioma que el resto de la interfaz actual (hoy en inglés, p. ej. "Add to basket"; ver Assumptions).

**P2 — URL por entorno**

- **FR-011**: La URL base del backend MUST tomarse de configuración por entorno y no estar fija en el código de la librería compartida.
- **FR-012**: Las cuatro aplicaciones MUST usar el mismo token de URL base de la librería compartida (cada una aporta su valor desde su `environment`; los valores coinciden y un test lo comprueba), y toda petición MUST seguir yendo a `/api/v1/...` con credenciales (Principio I).
- **FR-013**: El entorno local MUST seguir arrancando con un valor por defecto documentado, sin pasos manuales adicionales.
- **FR-014**: La configuración MUST NOT contener secretos; es solo la URL pública del backend.
- **FR-015**: La URL se fija en compilación: `environment.ts` / `environment.prod.ts` por app con `fileReplacements` (ADR 0004, aceptada). Cambiar la URL de un entorno requiere recompilar; la guía lo acepta. Las URLs de los remotes en producción quedan para C6.

**P3 — Deuda de lint**

- **FR-016**: Las seis reglas de `eslint.debt.mjs` (`component-selector`, `no-output-native`, `no-empty-function`, `label-has-associated-control`, `click-events-have-key-events`, `interactive-supports-focus`) MUST cumplirse en todo el código y el archivo MUST quedar sin reglas; el lint pasa sin avisos de ellas.
- **FR-017**: Las correcciones MUST NOT cambiar el comportamiento visible ni romper el contrato entre MFEs; todo consumidor de un selector u output renombrado MUST actualizarse en el mismo cambio.
- **FR-018**: Las plantillas corregidas MUST ser operables por teclado y con etiquetas asociadas a sus controles.
- **FR-019**: No MUST añadirse ninguna regla nueva a `eslint.debt.mjs` ni relajarse los `depConstraints`.

**Transversales**

- **FR-020**: Todo código nuevo o modificado MUST llevar primero un test que falle (Principio III); los tests HTTP usan `HttpTestingController` y no llaman al backend real; los bugs corregidos llevan test de regresión.
- **FR-021**: La cobertura de los proyectos tocados MUST NOT bajar.
- **FR-022**: Lo diferido MUST registrarse con fecha en `TESTING.md` o `docs/cumplimiento-guia.md`.

### Key Entities

- **Error de API**: representa un fallo devuelto por el backend. Atributos: estado HTTP, `code`, `message`, `details` (opcional), `traceId` y la cabecera de traza. Lo producen las llamadas HTTP y lo consumen el aviso y los flujos de carrito, tiendas y checkout.
- **Aviso de error**: elemento visual reutilizable con un mensaje, severidad, identificador de traza opcional y opción de cierre.
- **Configuración de entorno**: URL base del backend por entorno, compartida por las cuatro aplicaciones.
- **Disponibilidad de producto**: indicador de existencias de un producto o SKU que decide si se puede añadir al carrito.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En el 100 % de los casos de prueba con 404 `VARIANT_NOT_FOUND` y 409 `OUT_OF_STOCK` (añadir al carrito y confirmar pedido) la persona ve un mensaje específico y el carrito permanece intacto.
- **SC-002**: Cero flujos de carrito, tiendas y checkout ignoran un error: cada fallo simulado produce un aviso visible.
- **SC-003**: Un producto sin existencias nunca permite añadirse desde la página de detalle (botón deshabilitado en el 100 % de los casos de prueba). La tarjeta de producto queda aplazada con FR-009.
- **SC-004**: Cambiar la URL del backend de un entorno redirige las peticiones de las cuatro aplicaciones sin modificar archivos de código de componentes o servicios; 0 URLs de backend fijas en la librería compartida.
- **SC-005**: `pnpm nx run-many -t lint` termina con 0 errores y 0 avisos de las seis reglas (hoy 25), con `eslint.debt.mjs` sin reglas.
- **SC-006**: `lint`, `test` (configuración `ci`) y `build` de producción pasan en los cuatro proyectos y la cobertura de los proyectos tocados no baja respecto a `TESTING.md`.
- **SC-007**: Las acciones por clic corregidas pueden completarse solo con teclado.

## Assumptions

- Los avisos de error se redactan en inglés, igual que el resto de la interfaz actual; localizar la UI queda fuera de alcance.
- El backend ya emite 404 `VARIANT_NOT_FOUND` y 409 `OUT_OF_STOCK` según el contrato de `main`; lo que no esté ahí se verifica o se marca `[NEEDS CLARIFICATION]`.
- Fuera de alcance (PRs aparte): `pnpm audit` bloqueante y subida de Angular (Dependabot #4), carrito del servidor (F3), MSW y E2E (F4).
- El carrito sigue en `localStorage` en esta fase; "carrito sin cambios" se refiere a ese estado.
- La constitución aplicable es la 1.1.0 (PR #3, sin fusionar); el archivo de esta rama sigue en 1.0.0 hasta el rebase. Para planificar se lee con `git show origin/001-sonarcloud:.specify/memory/constitution.md`. Los principios que esta feature toca (I, III, V, VII) no cambian de contenido entre 1.0.0 y 1.1.0 salvo la gobernanza (ADR para desviarse de la guía).
- Si el plan elige una opción que se desvía de la guía o de la constitución, requiere ADR (`/adr`) antes de tocar código.
- El inventario se obtiene por el mecanismo ya usado en `mfe-decide`; no se añaden endpoints nuevos.
- Las correcciones de lint no incluyen los otros avisos de lint no cubiertos por `eslint.debt.mjs` (p. ej. variables sin usar, `any`), salvo que aparezcan en los archivos tocados.
