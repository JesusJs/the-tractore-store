# Research — F1 SonarCloud

Sin `NEEDS CLARIFICATION` técnicos abiertos; los dos de gobierno (R-007) quedaron resueltos en la ADR 0002 (aceptada el 2026-12-16).

## R-001 Dónde corre el análisis
- **Decisión**: dos pasos nuevos en el job `main` existente, tras los pasos de test, antes de build.
- **Razón**: el lcov vive en el workspace del job; otro job exigiría subir/bajar artefactos. Menos piezas (principio VII). `fetch-depth: 0` ya está.
- **Alternativas**: job separado con `actions/upload-artifact` (más complejo, sin ganancia); Automatic Analysis (no acepta lcov de Jest, descartado por FR-005).

## R-002 Acción del scanner
- **Decisión**: `SonarSource/sonarqube-scan-action`, v9.0.0, fijada por SHA `df8fcbf68e4d0aa897a60b23717c13dec6bfe079` (resuelto con `gh api` el 2026-12-16; el tag apunta directo a un commit).
- **Razón**: es la acción vigente de SonarSource; `sonarcloud-github-action` es la anterior.
- **Verificado (2026-12-17, PR #3)**: la v9 apunta a SonarCloud sin `sonar.host.url` explícito; no hace falta `SONAR_HOST_URL`.
- **Alternativas**: scanner CLI vía `pnpm dlx` (sin pin por SHA, peor para la constitución VI).

## R-003 Configuración del scanner
- **Decisión**: `sonar-project.properties` en la raíz **sin `sonar.sources`** (el scanner avisa de que ya no tiene efecto: el alcance es todo el proyecto y se acota con exclusiones; antes era `apps,packages`); `sonar.exclusions` con `node_modules`, `dist`, `coverage`, `.specify/**`, `.claude/**`, `.github/**`, `specs/**`, `docs/**`, `*.spec.ts`, `*.stories.ts`, `main.ts`, `bootstrap.ts` y `test-setup.ts`; `sonar.javascript.lcov.reportPaths=coverage/**/lcov.info`; `sonar.coverage.exclusions` con `*.spec.ts`, `*.stories.ts`, `main.ts`, `bootstrap.ts` y los ficheros de configuración de herramientas (`jest.preset.js`, `jest.config.ts`, `playwright.config.ts`, `webpack.config.*`, `webpack.prod.config.*`, `module-federation.config.*`, `tailwind.config.*`, `postcss.config.*`, `eslint.config.*`, `test-setup.ts`), no los `app.config.ts`. Ver `TESTING.md`.
- **Razón**: FR-001/FR-002 literales. Los `SF:` del lcov son relativos a la raíz del workspace (comprobado con `shared-catalog`: `SF:packages/shared-catalog/src/index.ts`), así que casan con la raíz del proyecto sin `sonar.projectBaseDir` especial.
- **Alternativas**: `sonar.tests` + `sonar.test.inclusions` para que los `.spec.ts` se analicen como tests (más informativo, pero se aparta del texto de FR-002; opción si prefieres).
- **Nota**: desde el PR #2, `mfe_checkout` tiene 6 tests (sus guards) y su lcov tiene datos. Que un proyecto con poca cobertura no rompa el análisis es un caso límite de la spec.

## R-004 Token y PR sin secreto
- **Decisión**: paso 1 con `env: SONAR_TOKEN: ${{ secrets.SONAR_TOKEN }}`, más `PR_HEAD_REPO` y `PR_AUTHOR` desde el evento, que escribe `enabled=true|false` en `$GITHUB_OUTPUT`; sin token, `::notice::` y omisión solo en PR de fork o de Dependabot, y `::error::` en los demás casos; paso 2 con `if: steps.<id>.outputs.enabled == 'true'` y el secreto solo en su `env`.
- **Razón**: `secrets` no se puede usar en `if:`; ponerlo en `env` del job lo expondría a `pnpm install` y a todos los pasos. Dependabot y forks no reciben el secreto, así que se omiten de forma explícita (spec US1-4).
- **Alternativas**: `env` a nivel de job (más simple, expone el token a scripts de instalación: rechazada); `if: github.actor != 'dependabot[bot]'` (no cubre forks).

## R-005 Cobertura con `affected` y caché de Nx
- **Decisión**: los 6 `project.json` ya declaran `outputs: coverage/{projectRoot}`, por lo que un cache hit de Nx restaura el lcov. Desde la revisión del PR #3 (2026-12-22), `{workspaceRoot}/sonar-project.properties` es además un *input* de `test` (en `targetDefaults.test` y en `@nx/jest:jest` de `nx.json`), como ya lo es `jest.preset.js`, para que un PR que cambie esa configuración ejecute los tests y Sonar reciba el lcov.
- **Razón**: verificado con `grep`. En PR el gate de Sonar mide código nuevo, coherente con cobertura parcial. Sin el input, un PR que solo cambia `sonar-project.properties` no ejecuta ningún test y Sonar no recibe lcov (0 % de cobertura en ese análisis).
- **Contra**: los tests pasan a depender de un fichero que no usan, y un PR que lo cambie ejecuta también los 9 lint y los 4 builds (medido por la revisión con `nx affected`).

## R-006 Ruleset (reemplazado por R-008 el 2026-12-17)
- **Decisión**: entregar `GET` + `PUT` documentados en `contracts/ruleset-put.md` y actualizar el borrador `docs/github/ruleset-main.json`; no ejecutar nada.
- **Razón**: FR-006/FR-010 y CLAUDE.md. El `PUT` reemplaza **todas** las reglas, así que debe partir del ruleset vivo.
- **Confirmado por el autor (2026-12-16)**: `29736182` es el ruleset del front; se añadió el `id` al borrador. El `PUT` solo tras el primer análisis en verde.
- **`integration_id`**: 12526 (app `sonarqubecloud`) según la spec/ADR; el nombre del check "SonarCloud Code Analysis" se confirma tras el primer análisis.

## R-008 El Quality Gate bloquea desde el job `main` (2026-12-17, sustituye a R-006)
- **Decisión**: `sonar.qualitygate.wait=true` y `sonar.qualitygate.timeout=300` en `sonar-project.properties`. El scanner espera el gate y falla el paso `SonarCloud scan`, y con él el job `main`. El check obligatorio del ruleset sigue siendo solo `main` (15368); **no se añade** el check "SonarCloud Code Analysis".
- **Motivo**: la app SonarQubeCloud no publica ese check en este repo, aunque el análisis llega y el gate del PR #3 está en OK. Exigir un check que nunca aparece bloquearía todos los PR.
- **Dónde va**: la acción `sonarqube-scan-action` v9 no tiene input propio para el gate; sus parámetros extra van en `sonar-project.properties` o en `args` (README de la acción en el SHA fijado). Se eligió el fichero por mantener una sola fuente de configuración. Que `sonar.qualitygate.wait` es un parámetro del scanner es práctica documentada de SonarSource; el efecto real se comprueba en el log del job (`QUALITY GATE STATUS: PASSED`).
- **Consecuencias**: (1) los PR de Dependabot/forks no tienen secreto, el scan se omite y `main` pasa **sin** gate: el gate no se aplica a ellos hasta la issue #15 del backend; (2) un gate en rojo hace fallar `main` aunque lint, test y build pasen; (3) `timeout` de 300 s se suma a la duración del job (`timeout-minutes: 20`).
- **Alternativa descartada**: añadir `{ "context": "SonarCloud Code Analysis", "integration_id": 12526 }` al ruleset (`docs/github/ruleset-main-with-sonar.json`, eliminado). Descartada por el motivo de arriba.

## R-007 Gobierno
- ADR 0002 *aceptada* el 2026-12-16 (desviación aceptada por el mentor en el backend; motivo: repos en cuenta personal). Ya no bloquea `/speckit-implement`.
