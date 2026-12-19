---

description: "Tareas F2: errores visibles, URL de API por entorno y deuda de lint"
---

# Tasks: Errores visibles, URL de API por entorno y deuda de lint (F2)

**Input**: `specs/002-errores-url-lint/` (spec.md, plan.md, research.md, data-model.md, contracts/, quickstart.md)

**Prerequisites**: plan.md, spec.md. Constitución aplicable 1.1.0 (`git show origin/001-sonarcloud:.specify/memory/constitution.md`). ADR 0004 ya aceptada (`docs/adr/0004-url-api-por-entorno-en-build.md`).

**Tests**: OBLIGATORIOS (Principio III + FR-020): cada tarea de implementación va precedida de su test, que debe **fallar primero** (rojo) y luego pasar (verde). Tests HTTP con `HttpTestingController`; nunca el backend real.

**Organization**: por historia de usuario (US1 P1, US2 P2, US3 P3). Una rama, un PR (`002-errores-url-lint`).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (archivos distintos, sin dependencia de tareas incompletas)
- **[Story]**: US1, US2, US3
- Rutas relativas a la raíz del repo. Comandos: `pnpm nx test <proyecto>`; proyectos: `shared-catalog`, `ts-design-system`, `mfe_explore`, `mfe_decide`, `mfe_checkout`, `shell`.

## Reglas transversales (aplican a todas las tareas)

- Código, nombres y commits en inglés (conventional commits, sin `Co-Authored-By`); docs en español.
- Textos de UI en inglés (FR-010). No mostrar `message` ni `details` del backend; solo la tabla fija de `contracts/api-error.md`.
- No añadir reglas a `eslint.debt.mjs`; no tocar `depConstraints` (FR-019). Los MFEs no se importan entre sí.
- No inventar campos del contrato; lo que falte se marca `[NEEDS CLARIFICATION]`.
- Los specs de US1 consultan por `ds-alert`, rol y texto; NO afirman selectores de componente ni `id`/`for` de labels (nombres que US3 cambia).
- Antes de cada commit: `git diff --cached --stat` y comprobar que coincide con el mensaje. Sin `git push`.

---

## Phase 1: Setup

**Purpose**: línea base medible antes de tocar código.

- [X] T001 Ejecutar `pnpm install --frozen-lockfile` y registrar la línea base en un archivo temporal (no versionado): `pnpm nx run-many -t lint --skip-nx-cache` (esperado: 25 avisos de las 6 reglas de `eslint.debt.mjs`), `pnpm nx run-many -t test --configuration=ci` y cobertura por proyecto desde `coverage/**/lcov.info` (comparar con la tabla "Cobertura actual" de `TESTING.md`). Sirve para FR-021/SC-006.
- [X] T002 [P] Verificar que `docs/adr/0004-url-api-por-entorno-en-build.md` existe con estado "Aceptada" y que `git log` contiene `f402850` (borrado de `produc-detail`); si falta algo, detenerse y avisar (no crear ADR sin decisión del usuario).

---

## Phase 2: Foundational

**Purpose**: nada bloquea a las tres historias entre sí: US1 (errores), US2 (URL) y US3 (lint) tocan conjuntos de archivos distintos salvo los puntuales indicados en "Dependencias". No hay tareas fundacionales adicionales; se pasa directo a la Phase 3.

**Checkpoint**: línea base registrada (T001).

---

## Phase 3: User Story 1 — Ver y entender los errores del backend (P1) 🎯 MVP

**Goal**: ningún error de carrito, tiendas o checkout se pierde en silencio; 404 `VARIANT_NOT_FOUND` y 409 `OUT_OF_STOCK` tienen mensaje propio con `traceId`; botón "Add to basket" deshabilitado según disponibilidad.

**Independent Test**: `pnpm nx test shared-catalog ts-design-system mfe_decide mfe_checkout mfe_explore` verde, con casos 404/409/5xx/red/no-JSON y botón "Out of stock" / "Availability unavailable".

### Tests primero (deben fallar)

