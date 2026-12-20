# Testing

Estado a 2026-12-18 (F2, spec 002; la F0 fue el PR #2). Las cifras salen de `nx run-many -t test --configuration=ci`
tras limitar la cobertura a código fuente (`collectCoverageFrom` en `jest.preset.js`).

## Tipos de test

| Tipo | Herramienta | Dónde | Estado |
|---|---|---|---|
| Unitario / componente | Jest 29 + jest-preset-angular | `*.spec.ts` junto al código | 196 tests en los 6 proyectos (medido 2026-12-22, tras la review del PR #9) |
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

Medida el 2026-12-22 con `pnpm nx run-many -t test --configuration=ci --skip-nx-cache` (tras la review del PR #9; la columna «Antes» es la línea base del 2026-12-10/18).

| Proyecto | Líneas (antes → ahora) | Ramas (antes → ahora) | Tests (antes → ahora) |
|---|---|---|---|
| shared-catalog | 77,6 % → **89,4 %** (193 de 216) | 58,0 % → **74,8 %** (101 de 135) | 16 → 104 |
| shell | 75,6 % → **91,3 %** (42 de 46) | 100 % (0 ramas) | 8 → 9 |
| ts-design-system | 69,7 % → **72,7 %** (56 de 77) | 16,7 % → **58,3 %** (7 de 12) | 6 → 19 |
| mfe-explore | 62,9 % → **79,5 %** (89 de 112) | 50,0 % → **71,4 %** (10 de 14) | 5 → 17 |
| mfe-decide | 0 líneas medidas (sin tests tras borrar `produc-detail`) → **74,0 %** (71 de 96) | 0 → **78,4 %** (29 de 37) | 0 → 15 |
| mfe-checkout | 8,6 % → **72,5 %** (129 de 178) | 11,4 % → **67,2 %** (39 de 58) | 6 → 32 |
| **Agregado (lcov, 6 proyectos)** | 45,3 % (277 de 612) → **80,0 %** (580 de 725) | 36,2 % → **72,7 %** (186 de 256) | 42 → **196** |

Ningún proyecto baja respecto a la línea base. Ninguno llega aún al 80 % de líneas salvo `shared-catalog` y `shell`.
El agregado «antes» (45,3 %) incluye las 162 líneas de `mfe-checkout`; sin ellas habría sido 58,4 %, cifra optimista.
`mfe-checkout` ya cubre guards, carrito y página de checkout (errores y a11y); sigue sin cubrir `thanks` y el flujo feliz de envío del formulario.

## Plan para llegar al 80 % (objetivo propuesto: 2026-12-30, por confirmar)

1. **mfe-checkout** (72,5 %): `thanks` ya tiene test de error; falta el flujo feliz del envío del formulario (el checkout duplicado se resuelve en F3).
2. **mfe-decide** (74,0 %): faltan recomendaciones con datos, cantidad y carga del producto desde el resolver.
3. **mfe-explore** (79,5 %): faltan la entrada y el listado con productos.
4. **shared-catalog** (89,4 %): ya supera el 80 %; faltan ramas de `CatalogService` y `ProductService`.
5. **ts-design-system** (72,7 %): ramas de `mini-cart`, `product-card` y `registerCustomElements`.
6. Instalar **MSW** y escribir E2E reales con Playwright (listar → detalle → carrito → checkout, y el flujo 404/409).
7. Cuando el agregado supere el ~70 %, fijar `coverageThreshold` en `jest.preset.js` (global 80 % líneas) y
   enlazar SonarCloud con `lcov.info` (ver C2 en `docs/cumplimiento-guia.md`).

## Reglas

- Un PR no baja la cobertura de los proyectos que toca.
- Los tests no llaman al backend real: usar `HttpTestingController` (unitarios) o MSW (E2E).
- Los `*.spec.ts`, las stories, `main.ts`, `bootstrap`, `boot-error.ts` y `src/environments/**` (configuración sin lógica) no cuentan para la cobertura.

## Deuda técnica con fecha

| Deuda (fechas sujetas a confirmación del mentor) | Bloque | Fecha objetivo |
|---|---|---|
| 404 `VARIANT_NOT_FOUND` y 409 `OUT_OF_STOCK` reales de `POST /cart/items`: el front aún no llama a ese endpoint (`addToCart` usa `localStorage`); el manejo de `ApiError` ya está probado con un `CartService` simulado (spec 002, H1) | F3 | 2026-12-30 |
| Aviso de error en el checkout duplicado `mfe-checkout/src/app/remote-entry/entry.component.ts`: su `placeOrder` no llama al backend (solo `clearCart()` y navega), así que hoy no hay error que mostrar; se resuelve al unificarlo con `page/checkout` (T011/T025 de la spec 002 aplazadas a F3 por decisión del usuario, 2026-12-18, junto con la unificación o borrado del duplicado) | F3 | 2026-12-30 |
| 13 avisos de lint de otras reglas que no eran parte de la deuda de `eslint.debt.mjs`: `no-unused-vars` 9, `no-explicit-any` 4 (medidos el 2026-12-19, tras quitar los 3 `no-non-null-assertion` en la review 002; `eslint.debt.mjs` ya está vacío) | F3 | 2026-12-30 (por confirmar) |
| `pnpm audit` bloqueante desde `high`, en un PR aparte (parche de la review del PR #2: `@nx/angular` a `devDependencies`, `@angular/*` a 19.2.25, 7 GHSA sin parche en la 19 y que no aplican al front en `auditConfig.ignoreGhsas`, step sin `continue-on-error`, y añadir el check `audit` al ruleset). Mover solo el tooling no basta: quedan 15 hallazgos (hoy 268) | F2 | 2026-12-23 |
| Test directo de los `boot-error.ts` de las 4 apps (re-exports de una línea) y del `catch` de `main.ts` (review 002 #13): el comportamiento ya lo cubre `boot-error.spec.ts` en `shared-catalog` | F3 | 2026-12-30 |
| `console.log('[Header] Cart toggled')` en `apps/shell/.../header.component.ts` (`toggleCart` es un stub; fuera del alcance de la spec 002) | F3 | 2026-12-30 |
| Subir Angular a ≥ 20.3.33 y vaciar la lista de GHSA ignorados | — | por confirmar |
| Carrito del servidor (issue #1) y decisión CartStore + CustomEvents tipados vs. servicio compartido con ADR | F3 | 2026-12-30 |
| Componente de checkout duplicado (`page/checkout` y `remote-entry/entry.component.ts`; este último es la raíz del arranque suelto). La página de producto duplicada ya se eliminó | F2/F3 | 2026-12-23 / 2026-12-30 |
| Botón "Add to basket" deshabilitado y texto "Out of stock" **antes** de pulsar en la tarjeta de producto de `mfe-explore` (parte de FR-009 de la spec 002 que la spec 003 no entrega: el listado no trae stock y exigiría una petición de inventario por producto; los errores 404/409 al añadir sí se entregan en la 003) | F3 | 2026-12-30 |
| URLs de los remotes en producción (hoy en `apps/shell/webpack.prod.config.ts`, no en `environment`) y valor de `apiBaseUrl` de producción (`environment.prod.ts` vacío hasta entonces; ADR 0004) | C6 | 2026-12-30 (por confirmar) |
| Instalar MSW y escribir E2E reales con Playwright (paso 6 del plan) | — | 2026-12-30 |
| Alinear todos los `@nx/*` y `nx` a una misma versión (hoy 20.8.4 y 22.7.3 mezcladas; `nx migrate`; 6 peers sin cumplir) | — | 2026-12-30 |
| Plan de cobertura al 80 % (pasos en la sección anterior) | — | 2026-12-30 (propuesta mía, por confirmar) |
