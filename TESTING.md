# Testing

Estado a 2026-12-10 (rama `chore/f0-base`). Las cifras salen de `nx run-many -t test --configuration=ci`
tras limitar la cobertura a código fuente (`collectCoverageFrom` en `jest.preset.js`).

## Tipos de test

| Tipo | Herramienta | Dónde | Estado |
|---|---|---|---|
| Unitario / componente | Jest 29 + jest-preset-angular | `*.spec.ts` junto al código | 38 tests en 5 de 6 proyectos |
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
| shell | 75,6 % | 100 % (0 ramas) | 10 |
| ts-design-system | 69,7 % | 16,7 % | 6 |
| mfe-explore | 62,9 % | 50,0 % | 5 |
| mfe-decide | 6,4 % | 0 % | 1 |
| mfe-checkout | sin medir | sin medir | 0 |
| **Agregado (lcov)** | **58,4 %** | **43,9 %** | 38 |

`mfe-checkout` no tiene tests, por lo que Jest no lo ejecuta y no entra en el agregado: el 58,4 % sigue
siendo optimista.

## Plan para llegar al 80 %

1. **mfe-checkout** (mayor hueco): tests de `cartNotEmptyGuard`, `checkoutFormGuard` y del formulario de checkout.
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

| Deuda | Fecha objetivo | Qué implica |
|---|---|---|
| Vaciar `eslint.debt.mjs` (7 reglas en `warn`, ~33 avisos: selectores sin kebab/prefijo, `@Output` con nombre de evento nativo, a11y de plantillas, método vacío) | 2026-12-17 | Corregir cada caso (cambia selectores/outputs públicos de los MFEs y `ts-design-system`), borrar el fichero y sus 4 imports; las reglas vuelven a `error`. |
| Mover el tooling de build (`@nx/angular`, `@angular-devkit/build-angular`, etc.) a `devDependencies` | 2026-12-17 | Hoy `pnpm audit --prod` reporta 268 hallazgos (7 críticos, 126 altos) por estar en `dependencies`. Al moverlo, quitar `continue-on-error` del job `audit` en `ci.yml` para que sea bloqueante. |
