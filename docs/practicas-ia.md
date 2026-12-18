# Bitácora de prácticas de desarrollo con IA

Evidencia de cómo se construyó y se está llevando a la guía el front. Una entrada por spec o bloque de trabajo (la añade `/log-practica`).

| Fecha | Spec | Práctica | Herramienta | Qué funcionó | Qué no / ajuste | Evidencia |
|---|---|---|---|---|---|---|
| 2026-12-10 | F0 | Diagnóstico contra la guía y arreglo de la CI con verificación en una copia limpia del repo | Claude Code, `gh api`, `nx`, `pnpm` | La causa de los runs rotos (Pages sin habilitar) salió de las anotaciones del check-run, aunque los logs habían expirado; probar lint/test/build en una copia limpia destapó que pnpm 12 rompe el parser de lockfile de Nx 20.8.4 y que `shared-catalog` nunca se lintaba; los tags de Nx se comprobaron con violaciones temporales | `pnpm audit --prod` da 268 hallazgos y quedó informativo; 30 errores de lint previos se degradaron a `warn` en vez de corregirlos para no cambiar selectores/outputs públicos | `docs/cumplimiento-guia.md`, commits de `chore/f0-base` |
| 2026-12-18 | 001-sonarcloud (F1) | Spec Kit completo (specify, clarify, plan, tasks, analyze, implement) con pre-check en rojo en lugar de tests Jest, y revisión en paralelo con tres subagentes | Spec Kit, `/review-spec`, subagentes `spec-reviewer`, `architecture-reviewer`, `security-reviewer`, ADR 0002 y 0003 | La revisión con tres perspectivas halló 23 hallazgos (3 ALTA) que el autor no había visto: tareas `[x]` obsoletas tras abandonar el ruleset (R-008), cifras de cobertura/lint desalineadas (58,4 % vs 45,3 %; 30 errores vs 25 avisos) y desviaciones sin reflejar en la constitución; los pre-checks en rojo dieron un equivalente a TDD sin código de aplicación | La spec derivó de la decisión R-008 (gate desde el job `main`, sin ruleset), y US2/FR-006/SC-003 quedaron describiendo algo inexistente; las cifras se copiaron entre documentos sin una fuente única; el alcance del PR creció con enmienda 1.1.0 y ADR 0001/0003. Se corrigieron ALTA/MEDIA y los BAJA de documentación, y se difirió el resto con fecha 2026-12-30 en `TESTING.md`; el gate se verificó en el PR #3 (run 50330591748, `QUALITY GATE STATUS: PASSED`); quedan el run en `main` tras el merge y el caso de gate en rojo (2026-12-30) | `specs/001-sonarcloud/review.md`, `docs/adr/0002-sonarcloud-organizacion-personal.md`, https://github.com/JesusJs/the-tractore-store/pull/3 |

## Catálogo de prácticas
- Verificar contra el código y ejecutar antes de afirmar (cada fila de `docs/cumplimiento-guia.md` lleva evidencia).
- Probar las reglas de fronteras con una violación temporal, para comprobar que fallan de verdad.
- Reproducir la CI en una copia limpia (`--frozen-lockfile`) antes de confiar en un workflow.
- Revisar con subagentes de perspectivas distintas (spec, arquitectura, seguridad) y registrar la decisión del autor sobre cada hallazgo en `review.md`.
- Cuando no hay código de aplicación, usar pre-checks en rojo (la comprobación debe fallar antes del cambio y pasar después) como sustituto de TDD.
- Marcar tareas obsoletas (`[~]`) con referencia a la decisión que las supera, en vez de dejarlas `[x]`, y mantener una sola fuente para las cifras repetidas entre documentos.

## Aprendizajes
### 2026-12-18 — 001-sonarcloud
- El Quality Gate no tiene por qué ser un check aparte: con `sonar.qualitygate.wait` el propio job `main` espera el resultado y falla si sale en rojo, sin depender de que la app de SonarCloud publique su check.
- El mensaje "Automatic Analysis is enabled" bloquea el análisis desde CI: hay que desactivarlo en el proyecto antes del primer scan.
- `sonar.sources` ya no tiene efecto en el nuevo alcance de SonarCloud: se analiza todo el repo y se acota con `sonar.exclusions`; los ficheros de configuración (`jest.preset.js`, `*.config.*`) van en `sonar.coverage.exclusions` o tumban la cobertura del código nuevo.
- En un PR contra `main`, el "código nuevo" incluye todo lo que aún no está en `main`: conviene fusionar antes el PR base.
- La project key no es secreta, pero el token sí: confundirlos expuso un token en una sesión; antes de pegar algo, comprobar qué es.
