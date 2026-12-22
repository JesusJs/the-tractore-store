# Research — F3 (carrito del servidor y checkout único)

Evidencia leída el 2026-12-20 en esta rama (`003-carrito-servidor-checkout`) y en `docs/api-contract.md` de `main` del backend. Lo no verificable se marca `[NEEDS CLARIFICATION]`. Único abierto, no bloqueante: la transformación del `import()` dinámico en Jest (§7, con plan B).

## 1. Forma del `CartService` sobre el contrato

**Hechos verificados**
- `GET /api/v1/cart` → 200 `Cart`; `POST /api/v1/cart/items` con `{ sku }` → 200 `Cart` completo (suma **una** unidad); `DELETE /api/v1/cart/items/{sku}` → 200 `Cart` (SKU ausente: 200 sin cambios). `GET /cart/mini` → `{ totalItems }`.
- El servidor calcula `price` (real de la variante), `subTotal`, `tax` (21 %, `HALF_UP`) y `total`; omite líneas cuyo SKU ya no está en el catálogo. Límites 50 líneas / 99 unidades.
- `POST /orders` **no** lee ni vacía el carrito del servidor; ignora `price`, nombres e `image` del cuerpo y usa `variantId` + `quantity`.
- Hoy `cart.service.ts` recalcula con `catalogService.getCategory('all')` (precio «desde») y escribe `tractor_cart` en `localStorage`; `loadCart()` hace `GET /cart` con `responseType: 'text'` solo para fijar la cookie. Causa de SC-001 (7 de 23 productos con precio distinto).

**Decisión**: `CartService` mantiene `_cart = signal<Cart>(vacío)` y expone `cart`, `cartCount` y la misma API pública (`loadCart`, `addToCart`, `removeFromCart`, `placeOrder`, `getOrder`); `clearCart()` desaparece (solo lo usaba el duplicado). Se añaden `ensureLoaded()` (H1) y `loaded` (signal de solo lectura). Cada operación devuelve `Observable<Cart>`; la respuesta del servidor **reemplaza** el signal tal cual (FR-002), sin recalcular.

| Criterio | A. Reemplazar con la respuesta (elegida) | B. Actualización optimista + reconciliación |
|---|---|---|
| FR-002 (nada recalculado) | ✅ | ⚠️ hay que calcular localmente |
| FR-005 (error deja el carrito igual) | ✅ trivial: no se toca el signal | ⚠️ exige revertir |
| Latencia percibida | un viaje de ida y vuelta | inmediata |
| Complejidad | baja | media-alta |

Se elige A: la demo no justifica optimismo (YAGNI, principio VII).

## 2. Concurrencia y clics repetidos

**Problema**: «Clics repetidos en añadir: no deben duplicar peticiones en vuelo ni dejar el botón inconsistente» y respuestas desordenadas (H3).

**Decisión**:
0. **Carga**: `loadCart()` y `ensureLoaded()` comparten **una única petición `GET /cart` en vuelo** (`shareReplay({ bufferSize: 1, refCount: false })` sobre un `Observable` guardado y liberado en `finalize`). Los `GET` que coinciden en vuelo se comparten y, con cookie ausente, hay una sola sesión (R3). Un `loadCart()` posterior, ya sin petición en vuelo, sí refresca: la página de carrito lo hace al entrar a propósito, así que en `/mfe_checkout…` se observan 2 `GET` no simultáneos (encabezado + página). Criterio aceptado de Q4 (2026-12-20): una sola sesión (un `Set-Cookie`); los `GET /cart` que coinciden en vuelo se comparten; la página de carrito refresca al entrar a propósito.
1. **Por SKU**: `addToCart(sku)` con ese SKU ya en vuelo no emite otra petición: devuelve el mismo `Observable` en vuelo (compartido con `shareReplay({ bufferSize: 1, refCount: false })` y liberado en `finalize`). Así `decide` (que llama `addToCart` N veces con `concatMap`, secuencial) sigue funcionando: cada llamada empieza cuando la anterior terminó.
2. **Orden de respuestas**: `loadCart()` y las mutaciones pasan por una cola (`concatMap`) y van de una en una, así que el orden de las respuestas es el orden en que el servidor aplicó las operaciones. Una operación sin respuesta falla a los 10 s y libera la cola.
3. La protección contra duplicados está en el servicio. (La tarjeta de explore ya no añade: FR-009 retirado el 2026-12-20.)