- [X] T003 [P] [US1] Crear `packages/shared-catalog/src/lib/api-error.spec.ts` para `parseApiError`/`toApiError`: cuerpo objeto válido `{code,message,details?,traceId}`; cuerpo string JSON; string no JSON; `null`; `ProgressEvent` con `status 0` (red caída → `status: 0`); sin cuerpo con cabecera `X-Trace-Id` (respaldo); cuerpo con `traceId` y cabecera distinta (gana el cuerpo); `details` solo si es objeto; cuerpo inválido → `code: 'UNKNOWN'` y `message` genérico; nunca lanza (FR-001, FR-002; `data-model.md` → ApiError).
- [X] T004 [P] [US1] Crear `packages/shared-catalog/src/lib/api-error-message.spec.ts` con la tabla completa de `contracts/api-error.md`, en el orden de evaluación documentado: `VARIANT_NOT_FOUND`, `OUT_OF_STOCK`, `status 0`, `>= 500`, `404` otro code, `409` otro code (p. ej. `CART_EMPTY`), resto (400/413). Comprobar el texto exacto en inglés y que `message` del backend nunca aparece.
- [X] T005 [P] [US1] Crear `packages/shared-catalog/src/lib/http-error.interceptor.spec.ts` (no existe hoy) con `HttpTestingController`: ante 404 `VARIANT_NOT_FOUND` y 409 `OUT_OF_STOCK` el observable falla con `instanceof ApiError` conservando `status`, `code`, `traceId`; ante 502 con HTML y fallo de red falla con `ApiError` de valores por defecto; las respuestas OK pasan sin cambios.
- [X] T006 [P] [US1] Crear `packages/ts-design-system/src/lib/alert/alert.component.spec.ts` (`ds-alert`, `contracts/ds-alert.md`): `role="alert"` con `severity='error'` y `role="status"` con `info`/`warning`; muestra `message`; muestra `Reference: <traceId>` solo si existe; el cierre es un `<button type="button" aria-label="Dismiss">` nativo y enfocable (sin `tabindex="-1"`): `button.focus()` lo deja en `document.activeElement` y su clic emite `dismissed` (Enter/Espacio lo activan de forma nativa; jsdom no traduce teclas a clic, así que se afirma que es un botón nativo y no un `div`); `keydown.escape` con el foco dentro del aviso emite `dismissed` y otra tecla (p. ej. `a`) no; el significado no depende solo del color (texto/icono "Error"); el `message` se enlaza como texto (un `<b>` en el mensaje no se renderiza como HTML).
- [X] T007 [P] [US1] Crear `packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts` (hoy decide tiene 0 tests): disponibilidad `loading` → botón deshabilitado; `error` → deshabilitado y texto "Availability unavailable"; `stock === 0` → deshabilitado y texto "Out of stock"; `stock > 0` con variante → habilitado; añadir con `CartService` simulado que lanza `ApiError` 404 `VARIANT_NOT_FOUND` y 409 `OUT_OF_STOCK` → `ds-alert` con el texto específico y `traceId`, y el carrito no cambia (opción A, spec Clarificaciones); cerrar el aviso lo limpia (US1 esc. 1, 2, 4, 6, 7, 8).
- [X] T008 [P] [US1] Crear `packages/mfe-checkout/src/page/checkout/checkout.component.spec.ts`: `placeOrder` falla con 404 `VARIANT_NOT_FOUND`, 409 `OUT_OF_STOCK`, 500 y red caída → `ds-alert` con el texto correspondiente y `traceId`; el pedido no se confirma, no navega a "thanks" y el carrito queda intacto (regresión FR-006; US1 esc. 3, 4, 5); un nuevo intento correcto limpia el aviso.
- [X] T009 [P] [US1] Crear `packages/mfe-checkout/src/page/cart/cart.component.spec.ts`: con un `CartService` simulado cuyo `loadCart()` falla con `ApiError` (5xx/red): se muestra `ds-alert` con el mensaje genérico **y** las líneas del carrito local siguen visibles (aviso no bloqueante); si falla una modificación: aviso y carrito sin cambios (FR-005, SC-002).
- [X] T010 [P] [US1] Ampliar `packages/mfe-explore/src/page/stores/stores.component.spec.ts`: fallo al cargar tiendas (5xx y red caída) → `ds-alert` con mensaje genérico en lugar de lista vacía (FR-005). Verificar antes que el spec existente sigue verde.
- [ ] T011 [P] [US1] Crear `packages/mfe-checkout/src/app/remote-entry/entry.component.spec.ts` para el checkout duplicado (raíz del arranque suelto): un fallo de `placeOrder` produce aviso (mínimo para que el duplicado no pierda errores, ver Complexity Tracking del plan). **APLAZADA a F3 (2026-12-30), decisión del usuario 2026-12-18**: su `placeOrder` no llama al backend (solo `clearCart()` y navega), no hay error que mostrar; se resuelve al unificar o borrar el duplicado (fila en `TESTING.md`).

