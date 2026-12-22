# Contrato: ApiError (front) ⇄ error único del backend

Fuente: `docs/api-contract.md` en `main` del backend (leído 2026-12-18).

## Entrada (backend)
```json
{ "code": "OUT_OF_STOCK", "message": "…", "details": { "…": "…" }, "traceId": "4bf92f35…" }
```
Cabecera `X-Trace-Id` en toda respuesta. `details` se omite si no aporta. Fuera de formato: 403 `Invalid CORS request`, respuestas de proxy/red.

## Salida (front): `ApiError { status, code, message, details?, traceId? }`
Reglas de `parseApiError`: cuerpo objeto o string JSON → campos del contrato; cualquier otra cosa → `code: 'UNKNOWN'`, `message` genérico; `traceId` = cuerpo; si no hay cuerpo válido, cabecera `X-Trace-Id`. El contrato no dice que la cabecera esté en `Access-Control-Expose-Headers`, así que con la API en otro origen puede ser ilegible: issue en el backend [#19](https://github.com/JesusJs/the-tractor-store-backend-java/issues/19)

## Alcance en F2
El flujo de añadir al carrito usa `localStorage` y no llama a `POST /cart/items`; sus 404/409 reales llegan con F3. En F2 los 404/409 reales vienen de `POST /orders` (y 404 de `GET /inventory/{sku}`); el manejo en "añadir" se prueba con un `CartService` simulado.

## Texto de usuario (inglés; `apiErrorMessage`)
| Condición (orden de evaluación) | Texto |
|---|---|
| `code = VARIANT_NOT_FOUND` (404) | `This product or variant no longer exists.` |
| `code = OUT_OF_STOCK` (409) | `Not enough stock for this item.` |
| `status = 0` (red) | `Cannot reach the server. Check your connection and try again.` |
| `status >= 500` | `Something went wrong on our side. Please try again later.` |
| `status = 404` (otro code) | `We could not find what you asked for.` |
| `status = 409` (otro code, p. ej. `CART_EMPTY`) | `This action cannot be completed right now.` |
| resto (400, 413, …) | `The request could not be processed.` |

Los textos son propuesta (la spec exige "mensaje específico", no su redacción). Se muestra `traceId` como `Reference: <traceId>` si existe. **No** se muestra `message` ni `details` del backend.