**Revisión del 2026-12-22 (review del PR #10, hilo del orden de respuestas)**: el contador `seq` (que aplica solo la respuesta de la petición más nueva) supone que el servidor procesa en el orden de envío, y no siempre es así: un `GET` enviado después de un `POST` lento puede leer el carrito anterior y hacer que se descarte la respuesta buena (reproducido en Chrome con latencia por petición; con la misma latencia para todas no apareció). Opciones valoradas y elección del autor:

| Opción | Resultado |
|---|---|
| **(a) Cola: una operación cada vez** | **Elegida.** El orden de las respuestas es el del servidor y desaparecen `seq`, `lastApplied` y `apply`. Es la única que se probó en Chrome (los dos casos reproducidos quedan bien). Coste aceptado: una operación lenta retrasa las siguientes, también la entrada al checkout; por eso cada operación falla a los 10 s y libera la cola. |
| (b) Mantener `seq` y recargar si hubo solape | Descartada: una petición más y un momento con el dato antiguo en pantalla. |
| (c) Número de versión en el `Cart` del backend | Descartada: cambia el contrato y necesita al backend; fuera del alcance de esta feature. |
| (d) Dejarlo y documentarlo | Descartada: el caso sigue ahí con red lenta, y el arreglo es pequeño. |

Con la cola, el test «B1: a newer GET wins over an older mutation» ya no tiene sentido y se sustituye: un `GET` pedido con un `POST` en vuelo espera a que termine. El vaciado tras `POST /orders` también pasa por la cola, pero con un límite propio de 5 s (el pedido ya existe y el recibo no debe esperar a un `DELETE` sin respuesta; la página de gracias recarga el carrito y avisa si quedan líneas), y `placeOrder` carga antes el carrito si no estaba cargado (si la carga falla, no se envía nada). Por eso no se aplican por separado los parches del recibo ni del pedido vacío: la cola ya los incluye. Esta decisión sustituye a la alternativa que antes se descartó («cola global `concatMap`… sin beneficio medible aquí»): el dato que faltaba es el caso reproducido arriba.

**Unidades que se pierden al salir de la página (review del PR #10, 2026-12-22)**: en `decide`, `addToCart ×N` va con `concatMap`. Con `takeUntil(this.destroy$)`, salir de la página cortaba los `POST` que faltaban y el servidor se quedaba con menos unidades de las pedidas, sin aviso (reproducido: 5 pedidas, 4 en el servidor, en 1 de 5 combinaciones de latencia y pausa). **Decisión del autor:** quitar ese `takeUntil`, de modo que las unidades pedidas se terminan de añadir aunque la persona salga (con el parche, 5 de 5). Límites aceptados:
- Si un `POST` falla cuando la persona ya salió, no verá el error (el componente ya no existe; el carrito del servidor refleja lo aceptado).
- Si la persona quita esa línea en la cesta mientras faltan unidades, el producto vuelve a aparecer cuando llegan los `POST` pendientes.

Alternativas no elegidas: avisar al salir mientras se añade, o pasar el alta de varias unidades a `CartService` (el servicio sobreviviría al componente y podría informar del resultado).

**Limitación documentada**: dos pestañas del mismo navegador convergen al recargar (el servidor serializa; no hay sondeo ni `storage` event; fuera de alcance).

## 3. Contador del encabezado: `GET /cart` vs `GET /cart/mini`

`/cart/mini` solo devuelve `totalItems`. Tras cualquier mutación el contador ya sale de la respuesta `Cart`, así que `mini` solo ahorraría bytes en la carga inicial y añadiría un segundo camino para el mismo dato (dos fuentes de verdad en el cliente, contra FR-010). **Decisión**: el encabezado llama `loadCart()` al iniciar (H2); `MiniCart` sigue en el modelo de datos de la spec pero no se consume. Se deja una nota en `docs/cumplimiento-guia.md` («`GET /cart/mini` no consumido por diseño»).

Fallo de esa carga inicial: **silencioso en el encabezado** (contador en 0); las páginas que cargan el carrito (carrito, checkout) muestran su propio `ds-alert`, que es lo que pide FR-004 («cada pantalla que las dispare»).

## 4. Pedido y vaciado del carrito (FR-006, FR-007)

**Hechos**: `POST /orders` no vacía el carrito; no hay endpoint de vaciado; solo `DELETE /cart/items/{sku}` por línea. El 201 ya ocurrió cuando empieza el vaciado.

**Decisión**: `placeOrder(payload)`:
1. Construye `items` desde `_cart().items` con solo `{ variantId, quantity }` (FR-007; el backend ignora el resto: api-contract, ADR 0011; cambio de la review #4, antes se enviaban todos los campos). Ya no existe la rama «variantName vacío → variantId vacío».
2. `POST /orders` (`withCredentials`). Si falla: `ApiError`, carrito intacto. Si el error es 409 `CART_EMPTY`, además se llama `loadCart()` (resultado ignorado) para refrescar y se relanza el error.
3. Tras 201: `from(skus).pipe(concatMap(sku => remove(sku).pipe(catchError(() => EMPTY))))` — secuencial, tolerante a fallos individuales; el signal queda con lo que el último `DELETE` exitoso devolvió. Se emite el `OrderReceipt` al terminar.
4. El recibo **nunca se oculta** por un fallo de vaciado (spec, edge case).

**Aviso de vaciado incompleto (H6)**: por navegación, sin estado nuevo en `CartService`. Tras el recibo, `CheckoutPageComponent` navega a `thanks` con `state: { clearIncomplete: true }` solo si `cartCount() > 0`. `thanks` (que lee `history.state`) muestra el `ds-alert` no bloqueante («Your order was placed, but some items are still in your basket.») solo con ese state y si `cartCount() > 0` tras `loadCart()`, que en recarga resincroniza. Sin el state (p. ej. volver a `thanks` tras añadir productos nuevos) no hay aviso. Pierde el `traceId` del `DELETE` fallido: aceptado (el recibo y el pedido son lo importante); se registra en la ADR/limitación.

**Limitación documentada (FR-006)**: el vaciado no es atómico; ventana en la que un fallo de red entre `DELETE`s deja líneas. Mitigación definitiva = issue al backend: [JesusJs/the-tractor-store-backend-java#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20) (creado el 2026-12-20; fecha objetivo del backend 2026-12-30).

## 5. Dueño del estado del carrito (FR-010 → ADR 0005)

**Estado de partida** (constitución, principio IV): `CartService` singleton en `shared-catalog` es una «desviación temporal»; la guía pide `CartStore` en `mfe-checkout` + CustomEvents tipados. Los eventos tipados de `shared-catalog/src/events/catalog.events.ts` existen sin uso.

| Criterio | A. `CartService` en `shared-catalog` (recomendada) | B. `CartStore` en `mfe-checkout` + CustomEvents tipados |
|---|---|---|
| Alineación con la guía (F8/F9) | ❌ se aparta; la ADR lo justifica | ✅ literal |
| Fronteras Nx | ✅ decide y shell, los que usan el carrito fuera del checkout, ya importan `shared-catalog` | ⚠️ decide **no puede** importar `mfe-checkout`: hablaría solo por eventos; el shell (contador) también |
| Fuente única de verdad | ✅ un signal, una instancia (singleton de Module Federation) | ✅ pero la copia en cada MFE que escuche eventos es de facto otra caché |
| Arranque suelto de cada MFE | ✅ funciona sin el checkout | ❌ `mfe_decide` suelto no tendría dueño del carrito → los `POST` no actualizarían nada |
| Errores (404/409) al añadir en decide | ✅ la propia llamada devuelve el `ApiError` | ⚠️ el error debe viajar por un evento de vuelta o la llamada HTTP vive en el checkout |
| Coste | bajo (ya existe) | alto: tipos de evento, dispatch/listen, ciclo de vida, tests de contrato |
| Riesgo | singleton depende de `shared` de Module Federation (ya requerido por hoy) | desincronización si un remote no carga |

**Recomendación**: A. **Decisión**: el autor decidió la opción A (2026-12-22) y la ADR queda «aceptada (2026-12-22, por el autor)»; la decisión es del autor y no depende de nadie más. Las filas de la tabla que antes se apoyaban en que explore añadía al carrito se corrigieron: ese botón se retiró en esta misma feature (FR-009), y fuera del checkout `CartService` lo usan decide y el encabezado del shell. Si más adelante se pasa a B, el plan lo absorbe como reubicación (API pública de `CartService` estable) y la ADR pasa a «Reemplazada».

**Efecto sobre la constitución**: reescribir la «Desviación temporal» del principio IV como regla confirmada (`CartService` único dueño; `localStorage` ya no es fuente) + «Estado actual» de I y IV. Es una enmienda **MINOR** (se amplía/redefine sin eliminar el principio). La ADR la propone sobre la versión vigente en `main`; el número exacto se fija al rebasar la rama (H9 cerrado). No se aplica en esta feature.

## 6. Checkout único y arranque suelto (FR-012, FR-013, FR-014)

**Hechos verificados**
- `bootstrap.ts` hace `bootstrapApplication(RemoteEntryComponent, appConfig)`; `index.html` usa `<app-mfe-checkout-entry>`; `RemoteEntryComponent` es **el formulario completo** (con tiendas hardcodeadas y `placeOrder` que solo vacía y navega: no llama al backend).
- `app.routes.ts` ya declara `loadChildren → remoteRoutes`, pero hoy no se usa en el arranque suelto (la raíz no tiene `<router-outlet>`).
- Las páginas navegan con rutas absolutas `'/mfe_checkout/...'` y `'/mfe_explore...'`.
- `page/checkout` ya llama al backend, carga tiendas con `CatalogService`, muestra `ApiError` y tiene tests de a11y (`role="dialog"`, `aria-modal`, Escape).
- Ninguna de las dos copias devuelve el foco al cerrar el modal (H4).

**Decisión**: conservar `page/checkout` y borrar `remote-entry/entry.component.*`. Para el arranque suelto:
- `AppComponent` (`app/app.component.ts`): solo `<router-outlet />`, `selector: 'app-mfe-checkout-entry'` (así `index.html` no cambia y se mantiene el contrato de selector de la 002).
- `app.routes.ts`: `{ path: 'mfe_checkout', loadChildren: remoteRoutes }`, `{ path: '', pathMatch: 'full', redirectTo: 'mfe_checkout' }` y `{ path: '**', redirectTo: 'mfe_checkout' }`.
- Resultado: las URLs suelto = shell (`/mfe_checkout`, `/mfe_checkout/checkout`, `/mfe_checkout/thanks`) y las navegaciones absolutas existentes funcionan sin tocar las páginas. Las rutas a `/mfe_explore…` (seguir comprando, redirect del guard) caen en el comodín y vuelven al carrito: **comportamiento aceptado y documentado** en el modo suelto (no hay explore).

| Criterio | A. Raíz con outlet + rutas bajo `mfe_checkout` (elegida) | B. Rutas en `''` sin prefijo | C. Mantener la raíz con el formulario |
|---|---|---|---|
| Una sola implementación (FR-012) | ✅ | ✅ | ❌ |
| Mismas URLs que en el shell | ✅ | ❌ `navigate(['/mfe_checkout/thanks'])` fallaría suelto | — |
| Tocar páginas | ninguna | cambiar todas las rutas absolutas | — |
| Riesgo de MF | ninguno: `./Routes` expone `entry.routes.ts`, no cambia | ninguno | — |

**Foco del modal (H4)**: `openModal()` guarda `document.activeElement`; `closeModal()` lo restaura (tras el ciclo de detección) y al abrir se enfoca el diálogo. Test con `document.activeElement`.

**Accesibilidad de tests**: los tests de a11y de la copia borrada (`entry.component.spec.ts`) que no tengan equivalente en `checkout.component.spec.ts` se portan antes de borrar (tarea explícita para no perder cobertura; el test de selector pasa a `app.component.spec.ts`).

## 7. Tests de arranque (FR-015)

**Hechos**: cada `main.ts` hace `import('./bootstrap').catch(err => import('./boot-error').then(m => m.showBootError(err)).catch(console.error))`. `bootstrap.ts` importa `app.config`, cuyo `provideApiBaseUrl(environment.apiBaseUrl, …)` se evalúa **al importar**: una URL inválida hace rechazar el `import()` dinámico → se ejecuta el `catch`. Los `main.ts` están excluidos de la cobertura.

**Decisión**: `src/main.spec.ts` por app, con `jest.isolateModulesAsync`:
- **Inválida**: `jest.doMock('./environments/environment', () => ({ environment: { production: false, apiBaseUrl: '' } }))` + mock de `bootstrapApplication` (`@angular/platform-browser`); importar `./main`, vaciar microtareas, esperar `document.querySelector('[data-boot-error]')`; comprobar que `bootstrapApplication` **no** se llamó.
- **Válida**: `apiBaseUrl: 'http://localhost:5271'`; `bootstrapApplication` simulado resuelto; comprobar que se llamó una vez y que no hay aviso.
- **Regresión**: se verifica manualmente en el quickstart que quitar el `catch` de un `main.ts` hace fallar el test inválido.

`[NEEDS CLARIFICATION]` menor (se resuelve en implementación): si `jest-preset-angular` transforma `import()` dinámico a `require` en esta configuración. Plan B si no: extraer `startApp(importBootstrap, importBootError)` a un archivo cubierto y que `main.ts` lo invoque (sin cambiar el comportamiento ni la restricción de no importar `shared-catalog` estáticamente en `main.ts`).

## 8. Orden de trabajo (test primero, principio III)

1. `shared-catalog`: tests de `CartService` (por endpoint, errores, concurrencia, pedido) → implementación → `apiErrorMessage` (límites). `nx test shared-catalog` en verde **antes** de tocar los MFEs.
2. Guard asíncrono (H1) y páginas del carrito/thanks (aviso derivado, estado de carga).
3. Checkout: portar tests huérfanos → foco del modal → `CART_EMPTY` refresca → borrar duplicado → `AppComponent` + rutas + bootstrap.
4. Explore (limpieza de aviso y 404/409/400), decide (casos de error), encabezado (`loadCart`, borrar `toggleCart`).
5. `main.spec.ts` ×4.
6. ADR 0005, `docs/cumplimiento-guia.md`, `TESTING.md` (cifras medidas **después** de ejecutar), texto del issue de backend.

## 9. Riesgos

- **R1** Si más adelante se pasa a `CartStore`: reubicación, no reescritura (API pública estable).
- **R2** CORS/cookies entre `localhost:4200` y `:5271` con `withCredentials`: ya es así hoy para `GET /cart`; el backend la acepta (verificar en el quickstart con el backend real). El backend ya expone `X-Trace-Id` en CORS desde el 20-nov (comprobado en la review del PR #10), así que no queda deuda de backend por ese motivo (issue #19 cerrado); el `traceId` sigue saliendo primero del cuerpo y la cabecera es el respaldo.
- **R3** Con la cookie ausente en la primera petición, el servidor crea la sesión; dos `GET /cart` concurrentes (encabezado + guard + página) podrían crear dos sesiones. **Mitigado por diseño (H10)**: `loadCart()` y `ensureLoaded()` comparten la petición que está en vuelo, así que los `GET` coincidentes no crean dos sesiones. Se comprueba con test y, contra el backend real, en Q4 (un solo `Set-Cookie`; no se exige un único `GET`, la página de carrito refresca a propósito).
- **R4** Cobertura: se borra un componente de 116 líneas con tests y se reescribe `CartService`; se mide al final y se compara con 79,8 % antes de dar por cerrado SC-006.
