# Quickstart — validar F3

Guía de validación (no de implementación). Referencias: [contracts/cart-service.md](./contracts/cart-service.md), [contracts/checkout-standalone.md](./contracts/checkout-standalone.md), [data-model.md](./data-model.md).

## Prerrequisitos

- Node de `.nvmrc` (22) y pnpm de `packageManager` (10): `pnpm install --frozen-lockfile`.
- Para los escenarios manuales (Q1–Q8, y el guion `evidencia/manual-checks.cjs`): backend del repo hermano `the-tractor-store-backend-java` en `http://localhost:5271` (arranque según su README; no se asume aquí). Los tests automáticos **no** necesitan backend.
- `apiBaseUrl` local ya es `http://localhost:5271` (`src/environments/environment.ts`).

## A. Automático (sin backend)

```bash
pnpm nx run-many -t lint
pnpm nx run-many -t test --configuration=ci
pnpm nx run-many -t build --configuration=production
```

| Esperado | Cubre |
|---|---|
| `lint` en verde en los 6 proyectos, `depConstraints` intactos, `eslint.debt.mjs` sin reglas | FR-016 |
| `cart.service.spec.ts`: una prueba por fila de la tabla de mapeo (método, URL, `withCredentials`, cuerpo) | FR-001, FR-018 |
| Fallo (404/409/400/500/red) en añadir, quitar, cargar y pedir ⇒ `ApiError` y `cart()` sin cambios | FR-004, FR-005, SC-003 |
| Línea con SKU `AU-07-YE`: `price` 5000 y total del carrito = total del recibo | FR-002, SC-001 |
| Guard con carrito sin cargar y servidor con líneas ⇒ permite; servidor vacío ⇒ redirige | H1 |
| `main.spec.ts` ×4: aviso con URL inválida, ninguno con URL válida | FR-015, SC-006 |
| Cobertura agregada ≥ **79,8 %** de líneas, ningún proyecto tocado por debajo de su línea base (`TESTING.md`) | SC-006, FR-018 |

Comprobaciones de código (deben dar el resultado indicado):

```bash
grep -rn "localStorage" apps packages --include=*.ts | grep -v spec   # una sola coincidencia: removeItem('tractor_cart') en cart.service.ts
grep -rn "RemoteEntryComponent" packages/mfe-checkout/src                             # sin resultados
grep -rn "Choose a Store" packages/mfe-checkout/src --include=*.html                  # 1 coincidencia
grep -rn "console.log" apps/shell/src --include=*.ts | grep -v spec                   # sin resultados
```

Mutación (test del test): quitar temporalmente el `.catch` de `packages/mfe-explore/src/main.ts` y confirmar que `main.spec.ts` falla; revertir.

## B. Manual con el backend real

Servir las cuatro apps: `pnpm nx run-many -t serve --projects="shell,mfe_explore,mfe_decide,mfe_checkout"` → <http://localhost:4200>.

| # | Escenario | Pasos | Esperado |
|---|---|---|---|
| Q1 | Precio real (US1-1, SC-001) | Explore → producto con `AU-07-YE` → añadir → ver carrito | Línea con **5000** (no 4000); total coincide con el recibo del pedido |
| Q2 | Persistencia (US1-2, SC-002) | Con líneas en el carrito: recargar y abrir otra pestaña (misma sesión) | Mismo contenido y contador, sin `localStorage` (DevTools → Application: sin `tractor_cart`, aunque se haya creado a mano antes de recargar: se borra al arrancar) |
| Q3 | Quitar (US1-3) | Quitar una de varias líneas | Las demás intactas; totales del servidor |
| Q4 | Sesión nueva | Borrar cookies del sitio, recargar | Carrito vacío sin error; **una sola sesión** (una cookie `ts_session` y un solo `Set-Cookie`). Los `GET /api/v1/cart` que coinciden en vuelo se comparten; la página de carrito refresca al entrar a propósito, así que en `/mfe_checkout…` se ven 2 `GET` (encabezado + página) y en explore/decide 1 (verifica H10/R3) |
| Q5 | Pedido (US1-5) | Checkout completo con tienda válida | Recibo con el total visto; carrito y contador a 0; `GET /api/v1/cart` vacío |
| Q6 | Errores al añadir (decide; explore no añade, según la guía) | En la página de producto, forzar 404/409 (variante sin stock como `CL-01-GY`, o SKU inexistente reescribiendo el cuerpo de `POST /cart/items` en DevTools) | `ds-alert` con texto y `traceId`; el contador no cambia; se cierra con la ✕ y al añadir otro con éxito |
| Q7 | Límite | Añadir una misma variante 100 veces (o 51 SKUs) | Aviso de límite comprensible, no el texto técnico. **Limitación de los datos dev:** con stock máx. 10 (acumulado) y 47 variantes no es alcanzable; se verifica con el test unitario y con un 400 simulado en el navegador (Q7b del guion) |
| Q8 | Servidor caído | Parar el backend y recargar `/mfe_checkout` | Carrito vacío con aviso no bloqueante, nunca pantalla en blanco; el contador del encabezado queda en 0 sin aviso |

## C. Arranque suelto de `mfe_checkout` (US4)

```bash
pnpm nx serve mfe_checkout            # puerto de su project.json
```

1. Abrir la URL: redirige a `/mfe_checkout`, se ve el carrito.
2. Con líneas en el carrito (misma sesión que el shell, o añadidas por `curl` con la cookie): `/mfe_checkout/checkout` → completar y confirmar → recibo en `/mfe_checkout/thanks?orderId=…` (el pedido llega al backend: comprobar con `GET /api/v1/orders/{id}`).
3. Parar el backend y confirmar: mismo `ds-alert` con `traceId` (si hay) y carrito intacto, igual que en el shell.
4. Abrir el modal de tiendas con teclado; Escape lo cierra y el foco vuelve al botón «CHOOSE A STORE».
5. Un enlace a `/mfe_explore…` (seguir comprando) vuelve al carrito: comportamiento esperado del modo suelto.

## D. Arranque con URL inválida (US5)

En `packages/mfe-checkout/src/environments/environment.ts` poner `apiBaseUrl: ''`, servir el MFE: se ve el aviso «The application could not start…» y no se monta la app. Repetir (opcional) en las otras tres apps. **Revertir el cambio.**

## E. Documentación (FR-010, FR-011, FR-017)

- Existe `docs/adr/0005-estado-del-carrito.md` con estado «Propuesta, pendiente del visto bueno del mentor en el PR», alternativas, tradeoffs y recomendación.
- `docs/cumplimiento-guia.md` y `TESTING.md`: filas cerradas retiradas (issue #1, 404/409, checkout duplicado, #13, `console.log`); FR-009 de la 002 cerrado como «no aplica» (sin fila); cifras de cobertura **medidas tras ejecutar** `test --configuration=ci`.
- El issue del backend es [JesusJs/the-tractor-store-backend-java#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20); está citado en la fila de deuda del vaciado no atómico (`TESTING.md` y `docs/cumplimiento-guia.md`).
