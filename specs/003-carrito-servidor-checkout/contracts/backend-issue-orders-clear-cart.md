# Borrador de issue para el backend (lo crea el autor; esta feature no toca el backend)

**Estado**: aún no creado. Cuando exista, sustituir este borrador por el enlace al issue.

**Repositorio destino**: `JesusJs/the-tractor-store-backend-java`

**Título**: `POST /api/v1/orders` debe vaciar el carrito de la sesión en la misma transacción

**Cuerpo**:

El contrato (*Cart*, regla final) dice que `POST /orders` no lee ni vacía el carrito del servidor. El front ahora consume el carrito del servidor (spec 003 del front) y, tras el 201, quita las líneas una a una con `DELETE /api/v1/cart/items/{sku}`, porque no hay endpoint de vaciado.

Problemas:
- No es atómico: un fallo de red o un 5xx entre `DELETE`s deja líneas ya pedidas en el carrito.
- N+1 peticiones por pedido (hasta 50).
- El carrito y el pedido pueden divergir si otra pestaña modifica el carrito entre el 201 y el vaciado.

Propuesta (a decidir por el backend; no se asume implementación):
1. `POST /orders` vacía el carrito de la sesión (`ts_session`) en la misma transacción que crea el pedido y descuenta stock; **o**
2. Un endpoint de vaciado `DELETE /api/v1/cart` (200 con el carrito vacío).

Criterio de aceptación sugerido: tras un 201, `GET /api/v1/cart` devuelve `{ items: [], totalItems: 0, subTotal: 0.00, tax: 0.00, total: 0.00 }` con la misma cookie; un 4xx/5xx de `POST /orders` deja el carrito intacto.

Impacto en el front: se elimina el vaciado línea a línea de `CartService.placeOrder` y la limitación documentada en `docs/cumplimiento-guia.md`.

> Si se acepta, el contrato (`docs/api-contract.md`) debe actualizarse; el front ajusta su `CartService` en una feature posterior.
