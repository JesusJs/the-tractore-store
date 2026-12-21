# 0005 — Estado del carrito: `CartService` compartido en `shared-catalog` como único dueño, con el servidor como fuente de verdad

- Estado: **Propuesta, pendiente del visto bueno del mentor en el PR**
- Fecha: 2026-12-20

## Contexto
- Principio IV de la constitución (v1.0.0): el estado del carrito se comparte entre MFEs con el singleton `CartService` de `shared-catalog`, declarado como **«desviación temporal»** de la guía (F8/F9), que pide un `CartStore` en `mfe-checkout` y comunicación por CustomEvents tipados. La decisión estaba fijada para F3 (2026-12-30). Issue de origen: [JesusJs/the-tractore-store#1](https://github.com/JesusJs/the-tractore-store/issues/1).
- Hoy el carrito vive en `localStorage` y `CartService` recalcula precios con el catálogo (precio «desde»), de modo que 7 de 23 productos muestran un precio distinto del que cobra el backend. El backend ya guarda el carrito por sesión (`GET /cart`, `POST /cart/items`, `DELETE /cart/items/{sku}`) y calcula `price`, `subTotal`, `tax` y `total`.
- `POST /orders` **no** lee ni vacía el carrito del servidor y no hay endpoint de vaciado (backend, `docs/api-contract.md`).
- Los eventos tipados de `shared-catalog/src/events/catalog.events.ts` existen sin uso.
- La Sesión 1, Fase 9 de la guía (Micro-Frontends y Module Federation, hito del Tractor Store; cita del autor, 2026-12-20) pide **Custom Events tipados en `shared-catalog` (`'checkout:cart-updated'`) como mecanismo cross-MFE**: «El AddToCart del decide dispara el evento; el MiniCart del checkout lo escucha y recarga». `CartService` compartido (opción A) **es la desviación ya registrada** respecto a ese mecanismo; esta ADR la mantiene condicionada al visto bueno del mentor.
- Fronteras Nx: `mfe_explore`, `mfe_decide` y el shell solo pueden depender de `shared-catalog` y `ts-design-system`; ningún MFE puede importar a otro.
- Los datos de esta ADR vienen de `specs/003-carrito-servidor-checkout/research.md §5`.

## Decisión
**Recomendación y decisión de implementación: opción A.** `CartService` en `shared-catalog` es el **único dueño** del estado del carrito. Deja de escribir en `localStorage` y pasa a ser una caché reactiva (signals) de las respuestas del servidor: la respuesta de cada operación reemplaza el estado tal cual, sin recalcular nada en el cliente. Solo se añaden metadatos de caché (`loaded`, petición en vuelo, número de secuencia), sin datos de dominio nuevos.

**Decisión del autor (A1):** implementar A en la feature 003 **antes** del visto bueno del mentor, que decide en el PR. Si el mentor elige B, pasar a ella es una reubicación y no una reescritura, porque la API pública de `CartService` (`cart`, `cartCount`, `loadCart`, `addToCart`, `removeFromCart`, `placeOrder`, `getOrder`) se mantiene estable (ver «Mitigación»).

## Alternativas consideradas

| Criterio | A. `CartService` en `shared-catalog` (recomendada) | B. `CartStore` en `mfe-checkout` + CustomEvents tipados |
|---|---|---|
| Alineación con la guía (F8/F9) | ❌ se aparta; requiere visto bueno del mentor | ✅ literal |
| Fronteras Nx | ✅ explore, decide y shell ya importan `shared-catalog` | ⚠️ explore y decide **no pueden** importar `mfe-checkout`: hablarían solo por eventos; el shell (contador) también |
| Fuente única de verdad | ✅ un signal, una instancia (singleton de Module Federation) | ✅ pero la copia en cada MFE que escuche eventos es de facto otra caché |
| Arranque suelto de cada MFE | ✅ funciona sin el checkout | ❌ `mfe_explore` suelto no tendría dueño del carrito: los `POST` no actualizarían nada |
| Errores 404/409 en explore y decide | ✅ la propia llamada devuelve el `ApiError` | ⚠️ el error debe viajar por un evento de vuelta, o la llamada HTTP vive en el checkout |
| Coste | bajo (ya existe) | alto: tipos de evento, dispatch/listen, ciclo de vida, tests de contrato |
| Riesgo | el singleton depende del `shared` de Module Federation (ya requerido hoy) | desincronización si un remote no carga |

- **B** no se elige porque rompe el arranque suelto de los MFEs, obliga a que el error de una llamada HTTP viaje por eventos y su coste no se justifica para el alcance de la demo (principio VII). Sigue siendo la opción que la guía describe literalmente.

## Consecuencias
- Positivas: una sola fuente de verdad (el servidor) y un solo dueño en el cliente; precios e importes iguales a los del recibo; sin datos del usuario persistidos en el navegador (principio VI); se elimina código (`hydrateCart`, `localStorage`, la dependencia de `CatalogService`).
- Negativas / deuda aceptada y limitaciones:
  - **Vaciado no atómico tras `POST /orders`**: el backend no vacía el carrito, así que el cliente quita las líneas una a una con `DELETE /cart/items/{sku}` (N+1 peticiones; si falla una, quedan líneas y se avisa en `thanks` sin ocultar el recibo). Definitivo cuando el backend lo haga en la misma transacción: [JesusJs/the-tractor-store-backend-java#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20) (fecha objetivo del backend: 2026-12-30). Fila de deuda con fecha en `TESTING.md`.
  - **Sin sincronización entre pestañas** hasta recargar: no hay sondeo ni evento `storage`.
  - **`GET /cart/mini` no se consume, por diseño**: tras cualquier mutación el contador sale de la respuesta `Cart`, y `mini` solo ahorraría bytes en la carga inicial a costa de un segundo camino para el mismo dato.
  - **El aviso de vaciado incompleto pierde el `traceId` del `DELETE` fallido**: se acepta; el recibo y el pedido son lo importante.
  - Mientras la ADR siga en «Propuesta», la constitución 1.0.0 (principio IV) sigue diciendo «desviación temporal»: la feature está en tensión con su texto y esa tensión está documentada y condicionada al visto bueno del mentor.
- **Enmienda de la constitución (propuesta, no aplicada)**: **MINOR** sobre la versión vigente en `main` (el número exacto se fija al rebasar la rama; esta feature **no** edita `constitution.md`). Contenido: reescribir la «Desviación temporal» del principio IV como regla confirmada («`CartService` es el único dueño del estado del carrito; el servidor es la fuente de verdad; `localStorage` ya no es fuente») y actualizar el «Estado actual» de los principios I y IV. Se aplica solo con aprobación del autor y del mentor.
- **Mitigación si el mentor elige B**: la API pública de `CartService` es estable, así que mover el dueño a `mfe-checkout` es una reubicación: se extrae un `CartStore` con la misma superficie, se añaden los CustomEvents tipados para explore, decide y el shell, y esta ADR pasa a «Reemplazada».
- Cómo se verifica: `nx lint` (ningún MFE importa a otro ni duplica el carrito); tests por endpoint con `HttpTestingController` en `cart.service.spec.ts`; revisión de arquitectura (`architecture-reviewer`) para confirmar que ningún MFE guarda ni cachea el carrito fuera de `CartService`; `grep -rn "localStorage" apps packages --include=*.ts | grep -v spec` con una sola coincidencia (el borrado de la clave antigua `tractor_cart`).