- [X] T012 [US1] Ampliar `packages/shared-catalog/src/lib/cart.service.spec.ts` (rojo, C1): si `GET /cart` falla (500, `status 0`/red, cuerpo no JSON), `loadCart()` deja en `cart()` el carrito local hidratado y **después** emite error con un `ApiError` (`instanceof`, `status`, `code`, `traceId`); con `GET /cart` correcto no hay error; `addToCart`/`removeFromCart` no cambian (siguen en `localStorage`, H1). Regresión: hoy el error se traga con `catchError(() => of(null))`.

### Implementación

- [X] T013 [US1] Crear `packages/shared-catalog/src/lib/api-error.ts`: `class ApiError { status; code; message; details?; traceId? }`, `parseApiError(body: unknown, headers?)` total (nunca lanza) y `toApiError(err: unknown): ApiError` (acepta `HttpErrorResponse`, `ApiError`, cualquier otra cosa). `code: 'UNKNOWN'` es valor propio del front. Hace pasar T003.
- [X] T014 [US1] Crear `packages/shared-catalog/src/lib/api-error-message.ts`: `apiErrorMessage(err: ApiError): string` pura, con la tabla fija de `contracts/api-error.md` (textos exactos, orden de evaluación). Hace pasar T004.
- [X] T015 [US1] Modificar `packages/shared-catalog/src/lib/http-error.interceptor.ts`: mantener el `console.error` sin datos sensibles y relanzar `throwError(() => toApiError(err))` en lugar de `new Error(texto)`. Hace pasar T005.
- [X] T016 [US1] Exportar `ApiError`, `parseApiError`, `toApiError` y `apiErrorMessage` desde `packages/shared-catalog/src/index.ts`.
- [X] T017 [US1] Modificar `loadCart()` en `packages/shared-catalog/src/lib/cart.service.ts` (C1): sustituir `catchError(() => of(null))` por un manejo que, ante fallo del `GET`, hidrata y fija `_cart` con el carrito local y luego relanza `throwError(() => toApiError(err))`; en éxito, igual que hoy. `hydrateCart`, `addToCart` y `removeFromCart` no se tocan. Localizar con `grep -rn "loadCart(" packages apps` todos los consumidores y añadir manejador de `error` donde falte (un error sin manejar no es aceptable). Hace pasar T012.
- [X] T018 [P] [US1] Crear `packages/ts-design-system/src/lib/alert/alert.component.{ts,html,scss}` (`selector: 'ds-alert'`, standalone, `ChangeDetectionStrategy.OnPush`, signals `input.required<string>()` `message`, `input<string>()` `traceId`, `input<'error'|'warning'|'info'>('error')` `severity`, `output<void>()` `dismissed`). Sin importar `shared-catalog`. Colores y espaciado con design tokens (no valores fijos). Hace pasar T006.
- [X] T019 [P] [US1] Crear la story `packages/ts-design-system/src/lib/alert/alert.component.stories.ts` (variantes error/warning/info, con y sin `traceId`), siguiendo `button.component.stories.ts`.
- [X] T020 [US1] Exportar `ds-alert` (`AlertComponent`) desde `packages/ts-design-system/src/index.ts`.
- [X] T021 [US1] Modificar `packages/mfe-decide/src/app/remote-entry/entry.component.ts` y `.html`: `inventory` pasa a `signal<{kind:'loading'}|{kind:'error'}|{kind:'ready';stock:number}>` (`data-model.md` → Availability); `error: signal<ApiError|null>`; botón "Add to basket" deshabilitado salvo `ready` con `stock > 0` y variante elegida; textos "Out of stock" / "Availability unavailable"; captura el error de añadir con `toApiError` y lo muestra con `<ds-alert [message]="apiErrorMessage(err)" [traceId]="err.traceId" (dismissed)="error.set(null)">`; el carrito no se toca si falla. No añadir endpoints nuevos. Hace pasar T007.
- [X] T022 [US1] Modificar `packages/mfe-checkout/src/page/checkout/checkout.component.{ts,html}`: signal `error`, captura el fallo de `placeOrder` (y de la carga de tiendas/carrito de la página), muestra `ds-alert`, no navega ni vacía el carrito si falla, limpia el aviso en el siguiente éxito. Hace pasar T008. *(Mismo archivo `.html` que T051/T052 de US3: ver Dependencias.)*
- [X] T023 [US1] Modificar `packages/mfe-checkout/src/page/cart/cart.component.{ts,html}`: signal `error` y `ds-alert` para fallos de carga/modificación; el `error` de `loadCart()` no oculta contenido: el aviso se muestra encima y la lista local se sigue renderizando. Hace pasar T009.
- [X] T024 [US1] Modificar `packages/mfe-explore/src/page/stores/stores.component.{ts,html}`: signal `error` y `ds-alert` en el `error` del observable de tiendas. Hace pasar T010.
- [ ] T025 [US1] Modificar `packages/mfe-checkout/src/app/remote-entry/entry.component.{ts,html}` con el mínimo equivalente al de T022 (aviso en fallo de `placeOrder`). Hace pasar T011. No unificar con `page/checkout` (fuera de alcance, fila existente en `TESTING.md`).
- [X] T026 [US1] Después de T017, corregir en `packages/shared-catalog/src/lib/cart.service.ts` los comentarios que dicen `tractor_session` por `ts_session` (H4 del plan, contrato `docs/api-contract.md`). Este task toca **solo comentarios**: su `git diff` no debe contener cambios de código (la lógica de `loadCart` va en T017).

