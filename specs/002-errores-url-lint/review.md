# Revisión 002 — 2026-12-18

`pnpm nx affected -t lint test build`: OK (exit 0, 9 proyectos). Sin hallazgos BLOQUEANTES.
Hallazgos de ALTA/MEDIA verificados contra el código por el consolidador; los de BAJA vienen tal cual de los revisores.

| # | Severidad | Revisor | Archivo:línea | Hallazgo | Propuesta |
|---|---|---|---|---|---|
| 1 | ALTA | spec | `packages/mfe-explore/src/page/machines/machines.component.ts:72-75` | `onAddToCart` solo hace `console.error`; un 404 `VARIANT_NOT_FOUND` o 409 `OUT_OF_STOCK` no llega al usuario (FR-004, FR-005). Sin test. | `this.error.set(toApiError(err))` + `ds-alert`; test con 404 y 409 que compruebe texto y `traceId`. |
| 2 | MEDIA | spec | `packages/mfe-explore/src/page/machines/machines.component.ts:54-63` (igual en `home.component.ts:21-27`) | `loadCategory` ignora el error y deja la cuadrícula vacía sin aviso (SC-002, FR-005). | Mostrar `ds-alert` con `apiErrorMessage` + test; o aplazar con fila fechada en `TESTING.md`. |
| 3 | MEDIA | spec | `packages/mfe-checkout/src/page/thanks/thanks.component.ts:26-33` | `getOrder` falla y muestra texto fijo sin `ApiError`, `ds-alert` ni `traceId`. Sin spec. | `toApiError` + `apiErrorMessage` + `ds-alert` + test, o aplazar con fecha. |
| 4 | MEDIA | spec | `packages/shared-catalog/src/lib/cart.service.spec.ts` (~145-240) | Ningún test afirma que, ante fallo de `placeOrder` (404/409/500), `cart()` y `localStorage` quedan intactos (FR-006, US1-1..3). | Test con `HttpTestingController` y errores 404/409 que verifique `ApiError` y carrito sin cambios. |
| 5 | MEDIA | seguridad | `packages/shared-catalog/src/lib/product.service.ts:20,28,45` | `id`, `sku` y `skus` van a la URL sin `encodeURIComponent` (path traversal / inyección de query hacia el backend). Confirmado: no hay `encodeURIComponent` en `shared-catalog`. Preexistente. | Codificar o validar con regex. |
| 6 | MEDIA | seguridad | `packages/shared-catalog/src/lib/catalog.service.ts:62` | `filter` (query param) se concatena sin codificar en `/categories/${backendFilter}`. | `encodeURIComponent` o lista blanca (`FILTER_MAP`). |
| 7 | MEDIA | arquitectura | `packages/mfe-checkout/src/app/remote-entry/entry.component.scss:90,117` (y `:57`); `.../checkout/checkout.component.scss:200` | `#fff` fijo en vez de token. Confirmado. `:117` es nuevo en esta rama. | Usar el token semántico de superficie (verificar nombre en `semantic.css`). |
| 8 | MEDIA | arquitectura | `packages/mfe-checkout/src/app/remote-entry/entry.component.*` y `.../page/checkout/checkout.component.*` | Formulario de checkout y modal de tiendas duplicados; la rama aplica los mismos cambios dos veces. | Confirmar que la deuda sigue con fecha (2026-12-23/30) y extraer a un componente único. |
| 9 | BAJA | seguridad | `packages/shared-catalog/src/lib/api-base-url.ts:21-24` | Acepta `http:` en cualquier host; con `withCredentials` en prod enviaría sesión en claro. | Exigir `https:` en producción salvo `localhost` + caso en `environments-consistency.spec.ts`. |
| 10 | BAJA | seguridad | `packages/shared-catalog/src/lib/boot-error.ts:46-51` | Muestra `err.message` en la UI (texto plano, sin XSS, pero podría filtrar mensajes internos). | Texto genérico en UI; detalle en `console.error`. |
| 11 | BAJA | seguridad | `packages/shared-catalog/src/lib/mock-backend.interceptor.ts:8-10` | Interceptor sin efecto, aún registrado en los `app.config.ts`. | Quitarlo. |
| 12 | BAJA | arquitectura | `packages/mfe-checkout/src/page/checkout/checkout.component.ts:125-127` | 3 warnings `no-non-null-assertion` en código de la rama. | Guardas en lugar de `!`. |
| 13 | BAJA | arquitectura | `*/src/boot-error.ts` (4 apps) y `main.ts` | Re-exports y `catch` de arranque sin test directo. | Test de humo o excepción anotada en `TESTING.md`. |
| 14 | BAJA | spec | `packages/mfe-checkout/src/page/checkout/checkout.component.ts:48-55` | `loadCart` y `getStores` comparten el signal `error`; el segundo pisa al primero y se pierde un `traceId`. | Mantener el primero o acumular + test. |
| 15 | BAJA | spec | `packages/mfe-decide/src/app/remote-entry/entry.component.ts:79-85` | `onVariantSelected` no limpia `error`; el aviso de 409 persiste al cambiar de variante. | `error.set(null)` + test. |
| 16 | BAJA | spec | `packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts:43` | `describe` dice "(FR-007, FR-008)"; la disponibilidad es solo FR-008. | Renombrar. |
| 17 | BAJA | spec | `packages/mfe-checkout/src/page/checkout/checkout.component.ts:133` | `console.log('Order flow finished')` preexistente. | Eliminar. |

