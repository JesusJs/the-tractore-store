---

description: "Task list for F1 — Análisis de calidad con SonarCloud (C2)"
---

# Tasks: F1 — Análisis de calidad con SonarCloud (C2)

**Input**: `specs/001-sonarcloud/` (spec.md, plan.md, research.md, data-model.md, contracts/, quickstart.md)

**Prerequisites**: plan.md, spec.md. Ramas: `001-sonarcloud`.

**Tests**: no se piden tests Jest (no hay código de aplicación nuevo). Desviación del principio III ya justificada en `plan.md`: cada tarea se da por buena al ejecutar su **escenario de validación** de `quickstart.md` (marcado como "Validar").

**Organization**: por historia de usuario (US1 P1, US2 P2, US3 P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (ficheros distintos, sin dependencias)
- Reglas del repo (CLAUDE.md): sin `git push`, sin tocar settings/ruleset en GitHub, nada en `eslint.debt.mjs`, commits en inglés (conventional commits) sin `Co-Authored-By`; antes de cada commit `git diff --cached --stat`; scripts de edición con `set -euo pipefail`. Nunca imprimir ni escribir el valor de `SONAR_TOKEN`.

---

## Phase 1: Setup

**Purpose**: desbloquear la implementación (gobernanza) y fijar la línea base.

- [x] T001 **GATE (decisión humana)**: ADR 0002 aceptada por la persona dueña el 2026-12-16 (`docs/adr/0002-sonarcloud-organizacion-personal.md`), con las dos dudas resueltas (mentor aceptó la desviación en el PR #3 del backend; motivo: repos en la cuenta personal de GitHub). Confidencialidad: repo público, sin datos de clientes, riesgo aceptado y anotado en la ADR.
- [ ] T002 Verificar la línea base local: `pnpm install --frozen-lockfile` y `pnpm nx run-many -t test --configuration=ci --parallel=3`; confirmar con `find coverage -name lcov.info` que hay 6 ficheros y con `grep -m1 '^SF:' coverage/packages/shared-catalog/lcov.info` que los `SF:` son relativos a la raíz (quickstart paso 1).

**Checkpoint**: ADR aceptada y lcov local verificado.

---

## Phase 2: Foundational

**Purpose**: la configuración del scanner, de la que depende US1.

- [ ] T003 Crear `sonar-project.properties` en la raíz con exactamente el contenido de `specs/001-sonarcloud/contracts/sonar-project.properties.md` (`sonar.organization=jesusjs`, `sonar.projectKey=JesusJs_the-tractore-store`, `sonar.sources=apps,packages`, `sonar.exclusions`, `sonar.coverage.exclusions`, `sonar.javascript.lcov.reportPaths=coverage/**/lcov.info`). Sin token ni URL con credenciales.
- [ ] T004 Validar T003: el `projectKey` coincide con el badge de `README.md` (`grep -n "JesusJs_the-tractore-store" README.md sonar-project.properties`) y `git grep -nIE "sonar.*(token|login)\s*[:=]\s*[A-Za-z0-9]{20,}"` devuelve 0 (quickstart paso 3, SC-004).

**Checkpoint**: configuración del scanner lista y sin secretos.

---

## Phase 3: User Story 1 - Análisis y cobertura en cada PR y en `main` (Priority: P1) 🎯 MVP

**Goal**: cada PR y push a `main` envía código y lcov a SonarCloud tras los tests.

**Independent Test**: PR de prueba (con push autorizado por la persona dueña): el job muestra `SonarCloud scan` tras los tests y SonarCloud muestra cobertura ≠ 0.

### Implementation for User Story 1

- [ ] T005 [US1] En `.github/workflows/ci.yml`, job `main`, insertar **después** de `Test with coverage (all)` y **antes** de `Build (all)`/`Build (affected)` el paso `Check Sonar token` (`id: sonar_gate`) con `env: SONAR_TOKEN: ${{ secrets.SONAR_TOKEN }}` solo en este paso: escribe `enabled=true|false` en `$GITHUB_OUTPUT`; si falta, emite `::notice::` explicando que se omite el análisis (fork/Dependabot); nunca imprime el valor (contrato `contracts/ci-sonar-steps.md`).
- [ ] T006 [US1] En `.github/workflows/ci.yml`, a continuación de T005 (mismo fichero, no paralelizable), añadir el paso `SonarCloud scan` con `if: steps.sonar_gate.outputs.enabled == 'true'`, `uses: SonarSource/sonarqube-scan-action@df8fcbf68e4d0aa897a60b23717c13dec6bfe079 # v9.0.0`, `env: SONAR_TOKEN: ${{ secrets.SONAR_TOKEN }}` solo en el paso, **sin** `continue-on-error`. No tocar `permissions`, `concurrency` ni `fetch-depth: 0`. Si el primer análisis real falla por URL, añadir `SONAR_HOST_URL: https://sonarcloud.io` al `env` del paso (research R-002; no asumirlo antes).
- [ ] T007 [US1] Validar T005–T006: ejecutar `actionlint .github/workflows/ci.yml` (si no está instalado, revisar el diff con `git diff .github/workflows/ci.yml`); comprobar orden (tests → token → scan → build), SHA con comentario `# v9.0.0`, y que el secreto no está en `env` de job ni de workflow (`grep -n "SONAR_TOKEN" .github/workflows/ci.yml` solo en los 2 pasos).
- [ ] T008 [US1] Validar cobertura local contra el scanner (opcional, quickstart paso 4): con `SONAR_TOKEN` ya exportado en el shell de la persona dueña, `docker run --rm -e SONAR_TOKEN -v "$PWD":/usr/src sonarsource/sonar-scanner-cli`. Si no hay token/Docker, dejar la tarea marcada como omitida con motivo; no pedir el token en el chat.
- [ ] T009 [US1] Commit de T003–T007: `git diff --cached --stat`, comprobar que coincide con el mensaje, y `ci: add SonarCloud analysis step after tests` (sin push).

**Checkpoint**: US1 lista localmente; la verificación end-to-end (quickstart pasos 5–7) queda pendiente de un push que autorice la persona dueña (ver T016).

---

## Phase 4: User Story 2 - Quality Gate como check obligatorio (Priority: P2)

**Goal**: ruleset documentado con el check de Sonar, sin ejecutarlo.

**Independent Test**: `docs/github/ruleset-main.json` incluye el check y `contracts/ruleset-put.md` es aplicable por la persona dueña; ningún `gh api -X PUT` ejecutado.

### Implementation for User Story 2

- [ ] T010 [P] [US2] Actualizar el borrador `docs/github/ruleset-main.json`: añadir `{ "context": "SonarCloud Code Analysis", "integration_id": 12526 }` a `required_status_checks`, conservando el check `main` (`integration_id` 15368). Validar que el JSON parsea (`node -e 'JSON.parse(require("fs").readFileSync("docs/github/ruleset-main.json","utf8"))'`).
- [ ] T011 [P] [US2] (id `29736182` confirmado por la persona dueña como el del front; aplicar el `PUT` solo tras el primer análisis en verde) Copiar a `docs/github/README.md` (o a la sección adecuada de `TESTING.md` si ya existe una para el ruleset) el procedimiento de `specs/001-sonarcloud/contracts/ruleset-put.md`: confirmar el id con `gh api repos/JesusJs/the-tractore-store/rulesets` (el `29736182` es `[NEEDS CLARIFICATION]`), partir del ruleset vivo, aplicar **solo tras el primer análisis y con confirmación explícita en el chat**, y el riesgo de PR de Dependabot/fork sin check. No ejecutar ningún `gh api` de escritura.
- [ ] T012 [US2] Commit: `git diff --cached --stat` y `docs: document SonarCloud required check for main ruleset` (sin push).

**Checkpoint**: US2 documentada; aplicar el ruleset queda como acción de la persona dueña.

---

## Phase 5: User Story 3 - Trazabilidad y visibilidad (Priority: P3)

**Goal**: documentación y badge reflejan el estado real de C2 y la deuda.

**Independent Test**: README con badge al proyecto correcto; `cumplimiento-guia.md` C2 con evidencia; `TESTING.md` con análisis, reproducción local y deuda con fecha.

### Implementation for User Story 3

- [ ] T013 [P] [US3] Añadir a `TESTING.md` una sección "Análisis SonarCloud" que incluya el procedimiento manual para los PR de Dependabot/forks (sin análisis; el check se exige igual, sin bypass, hasta la issue #15 del backend): qué se envía (lcov agregado), diferencia PR (`affected`, cobertura parcial; el gate mide código nuevo) vs `main` (`run-many`, referencia agregada 58,4 %), cómo reproducirlo localmente (quickstart paso 4, sin escribir el token) y una fila con fecha en "Deuda técnica con fecha" (p. ej. subir el umbral de cobertura a 80 %, fuera de alcance de F1, con fecha y "por confirmar" si no está decidida).
- [ ] T014 [P] [US3] Actualizar `docs/cumplimiento-guia.md`: fila C2 con evidencia (`sonar-project.properties`, pasos en `ci.yml`, SHA del scanner) y pendiente (primer análisis verificado, ruleset sin aplicar), fila C3 (paso de Sonar añadido, aún sin correr en GitHub), cabecera de fecha/commit, y registrar la desviación **C05** (organización personal `jesusjs`) referenciando la ADR 0002. No marcar ✅ nada que no se haya ejecutado en GitHub.
- [ ] T015 [US3] Verificar el badge del README (ya presente desde `47d9463`): `grep -n "JesusJs_the-tractore-store" README.md` apunta al mismo `projectKey` de `sonar-project.properties`. No cambia nada si coincide.
- [ ] T016 [US3] Commit: `git diff --cached --stat` y `docs: record SonarCloud status, local reproduction and dated debt` (sin push).

**Checkpoint**: US1–US3 completas en local.

---

## Phase 6: Polish & Cross-Cutting

- [ ] T017 [P] Revisión final de secretos (SC-004): `git grep -nIiE "sonar.*(token|login)" -- . ':!specs'` y confirmar que solo aparecen referencias `secrets.SONAR_TOKEN` y texto, nunca un valor.
- [ ] T018 [P] Confirmar que `eslint.debt.mjs` no cambió (`git diff main -- eslint.debt.mjs` vacío) y que `pnpm nx run-many -t lint` sigue igual que antes.
- [ ] T019 Informar a la persona dueña, sin ejecutarlo, de lo pendiente que requiere su confirmación: (a) `git push` y PR de prueba (quickstart 5–7: análisis visible, notice en PR sin secreto, cobertura ±1 punto, badge); (b) aplicar el ruleset después del primer análisis; (c) rebase tras fusionar el PR #2 (`chore/f0-base`); (d) confirmar con Quind la política de enviar el código a una organización personal externa.
- [ ] T020 Ejecutar `/review-spec` y luego `/pr` y `/log-practica` según el flujo de CLAUDE.md.

---

## Dependencies & Execution Order

- **Phase 1**: T001 (gate humano) bloquea T005+; T002 es independiente.
- **Phase 2** (T003 → T004) bloquea US1 (el scanner necesita el fichero).
- **US1** (T005 → T006 → T007 → T008 → T009): secuencial, mismo fichero `ci.yml`.
- **US2** y **US3** dependen solo de T001; pueden ir en paralelo a US1 tras la Phase 2 (ficheros distintos), pero T014 debe reflejar el resultado de T006.
- **Polish** tras las historias deseadas.

## Parallel Opportunities

- T002 con T001.
- T010 y T011 (US2); T013 y T014 (US3); T017 y T018 (Polish).
- US2 y US3 en paralelo con US1 si hay más de una persona.

```text
# Ejemplo US3 en paralelo:
Task: "Sección Sonar y deuda con fecha en TESTING.md"
Task: "Fila C2/C3 y C05 en docs/cumplimiento-guia.md"
```

## Implementation Strategy

**MVP = Phase 1 + Phase 2 + US1** (T001–T009): análisis en CI con cobertura. Después US2 (ruleset documentado) y US3 (docs). La verificación en GitHub y la aplicación del ruleset quedan fuera de las tareas ejecutables por Claude: requieren push y confirmación de la persona dueña.

## Notes

- Ninguna tarea hace `git push`, aplica el ruleset ni toca settings de GitHub (FR-010).
- No se pide ni se imprime `SONAR_TOKEN`; si aparece en el chat, avisar y recomendar rotarlo.
- Todo lo diferido lleva fila con fecha en `TESTING.md` o `docs/cumplimiento-guia.md`.
