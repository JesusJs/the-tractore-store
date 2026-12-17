# Contrato: ruleset de `main` (NO se ejecuta en esta feature)

Aplicar **solo con tu confirmación explícita en el chat** y **después** del primer análisis en `main` (el check no existe antes).

1. Confirmar el id: `gh api repos/JesusJs/the-tractore-store/rulesets` (el `29736182` está confirmado como el del front).
2. Partir del ruleset vivo: `gh api repos/JesusJs/the-tractore-store/rulesets/29736182 > ruleset.json`.
3. En `rules[type=required_status_checks].parameters.required_status_checks`, **añadir** (conservando `main`/15368):
   ```json
   { "context": "SonarCloud Code Analysis", "integration_id": 12526 }
   ```
4. `gh api -X PUT repos/JesusJs/the-tractore-store/rulesets/29736182 --input ruleset.json` (el `PUT` reemplaza todas las reglas).

**Riesgo**: PR de Dependabot/fork sin análisis → check ausente → merge bloqueado. Decidir bypass puntual o diferir la exigencia. El borrador equivalente irá en `docs/github/ruleset-main-with-sonar.json` (`ruleset-main.json` no se toca) y el procedimiento, con la nota de orden, en `TESTING.md` (destino único).
