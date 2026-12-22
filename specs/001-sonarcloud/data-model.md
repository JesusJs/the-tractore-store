# Data model — F1 SonarCloud

No hay datos de aplicación. Se modelan los artefactos de configuración y sus relaciones.

| Entidad | Campos clave | Reglas / validación |
|---|---|---|
| Proyecto SonarCloud | `organization=jesusjs`, `projectKey=JesusJs_the-tractore-store`, Automatic Analysis = off | Debe coincidir con `sonar-project.properties` y con el badge del README. |
| `sonar-project.properties` | `sonar.exclusions`, `sonar.coverage.exclusions`, `sonar.javascript.lcov.reportPaths`, `sonar.qualitygate.wait`, `sonar.qualitygate.timeout` | Sin token ni URL con credenciales. |
| Informe lcov | `coverage/{apps\|packages}/<proyecto>/lcov.info`; `SF:` relativo a la raíz | Uno por proyecto Nx (6 según `docs/cumplimiento-guia.md`); `mfe_checkout` sin tests da cobertura 0, no error. |
| Secreto `SONAR_TOKEN` | Solo Actions (no Dependabot) | Nunca en repo, logs ni docs (SC-004). |
| Paso `sonar-token` | salida `enabled` (`true`/`false`) | `false` si el secreto falta en un PR de fork o de Dependabot; en cualquier otro caso, sin secreto el paso falla. |
| Paso `sonar-scan` | corre si `enabled == 'true'` | Después de los tests; tras `fetch-depth: 0`. |
| Ruleset `29736182` | `required_status_checks[]` | Sin cambios (2026-12-17): solo el check `main` (id 15368); el gate bloquea desde ese job. |

## Transiciones
`Sin análisis` → (PR #3, 2026-12-17) → `Analizado en PR` (gate en `PASSED`; el caso en rojo, pendiente) → (merge a `main`) → `Analizado en main`.