## Notas
- Aplazados y documentados (no son hallazgos): FR-009 y T011/T025 (2026-12-30).
- Descartado: warning `no-unused-vars` en `apps/shell/.../header.component.ts` (archivo fuera del diff). Aparece además un warning NG8113 en el build del shell (`recommendations.component.ts`, `ButtonComponent` sin usar), también fuera del diff.
- Cobertura de escenarios según el revisor de spec: 13/16 completos; US1-1..3 parciales (falta "carrito sin cambios", #4).

## Decisiones (2026-12-19)

| # | Decisión | Estado | Commit / dónde |
|---|---|---|---|
| 1 | Corregir (test primero, rojo→verde) | Hecho | `fix: show API errors in explore add-to-cart, lists and order thanks page`. Nota: hoy `addToCart` es local; el error real llega por la hidratación (`getCategory`). El 404/409 de `POST /cart/items` sigue aplazado (2026-12-30). |
| 2 | Corregir (machines y home) | Hecho | mismo commit |
| 3 | Corregir (`thanks`) | Hecho | mismo commit |
| 4 | Corregir: test de `placeOrder` 404/409/500 | Hecho | `test: assert placeOrder failures keep cart and localStorage unchanged` (el comportamiento ya era correcto; el test pasó en verde a la primera, es de caracterización) |
| 5, 6 | Corregir (`encodeURIComponent`), rojo→verde | Hecho | `fix: encode path and query segments in catalog and product URLs` |
| 7 | Corregir (tokens) | Hecho (sin test: es CSS) | `style: use design tokens instead of fixed white in checkout styles` |
| 8 | Diferido a F3 | Diferido | `TESTING.md`, fila «Componente de checkout duplicado» (2026-12-23 / 2026-12-30) |
| 9 | Solo https en producción | Hecho | `fix: require https for apiBaseUrl in production and show only own boot errors` |
| 10 | `boot-error` solo muestra mensajes propios (`ApiBaseUrlConfigError`) | Hecho | mismo commit |
| 11 | Quitar interceptor mock | Hecho | `refactor: remove dead mock backend interceptor and pass production flag in MFEs` |
| 12 | Quitar `!` no-null | Hecho | `fix: keep first load error in checkout, drop non-null assertions and console.log` |
| 13 | Test de `boot-error.ts` de las apps y `main.ts` | Diferido | `TESTING.md` (2026-12-30) |
| 14 | Error compartido en checkout: se conserva el primero | Hecho (rojo→verde) | commit de checkout |
| 15 | Limpiar error al cambiar de variante en decide | Hecho (rojo→verde) | `fix: clear stale alert when selecting another variant in decide` |
| 16 | Renombrar `describe` | Hecho | mismo commit que #15 |
| 17 | Quitar `console.log` | Hecho en checkout; el de `header.component.ts` (shell, fuera del diff) queda diferido | `TESTING.md` (2026-12-30) |

Verificación: `pnpm nx run-many -t lint test build` en verde (9 proyectos, 0 errores de lint, 186 tests, 79,8 % de líneas).
