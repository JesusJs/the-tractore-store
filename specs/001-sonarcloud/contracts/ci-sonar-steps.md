# Contrato: pasos de `ci.yml`

Insertar en el job `main`, **después** de "Test with coverage (all)" y **antes** de "Build (all)". Sin tocar `permissions` ni `concurrency`.

Orden real en el fichero: `Lint/Test/Build (affected)` → `Lint (all)` → `Test (all)` → **`Check Sonar token`** → **`SonarCloud scan`** → `Build (all)`. En PR corren los pasos `affected` (los `(all)` se omiten), así que allí el scan queda tras `Build (affected)`; en `main`, tras `Test (all)` y antes del build. Con `!cancelled()` el análisis se envía aunque un paso previo falle (el lcov puede ser parcial).

| Paso | Condición | Entrada | Efecto |
|---|---|---|---|
| `Check Sonar token` (`id: sonar_gate`) | `${{ !cancelled() }}` | `env.SONAR_TOKEN` desde `secrets` (solo este paso); `PR_HEAD_REPO` y `PR_AUTHOR` desde el evento | escribe `enabled=true/false` en `$GITHUB_OUTPUT`; si falta en un PR de fork o de Dependabot, `::notice::` explicando que se omite; si falta en cualquier otro caso (PR del propio repo o push a `main`), `::error::` y el job falla; nunca imprime el valor |
| `SonarCloud scan` | `${{ !cancelled() && steps.sonar_gate.outputs.enabled == 'true' }}` | `env.SONAR_TOKEN` desde `secrets` | `SonarSource/sonarqube-scan-action@df8fcbf68e4d0aa897a60b23717c13dec6bfe079 # v9.0.0` |

Requisitos: acción fijada por SHA con tag en comentario; no `continue-on-error` en el scan (un fallo con token presente debe verse); el orden garantiza que el lcov ya existe (US1-1/2). Lint/build no dependen de estos pasos.
