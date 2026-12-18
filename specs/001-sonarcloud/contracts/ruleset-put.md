# Contrato: ruleset de `main` (no se modifica en esta feature)

**Actualización 2026-12-17**: ya no se añade el check "SonarCloud Code Analysis" al ruleset `29736182`. La app SonarQubeCloud no lo publica en este repo (el análisis llega y el gate del PR #3 está en OK), así que exigirlo bloquearía todos los PR. El Quality Gate bloquea desde el propio job `main` con `sonar.qualitygate.wait=true` (ver `research.md` R-008 y `contracts/sonar-project.properties.md`), y el único check obligatorio sigue siendo `main` (`integration_id` 15368).

No hay `PUT` pendiente. El borrador `docs/github/ruleset-main-with-sonar.json` se eliminó. Si algún día se publicara el check de Sonar, se podría exigir como segundo check con `{ "context": "SonarCloud Code Analysis", "integration_id": 12526 }` partiendo del ruleset vivo (`gh api repos/JesusJs/the-tractore-store/rulesets/29736182`), porque el `PUT` reemplaza todas las reglas, y siempre con confirmación explícita en el chat.

**Límite conocido**: los PR de Dependabot y de forks no reciben `SONAR_TOKEN`, el análisis se omite y `main` pasa sin gate (se aplican a mano según `TESTING.md` hasta la issue #15 del backend).