### Cierre de la historia

- [X] T027 [US1] Ejecutar `pnpm nx test shared-catalog ts-design-system mfe_decide mfe_checkout mfe_explore` y `pnpm nx run-many -t lint -p shared-catalog ts-design-system mfe_decide mfe_checkout mfe_explore`; todo verde. Decir qué se puede ver: los specs de T003–T011 y T012 y la story `ds-alert` (`pnpm nx storybook ts-design-system`).
- [X] T028 [US1] Registrar en `TESTING.md` (filas con fecha, tabla de deuda): FR-009 aplazado a F3 (2026-12-30; la tarjeta `ds-product-card` no tiene botón y el listado no trae stock) y el 404/409 real de `POST /cart/items` que llega con F3 (H1). Anotar en `docs/cumplimiento-guia.md` lo mismo y que "errores visibles" queda cumplido para `POST /orders`. Actualizar el contador de tests de la cabecera de `TESTING.md` con la cifra real tras T027.

**Checkpoint**: US1 entregable por sí sola (MVP). Commits sugeridos: `feat(shared-catalog): typed ApiError`, `feat(ds): add ds-alert`, `feat(mfe-*): show API errors`.

---

## Phase 4: User Story 2 — URL de API por entorno (P2)

**Goal**: las 4 apps toman la URL del backend de `environment*.ts` (build-time, ADR 0004) mediante `API_BASE_URL`; 0 URLs fijas en `shared-catalog`; fallo visible si es inválida/vacía.

**Independent Test**: cambiar `apiBaseUrl` en los 4 `environment.ts` y recargar redirige todas las peticiones; `grep -rn "localhost:5271" packages/shared-catalog/src` sin resultados; `pnpm nx run-many -t build --configuration=production` compila y la app de producción muestra el error de arranque (URL vacía).

### Tests primero (deben fallar)

- [X] T029 [P] [US2] Crear `packages/shared-catalog/src/lib/api-base-url.spec.ts` para `API_BASE_URL`/`provideApiBaseUrl`: URL `http`/`https` válida; quita `/` final; URL vacía lanza `Error` claro; no absoluta (`/api`, `localhost:5271`) lanza; esquema no `http(s)` (`javascript:`, `ftp:`) lanza; con credenciales (`http://user:pass@host`) lanza; inyectar `API_BASE_URL` sin provider lanza (token sin `factory`).
- [X] T030 [P] [US2] Crear `packages/shared-catalog/src/lib/tokens.spec.ts`: con `provideApiBaseUrl('https://api.example.test/')`, `CATALOG_API_URL`, `INVENTORY_API_URL`, `CART_API_URL`, `ORDER_API_URL` valen `https://api.example.test/api/v1/catalog|inventory|cart|orders`; sin provider, inyectarlos lanza.
- [X] T031 [P] [US2] Crear `packages/shared-catalog/src/lib/environments-consistency.spec.ts`: lee (con `fs` de Node, ruta relativa a la raíz del workspace) los 8 ficheros `environment.ts`/`environment.prod.ts` de `apps/shell`, `packages/mfe-explore`, `packages/mfe-decide`, `packages/mfe-checkout` y exige el mismo `apiBaseUrl` por entorno y que ningún `environment` contenga claves tipo secreto (`password|secret|token|key`). Falla hasta que existan (FR-012, FR-014).
- [X] T032 [P] [US2] Crear `packages/shared-catalog/src/lib/boot-error.spec.ts` para `showBootError(err: unknown, doc: Document = document)` (A1): añade al `body` un elemento con el `message` del error como **texto plano** (`textContent`; un `message` con `<img onerror=…>` no crea nodos), llama a `console.error`, es idempotente (dos llamadas no duplican el aviso) y no lanza con `undefined` o un valor que no es `Error`.

### Implementación

