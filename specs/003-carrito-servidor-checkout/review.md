# Revisión 003 — 2026-12-20

Verificación: `pnpm nx affected -t lint test build --base=main` → exit 0 (9 proyectos). Revisores: spec, architecture, security. Duplicados fusionados.

| # | Severidad | Revisor | Archivo:línea | Hallazgo | Propuesta |
|---|---|---|---|---|---|
| 1 | BLOQUEANTE | spec | `packages/shared-catalog/src/lib/cart.service.ts:149-162` (consumidor `packages/mfe-decide/src/app/remote-entry/entry.component.ts:117-119`) | `addToCart` ×N del mismo SKU con `concatMap` envía un solo `POST /cart/items`: `inFlight.delete` está en `finalize`, que corre después del `complete`, y la siguiente llamada recibe el observable ya completado (`shareReplay`). Con cantidad 3 se añade 1 unidad y la UI dice «Added to cart!». Incumple FR-001 / US1-AC1. Ningún test lo detecta (el test usa SKUs distintos; los de decide mockean `CartService`). Reproducido por el revisor con un script del patrón; confirmado después con tests en el repo (ver «Decisiones del autor»). | Test primero: `from(['A','A','A']).pipe(concatMap(addToCart))` ⇒ 3 POST. Borrar la clave de `inFlight` antes de emitir (en `tap` de éxito/error) en lugar de `finalize`. Añadir test de decide con servicio real + `HttpTestingController`. |
| 2 | ALTA | architecture | `docs/adr/0005-estado-del-carrito.md:3`, `cart.service.ts:31-46`, `plan.md:62` | Principio IV de la constitución: no ampliar `CartService` hasta decisión de F3. La rama lo reescribe como caché del servidor; ADR 0005 sigue en «Propuesta», sin enmienda de la constitución. | No fusionar sin visto bueno del mentor y ADR «Aceptada»; luego enmienda MINOR de la constitución. |
| 3 | MEDIA | security, spec | `cart.service.ts:137` (origen `mfe-checkout/src/page/thanks/thanks.component.ts`) | `getOrder(id)` interpola `orderId` del query param sin `encodeURIComponent` (`../cart` apunta a otro endpoint con credenciales). Los demás servicios sí codifican. | `encodeURIComponent(id)` + test con `../` y `?`. |
| 4 | MEDIA | security | `cart.service.ts:106-118` | `placeOrder` envía `price`, `productName`, `variantName`, `image` desde el cliente; el backend solo usa `variantId` y `quantity` (riesgo de manipulación de precio si algún día lo usara; minimización de datos). | Enviar solo lo necesario si el contrato lo permite; si no, documentarlo en ADR 0005. |
| 5 | MEDIA | security | `cart.service.ts:85,92,121` | Mutaciones con cookie de sesión y sin token anti-CSRF; el front no puede verificar `SameSite`/CORS del backend. | Confirmar en el contrato `SameSite`, `Secure` y allowlist CORS; registrar supuesto en `research.md`. |
| 6 | MEDIA | spec | `tasks.md:290-291` | T025/T026 siguen `[X]` pero su código fue retirado (T052). | Marcarlas como retiradas. |
| 7 | MEDIA | spec | `spec.md:39,130,161` | US1-AC4, FR-004 y SC-003 aún exigen `ds-alert` en explore, contradiciendo la retirada de US3/FR-009; `Status` sigue «Draft». | Quitar «explore» y actualizar estado. |
| 8 | MEDIA | architecture, spec | `mfe-checkout/src/page/cart/cart.component.scss:201-207`, `checkout.component.scss:187-210` (+ `thanks.component.scss`, `mfe-decide/.../entry.component.html:51-59`) | Valores fijos (`0.75rem`, `opacity`, colores hex, px) en vez de tokens; en su mayoría preexistentes, sin fila de deuda fechada en `TESTING.md`. | Usar `var(--font-size-xs)` etc. en lo nuevo; fila de deuda con fecha para el resto. |
| 9 | MEDIA | architecture | `checkout.component.html:106-109` vs `ts-design-system/.../checkout-store.component.ts:12` | Modal de tienda duplicado inline; `ds-checkout-store` existe y no lo usa nadie. | Usarlo o eliminarlo; registrar con fecha. |
| 10 | BAJA | security | `mfe-checkout/src/app/remote-entry/checkout.guards.ts:21-23` | Cualquier error al cargar el carrito (red, 5xx) se trata como carrito vacío y redirige sin avisar. | Distinguir errores de carrito vacío; mostrar `ds-alert`. |
| 11 | BAJA | security | `mfe-decide/.../entry.component.ts:97,106` | Errores de inventario/recomendaciones sin `apiErrorMessage` ni traceId; recomendaciones fallan en silencio. | Conservar `ApiError` y mostrar con `ds-alert`. |
| 12 | BAJA | security | `boot-error.ts:5`, `mfe-*/src/bootstrap.ts:6`, `recomendations.component.ts:26`, shell `recommendations.component.ts:27` | `console.error(err)` vuelca el `HttpErrorResponse` completo. | Registrar solo status, code y traceId. |
| 13 | BAJA | architecture | `mfe-decide/.../entry.component.ts:117-119`, `cart.service.ts:140-146` | N POST / N DELETE secuenciales no atómicos; fallo a mitad deja cantidad parcial. | Documentar limitación; verificar fila fechada en `TESTING.md` (backend#20). |
| 14 | BAJA | spec | `mfe-checkout/src/app/app.routes.spec.ts` (US4-AC1/FR-013) | Solo evidencia manual (`evidencia/manual-checks.cjs`). | Aceptable; mantener reporte manual en el PR. |
| 15 | BAJA | spec | `mfe-checkout/src/page/cart/cart.component.ts:26` | Comentario obsoleto («local cart»). | Corregir. |
| 16 | BAJA | spec | `docs/cumplimiento-guia.md:27` | Cita `cart.service.ts:137`; ahora es la línea 102. | Actualizar referencia. |
| 17 | BAJA | architecture | `ts-design-system/.../product-card.component.html:8,11` | URL fija `placehold.co` (spec 002). | Mover a constante/asset local. |

## Decisiones del autor (2026-12-20) y resultado

| # | Decisión | Resultado |
|---|---|---|
| 1 | Corregir con test primero; liberar `inFlight` en `tap({ complete, error })` antes del `complete`, `finalize` para unsubscribe | **Hecho** (T055). Los tests nuevos fallaron antes del cambio (el de decide con el servicio sin arreglar: 1 fallo) y pasan después |
| 2 | No se corrige: pendiente del visto bueno del mentor en el PR | **Abierto**: fila en `TESTING.md` (2026-12-30); la ADR 0005 sigue «Propuesta» |
| 3 | `encodeURIComponent` en `getOrder` con test | **Hecho** (T056) |
| 4 | Si el contrato solo exige `variantId` y `quantity`, enviar solo eso | **Hecho** (T056). `api-contract.md` (ADR 0011): «de cada línea solo se usan `variantId` y `quantity`; el resto se ignora», sin validación de los demás campos |
| 5 | Fila fechada 2026-12-30 apuntando al backend, sin cambios en el front | **Hecho** (fila en `TESTING.md`). Nota: el contrato ya declara `ts_session` con `SameSite=Lax` y `Secure` en prod; CORS sin `*` sigue por confirmar |
| 6, 7 | Alinear tasks y spec | **Hecho** (T025/T026 retiradas; spec `Implemented`; sin «explore» en US1-AC4/FR-004/SC-003) |
| 8 | Tokens en lo barato; resto, fila fechada | **Hecho**: `font-size`, `font-weight`, radio y padding del diálogo. `opacity` y los 55 hex de los SCSS de checkout, más 4 `style=` de decide, quedan en fila fechada (2026-12-30) |
| 9 | Eliminar `ds-checkout-store` con tests y story | **Hecho**: componente y spec (no tenía story) |
| 10 | El guard deja pasar si la carga falla, con test | **Hecho** (T057) |
| 12 | `console.error` solo con status, code y traceId | **Hecho** (T057): `logHttpError` en las dos recomendaciones y en `boot-error` para errores HTTP. `bootstrap.ts` y `main.ts` conservan `console.error(err)` de errores de arranque que no son HTTP (se necesita el stack; `main.ts` no puede importar `shared-catalog` por Module Federation) |
| 15, 16 | Comentario obsoleto y cita de línea | **Hecho** (`cart.component.ts`; `cumplimiento-guia.md` → `cart.service.ts:103`) |
| 11, 13, 14, 17 | Quedan como están documentados | Sin cambios |

Verificación final (sin caché): `pnpm nx run-many -t lint` (0 errores; 5 avisos `no-unused-vars` ya registrados en `TESTING.md`), `-t test --configuration=ci` (6 proyectos, 263 tests, umbral del 80 % de líneas por proyecto cumplido) y `-t build --configuration=production` (4 apps) en verde.
