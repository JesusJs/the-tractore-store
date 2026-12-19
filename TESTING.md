# Testing

Estado a 2026-12-10 (F0, PR #2). Las cifras salen de `nx run-many -t test --configuration=ci`
tras limitar la cobertura a código fuente (`collectCoverageFrom` en `jest.preset.js`).

## Tipos de test

| Tipo | Herramienta | Dónde | Estado |
|---|---|---|---|
| Unitario / componente | Jest 29 + jest-preset-angular | `*.spec.ts` junto al código | 108 tests en los 6 proyectos (medido 2026-12-18, tras US1 de la spec 002) |
| Visual / componentes aislados | Storybook 10 | `packages/ts-design-system` | 1 story (`button`); sin Chromatic |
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

| Proyecto | Líneas | Ramas | Tests |
|---|---|---|---|
| shared-catalog | 77,6 % | 58,0 % | 16 |
| shell | 75,6 % | 100 % (0 ramas) | 8 |
| ts-design-system | 69,7 % | 16,7 % | 6 |
| mfe-explore | 62,9 % | 50,0 % | 5 |
| mfe-decide | 6,4 % | 0 % | 1 |
| mfe-checkout | 8,6 % (14 de 162) | 11,4 % | 6 |
| **Agregado (lcov, 6 proyectos)** | **45,3 %** (277 de 612) | 36,2 % (54 de 149) | 42 |

`mfe-checkout` solo tiene tests de sus dos guards (`cartNotEmptyGuard`, `checkoutFormGuard`); el formulario y
las páginas siguen sin cubrir (14 de 162 líneas). Antes de esos tests Jest no lo ejecutaba y el agregado se
calculaba sin sus 162 líneas (58,4 %, cifra optimista); el valor real era 43,0 %.

## Plan para llegar al 80 % (objetivo propuesto: 2026-12-30, por confirmar)

1. **mfe-checkout** (mayor hueco): los guards ya tienen test; faltan el formulario de checkout y las páginas.
2. **mfe-decide**: tests de la página de producto (selección de variante, botón de añadir, errores).
3. **mfe-explore**: tests de la entrada y del listado (el 29 % de funciones sin cubrir).
4. **shared-catalog**: ramas de `CartService`, `CatalogService` y del interceptor de errores (58 % → 80 %).
5. **ts-design-system**: ramas de los componentes (`mini-cart`, `checkout-store`) y `registerCustomElements`.
6. Instalar **MSW** y escribir E2E reales con Playwright (listar → detalle → carrito → checkout, y el flujo 404/409).
7. Cuando el agregado supere el ~70 %, fijar `coverageThreshold` en `jest.preset.js` (global 80 % líneas) y
   enlazar SonarCloud con `lcov.info` (ver C2 en `docs/cumplimiento-guia.md`).

## Reglas

- Un PR no baja la cobertura de los proyectos que toca.
- Los tests no llaman al backend real: usar `HttpTestingController` (unitarios) o MSW (E2E).
- Los `*.spec.ts`, las stories, `main.ts` y `bootstrap` no cuentan para la cobertura.

## Deuda técnica con fecha

| Deuda (fechas sujetas a confirmación del mentor) | Bloque | Fecha objetivo |
|---|---|---|
| 404 `VARIANT_NOT_FOUND` y 409 `OUT_OF_STOCK` reales de `POST /cart/items`: el front aún no llama a ese endpoint (`addToCart` usa `localStorage`); el manejo de `ApiError` ya está probado con un `CartService` simulado (spec 002, H1) | F3 | 2026-12-30 |
| Aviso de error en el checkout duplicado `mfe-checkout/src/app/remote-entry/entry.component.ts`: su `placeOrder` no llama al backend (solo `clearCart()` y navega), así que hoy no hay error que mostrar; se resuelve al unificarlo con `page/checkout` (T011/T025 de la spec 002 quedan pendientes de decisión) | F2/F3 | 2026-12-30 |
| URL del backend por entorno (sin `localhost:5271` fijo) | F2 | 2026-12-23 |
| Vaciar `eslint.debt.mjs` (6 reglas en `warn`, 30 avisos) | F2 | 2026-12-23 |
| `pnpm audit` bloqueante desde `high`, en un PR aparte (parche de la review del PR #2: `@nx/angular` a `devDependencies`, `@angular/*` a 19.2.25, 7 GHSA sin parche en la 19 y que no aplican al front en `auditConfig.ignoreGhsas`, step sin `continue-on-error`, y añadir el check `audit` al ruleset). Mover solo el tooling no basta: quedan 15 hallazgos (hoy 268) | F2 | 2026-12-23 |
| Subir Angular a ≥ 20.3.33 y vaciar la lista de GHSA ignorados | — | por confirmar |
| Carrito del servidor (issue #1) y decisión CartStore + CustomEvents tipados vs. servicio compartido con ADR | F3 | 2026-12-30 |
| Componente de checkout duplicado (`page/checkout` y `remote-entry/entry.component.ts`; este último es la raíz del arranque suelto). La página de producto duplicada ya se eliminó | F2/F3 | 2026-12-23 / 2026-12-30 |
| Botón "Add to basket" deshabilitado en la tarjeta de producto de `mfe-explore` (FR-009 de la spec 002: la tarjeta no tiene botón y el listado no trae stock) | F3 | 2026-12-30 |
| URLs de los remotes en producción (hoy en `apps/shell/webpack.prod.config.ts`, no en `environment`) y valor de `apiBaseUrl` de producción (`environment.prod.ts` vacío hasta entonces; ADR 0004) | C6 | 2026-12-30 (por confirmar) |
| Instalar MSW y escribir E2E reales con Playwright (paso 6 del plan) | — | 2026-12-30 |
| Alinear todos los `@nx/*` y `nx` a una misma versión (hoy 20.8.4 y 22.7.3 mezcladas; `nx migrate`; 6 peers sin cumplir) | — | 2026-12-30 |
| Plan de cobertura al 80 % (pasos en la sección anterior) | — | 2026-12-30 (propuesta mía, por confirmar) |
