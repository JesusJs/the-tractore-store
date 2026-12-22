# Data Model — F3

Los tipos de red ya existen en `packages/shared-catalog/src/models/catalog.models.ts` y coinciden con el contrato (`docs/api-contract.md`, *Modelos*). Esta feature **no cambia el contrato** ni añade campos; solo añade un tipo interno y estado del cliente.

## Entidades del contrato (sin cambios)

| Entidad | Campos | Quién la calcula | Notas |
|---|---|---|---|
| `Cart` | `items: CartItem[]`, `totalItems`, `subTotal`, `tax`, `total` | Servidor | Vacío = `{ items: [], totalItems: 0, subTotal: 0, tax: 0, total: 0 }`. El cliente **no recalcula** (FR-002). |
| `CartItem` | `productId`, `variantId` (= SKU), `productName`, `variantName`, `price`, `quantity`, `image` | Servidor (catálogo al leer) | `price` es el precio real de la variante. Líneas con SKU fuera del catálogo no llegan. |
| `MiniCart` | `totalItems` | Servidor | **No se consume** (research §3). |
| `AddItemBody` | `{ sku: string }` | Cliente | Otros campos se ignoran en el servidor; no se envían. |
| `OrderPayload` | `firstName`, `lastName`, `storeId`, `extraPickups?`, `items[]` | Cliente | El servidor usa solo `variantId` y `quantity` de cada línea. |
| `OrderReceipt` | ver contrato | Servidor | Su `total` debe coincidir con el `total` del carrito mostrado (SC-001). |
| `ApiError` | `status`, `code`, `message`, `details?`, `traceId?` | Cliente (de la 002) | Único tipo de error que sale de las operaciones. |

## Tipo interno nuevo

`OrderRequestBody` (en `catalog.models.ts`, exportado solo si lo necesita un test): el cuerpo realmente enviado a `POST /orders`.

```text
OrderRequestBody = Omit<OrderPayload, 'extraPickups' | 'items'> & {
  extraPickups?: string            // "a, b" o ausente (el contrato lo recibe como texto)
  items: OrderRequestItem[]       // Pick<OrderPayloadItem, 'variantId' | 'quantity'> (review 003 #4)
}
```

Sustituye los `any` de `placeOrder`. Regla: `extraPickups` vacío ⇒ se omite; con elementos ⇒ `join(', ')`.

## Estado del cliente (`CartService`)

| Estado | Tipo | Quién lo escribe | Notas |
|---|---|---|---|
| `_cart` | `signal<Cart>` | Solo `CartService`, con la respuesta del servidor | Expuesto como `cart` (solo lectura) y `cartCount` (`computed` de `totalItems`). |
| `_loaded` | `signal<boolean>` | `loadCart` al terminar con éxito | Alimenta `ensureLoaded()` y el guard. |
| `loading$` | `Observable<Cart> \| null` (privado) | `loadCart` | Única petición `GET /cart` en vuelo, compartida por `loadCart()` y `ensureLoaded()` (H10). Se libera en `finalize`. |
| `inFlight` | `Map<sku, Observable<Cart>>` (privado) | `addToCart`/`removeFromCart` | Evita peticiones duplicadas del mismo SKU (research §2). |
| `queue` | `Subject<Observable<Cart>>` (privado) | `loadCart`, `ensureLoaded`, `addToCart`, `removeFromCart`, `clearServerCart` | Operaciones del carrito de una en una: el orden de las respuestas es el del servidor (H3). |

**No hay otra fuente**: `localStorage['tractor_cart']` deja de leerse y de escribirse. Al construirse `CartService` se **borra** la clave antigua (`removeItem` dentro de `try/catch`, sin leer su valor; H11). Test: con la clave presente, queda ausente tras instanciar el servicio, y el carrito mostrado sale solo del servidor.

## Transiciones

```text
 (sin cargar) ──loadCart/ensureLoaded──▶ Cargado(vacío | con líneas)
 Cargado ──addToCart(sku) 200──▶ Cargado(cart servidor)        error ▶ Cargado(sin cambios) + ApiError
 Cargado ──removeFromCart(sku) 200──▶ Cargado(cart servidor)   error ▶ Cargado(sin cambios) + ApiError
 Cargado ──placeOrder 201──▶ [DELETE por línea…] ──▶ Cargado(vacío | restos si un DELETE falló)
 placeOrder 409 CART_EMPTY ──▶ loadCart() ──▶ Cargado(refrescado) + ApiError
 loadCart error ──▶ estado anterior (vacío en el primer arranque) + ApiError (no bloqueante)
```

## Reglas de validación y límites (del servidor, el cliente no los duplica)

- 50 líneas por carrito, 99 unidades por línea → 400 `VALIDATION_ERROR` sin `details` → texto de límite (H8).
- SKU: ≤ 20 caracteres, letras/dígitos/`-`; el cliente lo toma de `ProductDetail.variants`, no lo teclea el usuario.
- Un error de cualquier operación **no modifica** `_cart` (FR-005); el servidor tampoco modifica el carrito en ningún error de `POST /cart/items`.