- [X] T033 [US2] Crear `packages/shared-catalog/src/lib/api-base-url.ts`: `API_BASE_URL = new InjectionToken<string>('API_BASE_URL')` sin `factory`, y `provideApiBaseUrl(url: string): Provider[]` con las validaciones de T029 (usar `new URL()`, comprobar `protocol`, `username`, `password`; quitar `/` final). Hace pasar T029.
- [X] T034 [P] [US2] Crear `packages/shared-catalog/src/lib/testing/provide-test-api-base-url.spec.ts` (C2): `provideTestApiBaseUrl()` hace que los 4 tokens resuelvan a `http://api.test/api/v1/catalog|inventory|cart|orders`, y acepta una URL opcional.
- [X] T035 [US2] Crear `packages/shared-catalog/src/lib/testing/provide-test-api-base-url.ts`: `provideTestApiBaseUrl(url = 'http://api.test'): Provider[]` que delega en `provideApiBaseUrl`; exportarlo desde `packages/shared-catalog/src/index.ts` con comentario "solo para tests". Hace pasar T034. Depende de T033.
- [X] T036 [P] [US2] Crear `packages/shared-catalog/src/lib/boot-error.ts` (A1): `showBootError(err, doc = document)` escribe el aviso con `textContent` (nunca `innerHTML`), hace `console.error` y es idempotente; exportarla desde `packages/shared-catalog/src/index.ts`. Hace pasar T032.
- [X] T037 [US2] Modificar `packages/shared-catalog/src/lib/tokens.ts`: eliminar `BACKEND_BASE = 'http://localhost:5271'`; los 4 tokens (`providedIn: 'root'`) derivan con `inject(API_BASE_URL)` → `${base}/api/v1/catalog|inventory|cart|orders`. Exportar `API_BASE_URL`/`provideApiBaseUrl` desde `packages/shared-catalog/src/index.ts`. Hace pasar T030. **Criterio de fin (C2)**: T037 no se da por terminada hasta completar T038 y que `pnpm nx run-many -t test` esté verde en los 6 proyectos (`shared-catalog`, `ts-design-system`, `mfe_explore`, `mfe_decide`, `mfe_checkout`, `shell`).
- [X] T038 [US2] (parte de T037) Localizar los specs que inyectan servicios reales o tokens sin proveerlos: `grep -rlE "CatalogService|CartService|ProductService|_API_URL|provideHttpClient\(\)" packages apps --include=*.spec.ts` (hoy: `packages/mfe-explore/src/components/footer/footer.component.spec.ts`, `packages/mfe-explore/src/page/{home,machines,recomendations,stores}/*.spec.ts`, `packages/shared-catalog/src/lib/shared-catalog.spec.ts`, más los que añadan T007–T011 si usan servicios reales) y añadir `provideTestApiBaseUrl()` a sus `providers`. No dar valores por defecto a `API_BASE_URL` para evitarlo.
- [X] T039 [US2] Ampliar `packages/shared-catalog/src/lib/cart.service.spec.ts` (C4, guarda de regresión; hoy ya debería pasar): en **cada** test que espere una petición HTTP (`loadCart` → `GET /cart`, `placeOrder` → `POST /orders` y cualquier otro método con petición) afirmar `req.request.withCredentials === true`; añadir un test con `provideTestApiBaseUrl()` que compruebe las URLs `http://api.test/api/v1/cart` y `/orders`. Debe seguir verde tras T037.
- [X] T040 [P] [US2] Crear `apps/shell/src/environments/environment.ts` (`production: false`, `apiBaseUrl: 'http://localhost:5271'`) y `environment.prod.ts` (`production: true`, `apiBaseUrl: ''` con comentario `C6: URL del backend de producción [NEEDS CLARIFICATION]`).
- [X] T041 [P] [US2] Crear los mismos dos ficheros en `packages/mfe-explore/src/environments/`.
- [X] T042 [P] [US2] Crear los mismos dos ficheros en `packages/mfe-decide/src/environments/`.
- [X] T043 [P] [US2] Crear los mismos dos ficheros en `packages/mfe-checkout/src/environments/`. (T040–T043 hacen pasar T031.)
- [X] T044 [US2] Añadir `fileReplacements` (`environment.ts` → `environment.prod.ts`) solo en `configurations.production` del target `build` de `apps/shell/project.json`, `packages/mfe-explore/project.json`, `packages/mfe-decide/project.json` y `packages/mfe-checkout/project.json`; `development` y `serve` siguen con `environment.ts`. **Criterio de aceptación (A2)**: tras `pnpm nx build shell --configuration=production` el bundle usa `environment.prod.ts`: `grep -rl "localhost:5271" <outputPath del build en project.json>` no devuelve nada (el valor de producción es `''`), y tras `--configuration=development` sí aparece; repetir para los 3 MFEs. Si el executor rechaza `fileReplacements`, detenerse y avisar.
- [X] T045 [US2] Añadir `provideApiBaseUrl(environment.apiBaseUrl)` a `providers` en `apps/shell/src/app/app.config.ts`, `packages/mfe-explore/src/app/app.config.ts`, `packages/mfe-decide/src/app/app.config.ts` y `packages/mfe-checkout/src/app/app.config.ts` (dentro del shell los remotes usan el injector del shell; el de los MFEs solo cuenta en arranque suelto).
- [X] T046 [US2] Modificar `main.ts` de `apps/shell`, `packages/mfe-explore`, `packages/mfe-decide` y `packages/mfe-checkout` (A1): `import('./bootstrap').catch((err) => import('@the-tractor-store/shared-catalog').then((m) => m.showBootError(err)).catch(() => console.error(err)))`. El import de `shared-catalog` es **dinámico** a propósito: uno estático en `main.ts` consumiría el módulo compartido antes de que Module Federation inicialice el scope (error "Shared module is not available for eager consumption"); el `catch` final cubre que falle el propio `shared-catalog`. Verificar en navegador con `apiBaseUrl: ''` que aparece el aviso. Hace pasar T032. **Desviación (2026-12-18)**: `@nx/enforce-module-boundaries` prohíbe imports estáticos de una lib que otro archivo del proyecto importa de forma dinámica (29 errores), así que `main.ts` importa dinámicamente `./boot-error` (archivo local por app que reexporta `showBootError`) en lugar de `shared-catalog`. Mismo efecto en runtime; verificado en Chrome (aviso visible con `apiBaseUrl: ''`). `boot-error.ts` y `src/environments/**` se excluyen de la cobertura (como `main.ts`).
- [X] T047 [US2] Comprobar que no queda ninguna URL de backend fija: `grep -rn "localhost:5271" packages apps --include=*.ts` solo debe aparecer en los `environment.ts` (y specs que lo necesiten); `grep -rn "BACKEND_BASE" packages apps` sin resultados (FR-011, SC-004).
- [X] T048 [P] [US2] Actualizar la línea "URL del backend" de `CLAUDE.md` (hoy "tokens ... `http://localhost:5271` fija") para reflejar `environment*.ts` + `API_BASE_URL` (ADR 0004), y `docs/cumplimiento-guia.md` (C6 parcial: URL del backend por entorno hecha; falta la URL real de producción y las de los remotes).
- [X] T049 [P] [US2] Añadir en `TESTING.md` fila con fecha: URLs de los remotes en producción (`apps/shell/webpack.prod.config.ts`) y valor real de `apiBaseUrl` de producción → C6, 2026-12-30 (por confirmar) (H7).
- [X] T050 [US2] Verificar: `pnpm nx test shared-catalog`, `pnpm nx run-many -t build --configuration=production` (compila), y servir en local (`pnpm nx run-many -t serve --projects="shell,mfe_explore,mfe_decide,mfe_checkout"`, `http://localhost:4200`) comprobando en DevTools > Network que las peticiones van a `apiBaseUrl`. Reportar solo lo realmente ejecutado.

