# Research — F1 SonarCloud

Sin `NEEDS CLARIFICATION` técnicos abiertos; los dos de gobierno (R-007) están en la ADR 0002 y dependen de ti.

## R-001 Dónde corre el análisis
- **Decisión**: dos pasos nuevos en el job `main` existente, tras los pasos de test, antes de build.
- **Razón**: el lcov vive en el workspace del job; otro job exigiría subir/bajar artefactos. Menos piezas (principio VII). `fetch-depth: 0` ya está.
- **Alternativas**: job separado con `actions/upload-artifact` (más complejo, sin ganancia); Automatic Analysis (no acepta lcov de Jest, descartado por FR-005).

## R-002 Acción del scanner
- **Decisión**: `SonarSource/sonarqube-scan-action`, v9.0.0, fijada por SHA `df8fcbf68e4d0aa897a60b23717c13dec6bfe079` (resuelto con `gh api` el 2026-12-16; el tag apunta directo a un commit).
- **Razón**: es la acción vigente de SonarSource; `sonarcloud-github-action` es la anterior.
- **No verificado**: que la v9 apunte a SonarCloud sin `sonar.host.url` explícito. Si falla, se añade `SONAR_HOST_URL=https://sonarcloud.io` en `env` del paso. Se confirma en el primer análisis.
- **Alternativas**: scanner CLI vía `pnpm dlx` (sin pin por SHA, peor para la constitución VI).

## R-003 Configuración del scanner
- **Decisión**: `sonar-project.properties` en la raíz con `sonar.sources=apps,packages`; `sonar.exclusions` con `**/node_modules/**,**/dist/**,**/coverage/**,**/*.spec.ts,**/*.stories.ts,**/main.ts,**/bootstrap.ts,**/test-setup.ts`; `sonar.javascript.lcov.reportPaths=coverage/**/lcov.info`; `sonar.coverage.exclusions` igual que `collectCoverageFrom` de `jest.preset.js`.
- **Razón**: FR-001/FR-002 literales. Los `SF:` del lcov son relativos a la raíz del workspace (comprobado con `shared-catalog`: `SF:packages/shared-catalog/src/index.ts`), así que casan con `sources` sin `sonar.projectBaseDir` especial.
- **Alternativas**: `sonar.tests` + `sonar.test.inclusions` para que los `.spec.ts` se analicen como tests (más informativo, pero se aparta del texto de FR-002; opción si prefieres).
- **Nota**: `mfe_checkout` no genera lcov útil (0 tests); no rompe el análisis (edge case de la spec).

## R-004 Token y PR sin secreto
- **Decisión**: paso 1 con `env: SONAR_TOKEN: ${{ secrets.SONAR_TOKEN }}` que solo escribe `enabled=true|false` en `$GITHUB_OUTPUT` (y un `::notice::` si falta); paso 2 con `if: steps.<id>.outputs.enabled == 'true'` y el secreto solo en su `env`.
- **Razón**: `secrets` no se puede usar en `if:`; ponerlo en `env` del job lo expondría a `pnpm install` y a todos los pasos. Dependabot y forks no reciben el secreto, así que se omiten de forma explícita (spec US1-4).
- **Alternativas**: `env` a nivel de job (más simple, expone el token a scripts de instalación: rechazada); `if: github.actor != 'dependabot[bot]'` (no cubre forks).

## R-005 Cobertura con `affected` y caché de Nx
- **Decisión**: sin cambios en los targets; los 6 `project.json` ya declaran `outputs: coverage/{projectRoot}`, por lo que un cache hit de Nx restaura el lcov.
- **Razón**: verificado con `grep`. En PR el gate de Sonar mide código nuevo, coherente con cobertura parcial.

## R-006 Ruleset
- **Decisión**: entregar `GET` + `PUT` documentados en `contracts/ruleset-put.md` y actualizar el borrador `docs/github/ruleset-main.json`; no ejecutar nada.
- **Razón**: FR-006/FR-010 y CLAUDE.md. El `PUT` reemplaza **todas** las reglas, así que debe partir del ruleset vivo.
- **Confirmado por el autor (2026-12-16)**: `29736182` es el ruleset del front; se añadió el `id` al borrador. El `PUT` solo tras el primer análisis en verde.
- **`integration_id`**: 12526 (app `sonarqubecloud`) según la spec/ADR; el nombre del check "SonarCloud Code Analysis" se confirma tras el primer análisis.

## R-007 Gobierno
- ADR 0002 *aceptada* el 2026-12-16 (desviación aceptada por el mentor en el backend; motivo: repos en cuenta personal). Ya no bloquea `/speckit-implement`.
