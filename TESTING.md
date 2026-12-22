# Testing

Estado a 2026-12-20 (F3, spec 003; antes F2, spec 002, 2026-12-18; la F0 fue el PR #2). Las cifras salen de `nx run-many -t test --configuration=ci`
tras limitar la cobertura a código fuente (`collectCoverageFrom` en `jest.preset.js`).

## Tipos de test

| Tipo | Herramienta | Dónde | Estado |
|---|---|---|---|
| Unitario / componente | Jest 29 + jest-preset-angular | `*.spec.ts` junto al código | 307 tests en los 6 proyectos (medido 2026-12-22, tras los hallazgos de prueba manual de la spec 003) |
| Visual / componentes aislados | Storybook 10 | `packages/ts-design-system` | 2 stories (`button`, `alert`); sin Chromatic |
| E2E | Playwright | `packages/mfe-*-e2e` | Solo la plantilla de Nx; sin flujos reales |
| Mock de API | MSW | — | No instalado (pendiente) |
| Límites de arquitectura | `@nx/enforce-module-boundaries` | `eslint.config.mjs` | Activo vía `nx lint` |

## Comandos

```bash
pnpm install --frozen-lockfile                      # Node de .nvmrc, pnpm de packageManager
pnpm nx run-many -t lint                            # lint + límites de módulos
pnpm nx run-many -t test                            # unitarios
pnpm nx run-many -t test --configuration=ci         # con cobertura (lcov + resumen)
pnpm nx test shared-catalog --watch                 # un proyecto en modo watch
pnpm nx run-many -t build --configuration=production
pnpm nx affected -t lint test build                 # lo mismo que corre la CI en PR
```

Los informes quedan en `coverage/<proyecto>/lcov.info` (ignorado por git).

## Cobertura actual

Medida el 2026-12-22 con `pnpm nx run-many -t test --configuration=ci --skip-nx-cache` (spec 003, tras la review del PR #10 y la rama rebasada sobre la 002). La columna «Antes» es la medida tras la F2 (2026-12-19); la línea base de la 003, medida al empezar, fue 79,7 % (572 de 717; la cifra 79,8 % de la F2 redondea distinto).

| Proyecto | Líneas (antes → ahora) | Ramas (antes → ahora) | Tests (antes → ahora) |
|---|---|---|---|
| shared-catalog | 89,3 % → **91,4 %** (191 de 209) | 74,2 % → **93,0 %** (107 de 115) | 99 → 159 |
| shell | 91,3 % → **93,5 %** (43 de 46) | 100 % (0 ramas) | 9 → 15 |
| ts-design-system | 72,7 % → **90,5 %** (57 de 63) | 58,3 % → **100 %** (11 de 11) | 19 → 17 |
| mfe-explore | 78,7 % → **87,9 %** (94 de 107) | 50,0 % → **71,4 %** (10 de 14) | 14 → 20 |
| mfe-decide | 73,1 % → **86,2 %** (100 de 116) | 72,4 % → **86,9 %** (53 de 61) | 13 → 32 |
| mfe-checkout | 72,5 % → **95,3 %** (142 de 149) | 67,2 % → **80,3 %** (57 de 71) | 32 → 64 |
| **Agregado (lcov, 6 proyectos)** | 79,8 % (572 de 717) → **90,9 %** (627 de 690) | 70,5 % (170 de 241) → **87,5 %** (238 de 272) | 186 → **307** |

Ningún proyecto baja respecto a la línea base y todos superan el 80 % de líneas. `ts-design-system` sube porque se retiró el output de añadir de `ds-product-card` (con sus tests, ver spec 003 T052) y se añadieron tests de la tarjeta y de `registerCustomElements`; sus tests bajan de 22 a 17 porque la review 003 #9 eliminó `ds-checkout-store` (sin consumidores) con sus 5 tests.
**Cómo leer el salto:** una parte es mejora real (tests nuevos de `CartService`, guard, `thanks`, checkout, explore y decide) y otra es efecto de medida: se borró el checkout duplicado (poco cubierto) y los `main.spec.ts` ejecutan `bootstrap.ts`, `app.config.ts` y las rutas de cada app, que ahora cuentan como cubiertas. `shared-catalog` bajó a 88,9 % al reescribir `CartService` (se borró código que estaba cubierto) y se recuperó con tests de `CatalogService.getHome` y de la cabecera `X-Trace-Id`.

## Pruebas manuales de la spec 003 (2026-12-20)

Chrome real con Playwright (`channel: 'chrome'`) contra el backend dev en `http://localhost:5271` (no se paró ni se tocó su configuración); shell y remotes con `nx serve` (el arranque suelto en `:4203`). «Servidor caído» se simuló bloqueando las peticiones en el navegador. Los datos de prueba (sesiones, carritos y 4 pedidos en total) quedaron en el backend dev. Guion: `specs/003-carrito-servidor-checkout/evidencia/manual-checks.cjs` (se volvió a ejecutar desde esa ruta: 13 PASS y Q7 como limitación).

| Caso | Resultado | Evidencia |
|---|---|---|
| Q1 Precio real | **PASS** | Línea «Unit price $5,000.00» (no 4000); servidor `price=5000`; total `$6,050.00` |
| Q2 Persistencia | **PASS** | Recarga y otra pestaña: misma línea, contador 1, `localStorage=[]`; la clave `tractor_cart` sembrada se borra |
| Q3 Quitar | **PASS** | 3 → 2 líneas (`DELETE` 200); total mostrado = total del servidor |
| Q4 Sesión nueva | **PASS** (criterio ajustado) | 1 cookie y 1 `Set-Cookie`, vacío sin error. Criterio: «una sola sesión (un `Set-Cookie`); los `GET /cart` que coinciden en vuelo se comparten; la página de carrito refresca al entrar a propósito»; se observan 2 `GET /cart` en `/mfe_checkout…` (encabezado + refresco de la página) y 1 en explore y decide |
| Q5 Pedido | **PASS** | Recibo `$6,050.00` = total visto; `POST /orders` → `DELETE` por línea; servidor y contador a 0; sin aviso de vaciado incompleto |
| Q6 404/409 al añadir | **PASS** (en decide) | 409 real (`CL-01-GY`, stock 0) y 404 real (`NOPE-00-XX`): `ds-alert` con `Reference: <traceId>`, contador intacto, ✕ cierra, un añadido correcto lo quita. El listado de explore no añade (0 botones, esperado según la guía) |
| Q7 Límite | **Limitación de los datos dev** | Stock máx. 10 acumulado (la unidad 11 da 409) y 47 variantes: 99 unidades y 50 líneas no son alcanzables. Verificado con test unitario y con Q7b (UI con un 400 **simulado** → texto de límites, sin texto técnico): PASS |
| Q8 Servidor caído | **PASS** | Peticiones a `/api/v1/**` bloqueadas: estado vacío + un `ds-alert` «Cannot reach the server…», encabezado sin aviso, contador 0 |
| T035-1 Raíz suelta | **PASS** | `/` → `/mfe_checkout`, carrito visible |
| T035-2 Pedido suelto | **PASS** | `POST /orders` → recibo `$6,050.00`; `GET /orders/{id}` del backend: `total=6050`, `storeId=store-a` |
| T035-3 Backend inaccesible | **PASS** | Mismo `ds-alert`; sigue en `/checkout`; el servidor conserva la línea |
| T035-4 Modal con teclado | **PASS** | Foco dentro del diálogo, `aria-modal=true`, Escape cierra, el foco vuelve a «CHOOSE A STORE» |
| T035-5 Enlace a explore | **PASS** | `/mfe_explore/machines` → `/mfe_checkout` (limitación aceptada) |

### Repetición tras la review 003 #4 (2026-12-20)

El #4 cambió el cuerpo de `POST /orders` (solo `variantId` y `quantity` por línea), así que se repitieron contra el backend dev (`localhost:5271`, perfil dev) los casos que crean un pedido. Shell y remotes con `nx serve shell --devRemotes=…`; se pararon al terminar.

| Caso | Resultado | Evidencia |
|---|---|---|
| Q5 Pedido (guion, shell) | **PASS** | Total visto `$6,050.00` = total del recibo; `POST /orders` → `DELETE /cart/items/AU-07-YE`; servidor con 0 líneas, contador 0, sin aviso de vaciado incompleto |
| T035-2 Pedido suelto (guion, `:4203`) | **PASS** (con otro SKU) | `POST /orders` → recibo `$1,210.00`; `GET /orders/{id}` del backend: `total=1210`, `storeId=store-a`, mismo id |
| Comprobación aparte del 201 y del cuerpo (shell, 2 unidades de `AU-01-SI`) | **PASS** | `POST /orders` → **201** con `Location: /api/v1/orders/{id}`; cuerpo enviado `{"firstName":"Test","lastName":"Playwright","storeId":"store-a","items":[{"variantId":"AU-01-SI","quantity":2}]}`; `GET /orders/{id}` → 200 con `total=2420` y precio 1000 por unidad (lo pone el backend); carrito del servidor vacío después |

Notas:
- El guion original no comprueba el código 201 ni el cuerpo de la petición; esas dos cosas salen de la comprobación aparte (script de un solo uso, no versionado).
- La primera ejecución de T035-2 falló por datos, no por el cambio: `AU-07-YE` se quedó **sin stock** en el backend dev (Q5 consumió la última unidad; el stock es finito) y `POST /cart/items` daba 409 `OUT_OF_STOCK`. T035-2 se repitió con una copia del guion en la que el SKU es `AU-01-SI` (stock 10); el guion versionado sigue usando `AU-07-YE`, así que para volver a ejecutarlo hay que reponer el stock en el backend dev o cambiar el SKU.
- Los pedidos de prueba (2 del guion, 1 de la comprobación aparte) quedaron en el backend dev.

## Siguientes pasos de cobertura (propuesta, por confirmar)

El agregado (90,9 %) y los 6 proyectos superan el 80 % de líneas. Lo que queda:

1. **mfe-explore** (ramas al 71,4 %): la entrada y el listado con productos.
2. **mfe-decide** (ramas 86,9 %): recomendaciones con datos y carga del producto desde el resolver.
3. Instalar **MSW** y escribir E2E reales con Playwright (listar → detalle → carrito → checkout, y el flujo 404/409).
4. ~~Fijar `coverageThreshold`~~ **Hecho (2026-12-20):** `jest.preset.js` fija `coverageThreshold: { global: { lines: 80 } }`; como cada proyecto ejecuta Jest por separado, es un suelo del 80 % de líneas **por proyecto** (se aplica al recoger cobertura, p. ej. `--configuration=ci`; verificado: con `--coverageThreshold` en 99 el test de `mfe_decide` falla). Queda enlazar SonarCloud con `lcov.info` (ver C2 en `docs/cumplimiento-guia.md`).

## Reglas

- Un PR no baja la cobertura de los proyectos que toca.
- Los tests no llaman al backend real: usar `HttpTestingController` (unitarios) o MSW (E2E).
- Los `*.spec.ts`, las stories, `main.ts`, `bootstrap`, `boot-error.ts` y `src/environments/**` (configuración sin lógica) no cuentan para la cobertura.

## Deuda técnica con fecha

| Deuda (fechas sujetas a confirmación del mentor) | Bloque | Fecha objetivo |
|---|---|---|
| 5 avisos de lint `no-unused-vars` (3 en `shared-catalog`, 2 en `mfe-explore`; `no-explicit-any` ya está en 0; medido el 2026-12-20; `eslint.debt.mjs` sigue vacío) | F3 | 2026-12-30 (por confirmar) |
| `pnpm audit` bloqueante desde `high`, en un PR aparte (parche de la review del PR #2: `@nx/angular` a `devDependencies`, `@angular/*` a 19.2.25, 7 GHSA sin parche en la 19 y que no aplican al front en `auditConfig.ignoreGhsas`, step sin `continue-on-error`, y añadir el check `audit` al ruleset). Mover solo el tooling no basta: quedan 15 hallazgos (hoy 268) | F2 | 2026-12-23 |
| Subir Angular a ≥ 20.3.33 y vaciar la lista de GHSA ignorados | — | por confirmar |
| Aplicar la enmienda MINOR de la constitución que propone la [ADR 0005](docs/adr/0005-estado-del-carrito.md) (principio IV) | F3 | 2026-12-30 |
| **Vaciado del carrito del servidor tras `POST /orders`** línea a línea con `DELETE /cart/items/{sku}` (no atómico; N+1 peticiones; puede quedar a medias). Definitivo cuando el backend vacíe el carrito en la misma transacción: [JesusJs/the-tractor-store-backend-java#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20); entonces se quita el vaciado línea a línea de `CartService.placeOrder` y se actualiza `contracts/cart-service.md` | F3 / backend | 2026-12-30 |
| **Aviso intermitente de Jest «A worker process has failed to exit gracefully»** con `run-many -t test --configuration=ci`: no es de la spec 003, ya ocurría en `main` (50f84d7; 2 de 4 ejecuciones de `run-many` lo emitieron, 0 de 12 ejecuciones de un solo proyecto; en esta rama apareció en 1 de 6 ejecuciones de `run-many` sin caché), no aparece al ejecutar un proyecto solo y `--detectOpenHandles` no detectó nada en `shell`, `mfe_decide` ni `mfe_checkout`. Causa sin identificar; los tests pasan | — | 2026-12-30 |
| URLs de los remotes en producción (hoy en `apps/shell/webpack.prod.config.ts`, no en `environment`) y valor de `apiBaseUrl` de producción (`environment.prod.ts` vacío hasta entonces; ADR 0004) | C6 | 2026-12-30 (por confirmar) |
| Instalar MSW y escribir E2E reales con Playwright (paso 6 del plan) | — | 2026-12-30 |
| **CSRF / cookie de sesión (review 003 #5):** el front envía `POST`/`DELETE` con `withCredentials` y sin token anti-CSRF. Pedir al backend (repo `the-tractor-store-backend-java`) confirmar y documentar en `api-contract.md` `SameSite` (el contrato ya dice `Lax`), `Secure` en prod y una lista de orígenes CORS sin `*` con credenciales. Sin cambios en el front | F3 / backend | 2026-12-30 |
| **Valores fijos en vez de tokens de diseño (review 003 #8):** `cart.component.scss` (17 hex), `checkout.component.scss` (23), `thanks.component.scss` (15) y 4 `style=` inline en `mfe-decide/.../entry.component.html`, más `#c00` en `boot-error.ts`; casi todo es anterior a la 003. En esta spec solo se migró lo nuevo y lo barato (`font-size`, `font-weight`, radio y padding del diálogo). Faltan tokens para `opacity` y para varios colores usados | F5 | 2026-12-30 |
| Aviso de `build` del shell `NG8113` («ButtonComponent is not used within the template of RecommendationsComponent», `apps/shell/src/components/recommendations/recommendations.component.ts:10`): quitar el import no usado. No es de la 003 y no bloquea | F3 | 2026-12-30 |
| Alinear todos los `@nx/*` y `nx` a una misma versión (hoy 20.8.4 y 22.7.3 mezcladas; `nx migrate`; 6 peers sin cumplir) | — | 2026-12-30 |
