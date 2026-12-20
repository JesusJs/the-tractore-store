# Testing

Estado a 2026-12-20 (F3, spec 003; antes F2, spec 002, 2026-12-18; la F0 fue el PR #2). Las cifras salen de `nx run-many -t test --configuration=ci`
tras limitar la cobertura a código fuente (`collectCoverageFrom` en `jest.preset.js`).

## Tipos de test

| Tipo | Herramienta | Dónde | Estado |
|---|---|---|---|
| Unitario / componente | Jest 29 + jest-preset-angular | `*.spec.ts` junto al código | 263 tests en los 6 proyectos (medido 2026-12-20, spec 003) |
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

Medida el 2026-12-20 con `pnpm nx run-many -t test --configuration=ci --skip-nx-cache` (spec 003). La columna «Antes» es la medida tras la F2 (2026-12-19); la línea base de la 003, medida al empezar, fue 79,7 % (572 de 717; la cifra 79,8 % de la F2 redondea distinto).

| Proyecto | Líneas (antes → ahora) | Ramas (antes → ahora) | Tests (antes → ahora) |
|---|---|---|---|
| shared-catalog | 89,3 % → **90,9 %** (181 de 199) | 74,2 % → **92,5 %** (87 de 94) | 99 → 133 |
| shell | 91,3 % → **93,4 %** (43 de 46) | 100 % (0 ramas) | 9 → 15 |
| ts-design-system | 72,7 % → **72,7 %** (56 de 77) | 58,3 % → 58,3 % (7 de 12) | 19 → 19 |
| mfe-explore | 78,7 % → **85,9 %** (92 de 107) | 50,0 % → 50,0 % (5 de 10) | 14 → 23 |
| mfe-decide | 73,1 % → **81,7 %** (76 de 93) | 72,4 % → 72,4 % (21 de 29) | 13 → 17 |
| mfe-checkout | 72,5 % → **95,4 %** (147 de 154) | 67,2 % → **78,5 %** (55 de 70) | 32 → 56 |
| **Agregado (lcov, 6 proyectos)** | 79,8 % (572 de 717) → **88,0 %** (595 de 676) | 70,5 % (170 de 241) → **81,3 %** (175 de 215) | 186 → **263** |

Ningún proyecto baja respecto a la línea base. Solo `ts-design-system` queda por debajo del 80 % de líneas.
**Cómo leer el salto:** una parte es mejora real (tests nuevos de `CartService`, guard, `thanks`, checkout, explore y decide) y otra es efecto de medida: se borró el checkout duplicado (poco cubierto) y los `main.spec.ts` ejecutan `bootstrap.ts`, `app.config.ts` y las rutas de cada app, que ahora cuentan como cubiertas. `shared-catalog` bajó a 88,9 % al reescribir `CartService` (se borró código que estaba cubierto) y se recuperó con tests de `CatalogService.getHome` y de la cabecera `X-Trace-Id`.

## Plan para llegar al 80 % (objetivo propuesto: 2026-12-30, por confirmar)

El agregado ya supera el 80 % (88,0 %) y 5 de los 6 proyectos también. Lo que queda:

1. **ts-design-system** (72,7 %): ramas de `mini-cart`, `product-card` y `registerCustomElements`.
2. **mfe-explore** (ramas al 50 %): la entrada y el listado con productos.
3. **mfe-decide** (ramas 72,4 %): recomendaciones con datos y carga del producto desde el resolver.
4. Instalar **MSW** y escribir E2E reales con Playwright (listar → detalle → carrito → checkout, y el flujo 404/409).
5. Fijar `coverageThreshold` en `jest.preset.js` (global 80 % líneas; por proyecto, tras el punto 1) y
   enlazar SonarCloud con `lcov.info` (ver C2 en `docs/cumplimiento-guia.md`).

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
| Visto bueno del mentor a la [ADR 0005](docs/adr/0005-estado-del-carrito.md) (`CartService` compartido frente a `CartStore` + CustomEvents tipados) y, si lo da, aplicar la enmienda MINOR de la constitución | F3 | 2026-12-30 |
| **Vaciado del carrito del servidor tras `POST /orders`** línea a línea con `DELETE /cart/items/{sku}` (no atómico; N+1 peticiones; puede quedar a medias). Definitivo cuando el backend vacíe el carrito en la misma transacción: [JesusJs/the-tractor-store-backend-java#20](https://github.com/JesusJs/the-tractor-store-backend-java/issues/20); entonces se quita el vaciado línea a línea de `CartService.placeOrder` y se actualiza `contracts/cart-service.md` | F3 / backend | 2026-12-30 |
| **Pruebas manuales contra el backend real sin ejecutar** (no había backend en `localhost:5271` el 2026-12-20): T035 (arranque suelto de `mfe_checkout`) y T050 (Q1–Q8 de `specs/003-carrito-servidor-checkout/quickstart.md`) | F3 | 2026-12-30 |
| **Aviso intermitente de Jest «A worker process has failed to exit gracefully»** con `run-many -t test --configuration=ci`: no es de la spec 003, ya ocurría en `main` (50f84d7; 2 de 4 ejecuciones de `run-many` lo emitieron, 0 de 12 ejecuciones de un solo proyecto; en esta rama apareció en 1 de 6 ejecuciones de `run-many` sin caché), no aparece al ejecutar un proyecto solo y `--detectOpenHandles` no detectó nada en `shell`, `mfe_decide` ni `mfe_checkout`. Causa sin identificar; los tests pasan | — | 2026-12-30 |
| Botón "Add to basket" deshabilitado y texto "Out of stock" **antes** de pulsar en la tarjeta de producto de `mfe-explore` (parte de FR-009 de la spec 002 que la spec 003 no entrega: el listado no trae stock y exigiría una petición de inventario por producto; los errores 404/409 al añadir sí se entregan en la 003) | F3 | 2026-12-30 |
| URLs de los remotes en producción (hoy en `apps/shell/webpack.prod.config.ts`, no en `environment`) y valor de `apiBaseUrl` de producción (`environment.prod.ts` vacío hasta entonces; ADR 0004) | C6 | 2026-12-30 (por confirmar) |
| Instalar MSW y escribir E2E reales con Playwright (paso 6 del plan) | — | 2026-12-30 |
| Alinear todos los `@nx/*` y `nx` a una misma versión (hoy 20.8.4 y 22.7.3 mezcladas; `nx migrate`; 6 peers sin cumplir) | — | 2026-12-30 |
| Plan de cobertura al 80 % (pasos en la sección anterior) | — | 2026-12-30 (propuesta mía, por confirmar) |