**Checkpoint**: US2 completa e independiente de US1/US3 (salvo `tokens.ts`; ver Dependencias).

---

## Phase 5: User Story 3 — Lint sin deuda (P3)

**Goal**: las 6 reglas de `eslint.debt.mjs` se cumplen (25 avisos → 0), el archivo queda sin reglas, plantillas operables con teclado y con etiquetas asociadas, sin romper el contrato entre MFEs.

**Independent Test**: `pnpm nx run-many -t lint` sin avisos de las 6 reglas con `eslint.debt.mjs` vacío; `test` y `build` de los 4 proyectos verdes.

**Regla de orden (C3)**: T051–T055 MUST ejecutarse y **fallar** (anotar la salida roja) antes de empezar T056–T059. Los specs de US1 (T007, T008, T011) no afirman el selector viejo ni ids/labels (ver reglas transversales), de modo que los renombres de US3 no los rompen.

### Tests primero (deben fallar)

- [X] T051 [P] [US3] Crear `packages/mfe-explore/src/app/remote-entry/entry.component.spec.ts`: el `selector` del componente es `app-mfe-explore-entry` y `packages/mfe-explore/src/index.html` contiene ese selector (contrato "selector ⇄ index.html", research §3). Debe fallar antes de T056.
- [X] T052 [P] [US3] Añadir el mismo tipo de comprobación (selector `app-mfe-decide-entry` ⇄ `packages/mfe-decide/src/index.html`) al spec `packages/mfe-decide/src/app/remote-entry/entry.component.spec.ts` (creado en T007) y (selector `app-mfe-checkout-entry` ⇄ `packages/mfe-checkout/src/index.html`) al de T011.
- [X] T053 [P] [US3] Ampliar `packages/ts-design-system/src/lib/checkout-store/checkout-store.component.spec.ts`: los outputs se llaman `storeSelected` y `dismissed` (no `select`/`close`); pulsar una tienda emite `storeSelected`, cerrar emite `dismissed`; el elemento de tienda es un `<button type="button">`.
- [X] T054 [P] [US3] Ampliar los specs de T008 (`checkout.component.spec.ts`) y T011 (`remote-entry/entry.component.spec.ts`) con a11y de plantilla: cada campo de formulario tiene `<label for>` + `id` único (incluidos los `extraPickups` con `$index`) o label envolvente; el overlay de tiendas tiene `role="dialog"` y `aria-modal="true"`, se cierra con Escape y sus ítems son `<button>` (SC-007, FR-018).
- [X] T055 [P] [US3] Ampliar el spec de T007 (`mfe-decide`): el grupo "Select Variant" usa `role="group"` con `aria-labelledby` (no `<label>` sin control) y, ante un error al cargar recomendaciones, `recommendations` queda `[]` sin lanzar (regresión de la función vacía).

