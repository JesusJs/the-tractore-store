# Testing

Estado tras `efab0af` (F0, PR #2). Las cifras salen de `nx run-many -t test --configuration=ci`
tras limitar la cobertura a código fuente (`collectCoverageFrom` en `jest.preset.js`).

## Tipos de test

| Tipo | Herramienta | Dónde | Estado |
|---|---|---|---|
| Unitario / componente | Jest 29 + jest-preset-angular | `*.spec.ts` junto al código | 42 tests en los 6 proyectos |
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

Los informes quedan en `coverage/{apps|packages}/<proyecto>/lcov.info` (ignorado por git).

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

## Análisis SonarCloud

### Qué se envía y cuándo

- Se envía todo el proyecto salvo lo que excluye `sonar.exclusions` (también los ficheros de la raíz, como `jest.preset.js`) y el lcov (`coverage/**/lcov.info`) con `sonar-project.properties`; las rutas `SF:` son relativas a la raíz del workspace.
- Los pasos `Check Sonar token` y `SonarCloud scan` están en el job `main` de `ci.yml`, tras los tests y antes de `Build (all)` (en PR quedan tras `Build (affected)`). Corren con `!cancelled()`: un test fallido no impide enviar el análisis, y el lcov puede ser parcial.
- **PR**: corre `affected`, así que la cobertura es parcial; el Quality Gate mide código nuevo, por lo que es coherente. **`main`**: corre `run-many`; su cobertura es la de referencia (45,3 % de líneas, 277 de 612, con `mfe-checkout` incluido). En SonarCloud compárala con «Line coverage», no con «Coverage», que combina líneas y ramas.
- `SONAR_TOKEN` es un secreto de Actions y se expone solo a esos dos pasos. No debe existir como secreto de Dependabot.

### Qué se excluye y por qué

`sonar-project.properties` no define `sonar.sources`: el alcance es todo el proyecto y se acota con exclusiones. Además fija `sonar.qualitygate.wait=true` y `sonar.qualitygate.timeout=300` (ver «Quality Gate»).

- **`sonar.exclusions`** (no se analizan): `node_modules`, `dist`, `coverage`, `.specify/**`, `.claude/**`, `.github/**`, `specs/**`, `docs/**` (herramientas, CI y documentación, no código de la aplicación), además de `*.spec.ts`, `*.stories.ts`, `main.ts`, `bootstrap.ts` y `test-setup.ts`.
  - `.github/**` se mantiene excluida, así que Sonar no revisa los workflows. Se revisan con `actionlint` y `zizmor` (en local o en el PR que toque `.github/workflows/`); la incidencia pendiente de `pnpm install` sin `--ignore-scripts` está en la deuda con fecha.
- **`sonar.coverage.exclusions`** (se analizan, pero no cuentan para la cobertura): ficheros de configuración de herramientas (`jest.preset.js`, `jest.config.ts`, `playwright.config.ts`, `webpack.config.*`, `webpack.prod.config.*`, `module-federation.config.*`, `tailwind.config.*`, `postcss.config.*`, `eslint.config.*`, `test-setup.ts`), además de specs, stories, `main.ts` y `bootstrap.ts`. Los `src/app/app.config.ts` sí cuentan, como en Jest, porque registran *providers* de la aplicación (en la shell, el router y el interceptor HTTP). Motivo: el primer análisis del PR #3 dejó el Quality Gate en error solo por `new_coverage` (50 %), porque la única línea nueva sin cubrir era `jest.preset.js`, que es configuración.

### Reproducirlo en local

Con `SONAR_TOKEN` ya exportado en tu shell (no lo escribas en ficheros ni en el chat):

```bash
pnpm nx run-many -t test --configuration=ci
docker run --rm -e SONAR_TOKEN -v "$PWD":/usr/src sonarsource/sonar-scanner-cli
```

### PR de Dependabot y forks

No reciben el secreto: el paso emite un aviso y omite el análisis (solo en esos dos casos; en un PR del propio repo o en un push a `main`, sin token el paso falla). El check `main` pasa sin gate de Sonar, así que esos PR se revisan a mano (rama propia con los mismos cambios, con análisis) hasta resolver la issue #15 del backend.

### Quality Gate y ruleset

- El Quality Gate bloquea desde el propio job `main`: `sonar.qualitygate.wait=true` hace que el scanner espere el resultado (hasta 300 s) y falle el paso `SonarCloud scan` si el gate no pasa. En el log debe verse `QUALITY GATE STATUS: PASSED`.
- El check obligatorio del ruleset `29736182` sigue siendo solo `main`. **No se añade** "SonarCloud Code Analysis": la app SonarQubeCloud no publica ese check en este repo (el análisis llega y el gate sí se calcula), así que exigirlo bloquearía todos los PR. El borrador `ruleset-main-with-sonar.json` se eliminó (decisión y motivo en `specs/001-sonarcloud/research.md`, R-008).
- Límite: los PR de Dependabot y de forks no reciben `SONAR_TOKEN`; el análisis se omite y `main` pasa sin gate hasta resolver la issue #15 del backend.

## Deuda técnica con fecha

| Deuda (fechas sujetas a confirmación del mentor) | Bloque | Fecha objetivo |
|---|---|---|
| Errores 404/409 visibles en la UI e interceptor que conserva `status` y cuerpo | F2 | 2026-12-23 |
| URL del backend por entorno (sin `localhost:5271` fijo) | F2 | 2026-12-23 |
| Vaciar `eslint.debt.mjs` (6 reglas en `warn`, 25 avisos) | F2 | 2026-12-23 |
| `pnpm audit` bloqueante desde `high`, en un PR aparte (parche de la review del PR #2: `@nx/angular` a `devDependencies`, `@angular/*` a 19.2.25, 7 GHSA sin parche en la 19 y que no aplican al front en `auditConfig.ignoreGhsas`, step sin `continue-on-error`, y añadir el check `audit` al ruleset). Mover solo el tooling no basta: quedan 15 hallazgos (hoy 268) | F2 | 2026-12-23 |
| Subir Angular a ≥ 20.3.33 y vaciar la lista de GHSA ignorados | — | por confirmar |
| Carrito del servidor (issue #1) y decisión CartStore + CustomEvents tipados vs. servicio compartido con ADR | F3 | 2026-12-30 |
| Componentes duplicados (checkout y página de producto) | F2/F3 | 2026-12-23 / 2026-12-30 |
| Instalar MSW y escribir E2E reales con Playwright (paso 6 del plan) | — | 2026-12-30 |
| Alinear todos los `@nx/*` y `nx` a una misma versión (hoy 20.8.4 y 22.7.3 mezcladas; `nx migrate`; 6 peers sin cumplir) | — | 2026-12-30 |
| Umbral de cobertura del 80 % en el Quality Gate / `coverageThreshold` (fuera de alcance de F1) | — | 2026-12-30 (propuesta, sujeta a confirmación) |
| Plan de cobertura al 80 % (pasos en la sección anterior) | — | 2026-12-30 (propuesta mía, por confirmar) |
| Gate de Sonar para PR de forks (hoy pasan sin gate). Sin auto-merge de Dependabot. Para Dependabot, ver la fila del token | — | 2026-12-30 (propuesta, sujeta a confirmación) |
| `SONAR_TOKEN` de un usuario técnico con permisos mínimos, guardado en los secretos de Actions **y de Dependabot** (condición de la issue #15 del backend, extendida al front en la revisión del PR #3; ver ADR 0002): los PR de Dependabot pasan por el gate. Al hacerlo, quitar la excepción de `dependabot[bot]` del paso `Check Sonar token` y actualizar esta sección, la spec (FR-004, caso límite de `spec.md:69`) y `data-model.md`. Decidir si el usuario técnico es el del backend o uno por repo | — | 2026-12-26 |
| `pnpm install --frozen-lockfile` sin `--ignore-scripts` (`ci.yml:37` y `deploy.yml:37`; incidencia de GitHub Actions que Sonar dio en `main` el 2026-11-23). Añadir la opción sin más puede romper la instalación: en el primer run se ejecutan los scripts de `esbuild`, `@swc/core`, `nx`, `lmdb`, `@parcel/watcher` y `msgpackr-extract`. Probar en una rama, o aceptar la incidencia en SonarCloud con su justificación | — | 2026-12-30 |
| Proteger `.github/**` y `sonar-project.properties` con CODEOWNERS y `require_code_owner_review` (cambio de ruleset: solo con confirmación explícita) y token de SonarCloud de permisos mínimos | — | 2026-12-30 (propuesta, sujeta a confirmación) |
| `ci.yml`: `success()` en el scan en vez de `!cancelled()` y `cancel-in-progress` solo en PR | — | 2026-12-30 (propuesta, sujeta a confirmación) |
| Fijar tag o digest de `sonarsource/sonar-scanner-cli` en la reproducción local | — | 2026-12-30 (propuesta, sujeta a confirmación) |
| Verificar que un Quality Gate en rojo tumba el job `main` (SC-003, caso negativo; el caso positivo ya se vio en el PR #3) | — | 2026-12-30 |
| Verificar SC-002 (cobertura de `main` ≈ agregado ±1 punto) y SC-005 (badge) con el primer run en `main` | — | primer run en `main` tras el merge del PR #3 |
