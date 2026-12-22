# Contrato interno: `CartService` (`@the-tractor-store/shared-catalog`)

Fuente de verdad externa: [`docs/api-contract.md` del backend](https://github.com/JesusJs/the-tractor-store-backend-java/blob/main/docs/api-contract.md), *Cart* y *Order*. Este documento fija lo que el front promete a los MFEs y el mapeo HTTP; **no copia** el contrato del backend.

## API pública

| Miembro | Tipo | Comportamiento |
|---|---|---|
| `cart` | `Signal<Cart>` (solo lectura) | Último `Cart` aceptado del servidor; vacío si nunca cargó. |
| `cartCount` | `Signal<number>` | `cart().totalItems`. |
| `loaded` | `Signal<boolean>` | `true` tras un `GET /cart` exitoso. |
| `loadCart()` | `Observable<Cart>` | `GET CART_API_URL`; éxito → fija `cart` y `loaded`; error → `ApiError`, `cart` sin cambios. Si ya hay un `GET /cart` en vuelo **lo comparte** (una sola petición). Espera su turno en la cola (regla 6). |
| `ensureLoaded()` | `Observable<Cart>` | Si `loaded()` emite `cart()` sin petición, cuando terminan las operaciones en cola; si no, devuelve `loadCart()` (por tanto comparte la misma y única petición en vuelo). |
| `addToCart(sku)` | `Observable<Cart>` | `POST CART_API_URL/items` `{ sku }`; éxito → reemplaza `cart`; error → `ApiError`, `cart` sin cambios. Mismo SKU en vuelo ⇒ comparte la petición. |
| `removeFromCart(sku)` | `Observable<Cart>` | `DELETE CART_API_URL/items/{encodeURIComponent(sku)}`; misma semántica de errores. |
| `placeOrder(payload)` | `Observable<OrderReceipt>` | `POST ORDER_API_URL` con las líneas del carrito del servidor; tras 201 quita las líneas una a una; emite el recibo al terminar; ver abajo. |
| `getOrder(id)` | `Observable<OrderReceipt>` | `GET ORDER_API_URL/{id}` (sin cambios). |

Eliminados: `clearCart()`, `hydrateCart`, `getLocalCart`, `saveLocalCart`, dependencia de `CatalogService`.

## Mapeo HTTP (cada fila = un test con `HttpTestingController`)

| Operación | Método | URL (token) | Cuerpo | `withCredentials` | Éxito | Errores esperados |
|---|---|---|---|---|---|---|
| `loadCart` | GET | `CART_API_URL` | — | `true` | 200 `Cart` | 500, red (`status 0`) |
| `addToCart` | POST | `CART_API_URL/items` | `{ sku }` | `true` | 200 `Cart` | 400 `VALIDATION_ERROR` (límites), 404 `VARIANT_NOT_FOUND`, 409 `OUT_OF_STOCK`, 500, red |
| `removeFromCart` | DELETE | `CART_API_URL/items/{sku}` | — | `true` | 200 `Cart` | 400, 500, red |
| `placeOrder` | POST | `ORDER_API_URL` | `OrderRequestBody` | `true` | **201** `OrderReceipt` | 400, 404 `STORE_NOT_FOUND`/`VARIANT_NOT_FOUND`, 409 `CART_EMPTY`/`OUT_OF_STOCK`, 500, red |

Los errores llegan ya como `ApiError` (interceptor de la 002); el servicio solo los relanza. Ningún error modifica `cart`, salvo que `CART_EMPTY` dispara `loadCart()` para refrescar.

## Reglas

1. El cliente **no** calcula precios, impuestos ni totales; usa lo recibido (FR-002).
2. Nada se persiste en el navegador (FR-003, principio VI).
3. Ningún componente construye URLs: solo los tokens (principio I).
4. `placeOrder`: si el carrito no está cargado, lo carga antes (`ensureLoaded()`); si esa carga falla, no se envía el pedido. `items` = `cart().items` reducidos a `{ variantId, quantity }` (el backend ignora el resto: api-contract, ADR 0011; review #4); `getOrder` codifica el id con `encodeURIComponent` (review #3); `extraPickups` vacío ⇒ omitido; con valores ⇒ `join(', ')`.
5. Tras el 201, vaciado **secuencial y tolerante**: un `DELETE` fallido no cancela los siguientes ni oculta el recibo. El recibo no espera más de 5 s: el `DELETE` que siga sin respuesta se cancela y `thanks` vuelve a cargar el carrito. El signal refleja lo que el último `DELETE` exitoso devolvió. No es atómico (FR-006).
6. Orden de respuestas: `loadCart()` y las mutaciones pasan por una cola y van de una en una (H3 del plan), así que las respuestas llegan en el orden en que el servidor aplicó las operaciones y la última es siempre el carrito actual. Una operación sin respuesta falla a los 10 s y libera la cola.
7. Mensajes visibles: `apiErrorMessage(err, ctx?)` (tabla fija; nunca el `message` ni `details` del backend). Solo con `ctx = { operation: 'cart-add' }` (lo pasa `decide`) y `400` + `VALIDATION_ERROR` + sin `details` → «Your basket has reached its limit (50 different items, 99 units each).» Sin `ctx`, o en `DELETE`/`POST /orders`, rige el texto genérico de siempre.
8. Al construirse, el servicio borra `localStorage['tractor_cart']` (`try/catch`, sin leerla) y no vuelve a tocar el almacenamiento.

## Consumidores y qué esperan

| Consumidor | Usa | Manejo de error |
|---|---|---|
| `shell` `HeaderComponent` | `loadCart()` al iniciar, `cartCount()` | Silencioso (las páginas muestran su aviso). |
| `mfe_explore` `MachinesComponent` | `addToCart` | `ds-alert` con mensaje + `traceId`; se limpia al cerrar o al añadir con éxito. |
| `mfe_decide` `RemoteEntryComponent` | `addToCart` ×N (`concatMap`) | `ds-alert`; el carrito refleja lo que el servidor aceptó antes del fallo. |
| `mfe_checkout` carrito | `loadCart`, `removeFromCart`, `cart()` | `ds-alert` no bloqueante. |
| `mfe_checkout` checkout | `loadCart`, `placeOrder` | `ds-alert`; 409 `CART_EMPTY` refresca; tras el recibo navega a `thanks` con `state { clearIncomplete: true }` solo si `cartCount() > 0`. |
| `mfe_checkout` thanks | `getOrder`, `loadCart`, `cartCount()` | `ds-alert`; aviso solo con `state.clearIncomplete` y líneas aún en el carrito. |
| `mfe_checkout` guard | `ensureLoaded()` | Error de carga ⇒ deja pasar (no prueba que esté vacío); la página vuelve a cargar y muestra el `ds-alert` (review 003). Carrito vacío ⇒ `UrlTree` a explore. |

## Compatibilidad

La API pública conserva los nombres usados por los MFEs actuales (`cart`, `cartCount`, `loadCart`, `addToCart`, `removeFromCart`, `placeOrder`, `getOrder`). Si el mentor decide `CartStore` (ADR 0005), esta superficie se conserva y cambia el dueño.