### Implementación

- [X] T056 [P] [US3] Renombrar selectores (regla `component-selector`) y actualizar el `index.html` propio: `packages/mfe-explore/src/app/remote-entry/entry.component.ts` + `packages/mfe-explore/src/index.html`; `packages/mfe-decide/src/app/remote-entry/entry.component.ts` + `packages/mfe-decide/src/index.html`; `packages/mfe-checkout/src/app/remote-entry/entry.component.ts` + `packages/mfe-checkout/src/index.html` (filas 1–3 de `contracts/lint-debt-inventory.md`) (el componente de checkout se conserva). Hace pasar T051/T052 (no empezar sin su rojo previo).
- [X] T057 [P] [US3] En `packages/ts-design-system/src/lib/checkout-store/checkout-store.component.{ts,html}`: outputs `select` → `storeSelected`, `close` → `dismissed`; ítems como `<button type="button">`; `role="dialog"`/`aria-modal`; `(keydown.escape)`. Confirmar antes con `grep -rn "ds-checkout-store\|checkout-store" packages apps` que no hay consumidores. Hace pasar T053.
- [X] T058 [US3] En `packages/mfe-decide/src/app/remote-entry/entry.component.ts` (callback `error` de recomendaciones, fila 6 del inventario) sustituir `error: () => {}` por `error: () => this.recommendations.set([])`; en `entry.component.html` (`<label>` de "Select Variant", fila 7) cambiar el `<label>` de "Select Variant" por `<span id="…">` + `role="group" aria-labelledby`. Hace pasar T055. *(Mismos archivos que T021: ejecutar después.)*
- [X] T059 [US3] En `packages/mfe-checkout/src/page/checkout/checkout.component.html` (filas 18–25 del inventario) y `packages/mfe-checkout/src/app/remote-entry/entry.component.html` (filas 8–17), es decir, todo `<label>` sin control y todo elemento con `(click)` sin teclado/foco: `for`/`id` únicos por campo, overlay con `role="dialog" aria-modal="true"` y `(keydown.escape)`, backdrop sin `click` en `div` (o `<button>` de cierre) y tiendas como `<button type="button">`. Sin cambiar el comportamiento visible (estilos equivalentes en los `.scss`). Hace pasar T054 (no empezar sin su rojo previo). *(Mismos archivos que T022/T025: ejecutar después.)*
- [X] T060 [US3] Vaciar `eslint.debt.mjs` (dejar la exportación válida sin reglas; solo se quitan reglas). Ejecutar `pnpm nx run-many -t lint --skip-nx-cache`: 0 avisos de las 6 reglas y `@nx/enforce-module-boundaries` en verde. Si aparece un aviso nuevo en un archivo tocado, corregirlo; no reañadir reglas.
- [X] T061 [US3] Repetir la verificación de contrato entre MFEs: `grep -rnE "app-mfe[_-]|ds-checkout-store|checkout-store" packages apps --include=*.html --include=*.ts` solo muestra los usos del inventario (`contracts/lint-debt-inventory.md`).
- [X] T062 [P] [US3] Actualizar `TESTING.md` (quitar la deuda de las 6 reglas, estado de `eslint.debt.mjs`) y `docs/cumplimiento-guia.md` con la fecha de hoy.
- [X] T063 [US3] Prueba manual de teclado (SC-007, quickstart §5): en `/mfe_checkout/checkout`, Tab hasta "Choose a store", Enter abre el modal, Escape lo cierra, cada tienda es un botón. Reportar solo lo observado.

