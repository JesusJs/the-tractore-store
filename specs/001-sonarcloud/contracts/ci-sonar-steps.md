# Contrato: pasos de `ci.yml`

Insertar en el job `main`, **después** de "Test with coverage (all)" y antes de "Build (affected)". Sin tocar `permissions` ni `concurrency`.

| Paso | Condición | Entrada | Efecto |
|---|---|---|---|
| `Check Sonar token` (`id: sonar_gate`) | siempre | `env.SONAR_TOKEN` desde `secrets` (solo este paso) | escribe `enabled=true/false` en `$GITHUB_OUTPUT`; si falta, `::notice::` explicando que se omite; nunca imprime el valor |
| `SonarCloud scan` | `steps.sonar_gate.outputs.enabled == 'true'` | `env.SONAR_TOKEN` desde `secrets` | `SonarSource/sonarqube-scan-action@df8fcbf68e4d0aa897a60b23717c13dec6bfe079 # v9.0.0` |

Requisitos: acción fijada por SHA con tag en comentario; no `continue-on-error` en el scan (un fallo con token presente debe verse); el orden garantiza que el lcov ya existe (US1-1/2). Lint/build no dependen de estos pasos.