**Checkpoint**: las tres historias completas.

---

## Phase 6: Polish & Cross-Cutting

- [X] T064 Ejecutar la calidad completa del quickstart §1: `pnpm nx run-many -t lint`, `pnpm nx run-many -t test --configuration=ci`, `pnpm nx run-many -t build --configuration=production`; comparar la cobertura por proyecto con la línea base de T001 (FR-021, SC-006). Si algún proyecto baja, añadir tests antes de seguir.
- [X] T065 [P] Actualizar la tabla de cobertura y el número de tests en `TESTING.md` con las cifras medidas en T064 (no estimadas).
- [X] T066 [P] Revisión de seguridad rápida de lo añadido: sin `innerHTML`/`bypassSecurityTrust*` en `ds-alert` ni `main.ts`; sin secretos en `environment*.ts`; `withCredentials` y `/api/v1` conservados (`grep`).
- [X] T067 Revisar `git diff --stat` completo contra la spec (cada FR cubierto por al menos un test) y proponer los commits al usuario. Sin `git push`; el siguiente paso del flujo es `/speckit-analyze`, luego `/speckit-implement`, `/review-spec`, `/pr`, `/log-practica`.

---

## Dependencies & Execution Order

- **Phase 1** → **Phase 3/4/5**. No hay Foundational real: las tres historias son independientes en lógica.
- **Archivos compartidos entre historias (ejecutar en este orden si se hacen en secuencia o en el mismo PR)**:
  - `packages/mfe-decide/src/app/remote-entry/entry.component.{ts,html}`: T021 (US1) → T058 (US3).
  - `packages/mfe-checkout/src/page/checkout/checkout.component.html` y `remote-entry/entry.component.{ts,html}`: T022/T025 (US1) → T056/T059 (US3).
  - `packages/mfe-decide/.../entry.component.spec.ts` y `mfe-checkout/.../remote-entry/entry.component.spec.ts`: creados en T007/T011 (US1), ampliados en T052/T054/T055 (US3).
  - `packages/shared-catalog/src/index.ts`: T016 (US1), T035, T036 y T037 (US2): ediciones distintas, hacerlas secuencialmente.
  - `packages/shared-catalog/src/lib/cart.service.ts`: T017 → T026 (US1). `cart.service.spec.ts`: T012 (US1) → T039 (US2).
  - Orden de US3 (C3): T051–T055 en rojo antes de T056–T059.
  - C2: T033 → T034/T035 → T037 → T038 (T037 no termina hasta `nx run-many -t test` verde en los 6 proyectos).
- Dentro de cada historia: tests (rojo) → implementación (verde) → verificación.
- US1 es el MVP; US2 y US3 pueden hacerse en cualquier orden después (recomendado P2 → P3 por prioridad de la spec).

## Parallel Opportunities

- **US1**: T003, T004, T005, T006, T007, T008, T009, T010, T011 (specs en archivos distintos) en paralelo; luego T018/T019 en paralelo con T013–T016 y T017 (T026 va después de T017).
- **US2**: T029–T032 en paralelo; T040–T043 (un par de `environment` por app) en paralelo; T048/T049 en paralelo.
- **US3**: T051–T055 en paralelo; T056 y T057 en paralelo.
- Ejemplo US1: `pnpm nx test shared-catalog` (T003–T005) mientras se escribe `ds-alert` (T006/T018) en `ts-design-system`.

## Implementation Strategy

- **MVP**: Phase 1 + US1 (T001–T028): errores visibles. Es deployable por sí sola.
- **Incremental**: US2 (T029–T050) y luego US3 (T051–T063); cada una cierra con su checkpoint verde. Un commit por grupo lógico (conventional commits, inglés).
- **Riesgos señalados**: (1) `fileReplacements` no está en uso hoy en los 4 `build`; T044 lo valida con un build real. (2) `apiBaseUrl` de producción vacío es intencional hasta C6 `[NEEDS CLARIFICATION]`: el build compila pero la app muestra el error de arranque. (3) Un binding a un output renombrado no falla en compilación (se trata como evento DOM): por eso T051–T053 y T061.
- Este documento es un borrador generado: revísalo con `/speckit-analyze` antes de implementar.
