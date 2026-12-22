---

description: "Task list for F1 — Análisis de calidad con SonarCloud (C2)"
---

# Tasks: F1 — Análisis de calidad con SonarCloud (C2)

**Input**: `specs/001-sonarcloud/` (spec.md, plan.md, research.md, data-model.md, contracts/, quickstart.md)

**Prerequisites**: plan.md, spec.md. Rama: `001-sonarcloud`.

**Tests (principio III, opción "pre-check en rojo")**: no hay código de aplicación nuevo, así que no se escriben tests Jest. En su lugar, **antes** de cada tarea que crea o modifica un artefacto, una tarea "Pre-check (rojo)" ejecuta la comprobación que debe **fallar** y se anota el resultado; la tarea de validación posterior ejecuta la misma comprobación y debe pasar (verde). Los escenarios completos están en `quickstart.md`.

**Organization**: por historia de usuario (US1 P1, US2 P2, US3 P3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: paralelizable (ficheros distintos, sin dependencias)
- Reglas del repo (CLAUDE.md): sin `git push`, sin tocar settings/ruleset en GitHub, nada en `eslint.debt.mjs`, commits en inglés (conventional commits) sin `Co-Authored-By`; antes de cada commit `git diff --cached --stat`; scripts de edición con `set -euo pipefail`. Nunca imprimir ni escribir el valor de `SONAR_TOKEN`.
- **Estados**: `[x]` hecha · `[ ]` pendiente u omitida (con motivo) · `[~]` obsoleta: superada por una decisión posterior (R-008), no se ejecuta.

---

## Phase 1: Setup

**Purpose**: gobernanza y línea base.

- [x] T001 **GATE (decisión humana)**: ADR 0002 aceptada el 2026-12-16 (`docs/adr/0002-sonarcloud-organizacion-personal.md`). Motivo: los repos viven en la cuenta personal de GitHub `JesusJs` y una organización de SonarCloud se vincula a una cuenta u organización de GitHub; usar la de Quind exigiría mover el repo. El mentor aceptó la misma desviación para el backend al aprobar el PR #3 con la ADR 0010 (meet4). Confidencialidad: repo público, proyecto de aprendizaje sin datos de clientes, riesgo aceptado. Dependabot y forks: el check se exige como en el backend, sus PR se aplican a mano según `TESTING.md` hasta la issue #15 del backend, sin bypass. **Bloquea T003 y todas las tareas siguientes que tocan ficheros.**
- [x] T002 Verificar la línea base local (2026-12-16: 6 lcov, `SF:` relativos; `mfe-checkout` genera lcov sin ficheros; `pnpm install` abortó por falta de TTY y se usó el `node_modules` existente): `pnpm install --frozen-lockfile` y `pnpm nx run-many -t test --configuration=ci --parallel=3`; confirmar con `find coverage -name lcov.info` que hay 6 ficheros y con `grep -m1 '^SF:' "$(find coverage -name lcov.info | head -1)"` que los `SF:` son relativos a la raíz (quickstart paso 1).

**Checkpoint**: ADR aceptada y lcov local verificado.

---

## Phase 2: Foundational

**Purpose**: la configuración del scanner, de la que depende US1.

- [x] T003 Pre-check (rojo) de la configuración: `test -f sonar-project.properties` debe **fallar** (exit ≠ 0) y `git grep -n "sonar.projectKey" -- ':!specs'` no debe devolver nada. Anotar el resultado rojo en el mensaje de commit o en las notas de la sesión.
- [x] T004 Crear `sonar-project.properties` en la raíz con exactamente el contenido de `specs/001-sonarcloud/contracts/sonar-project.properties.md` (`sonar.organization=jesusjs`, `sonar.projectKey=JesusJs_the-tractore-store`, ~~`sonar.sources=apps,packages`~~ (quitado el 2026-12-17), `sonar.exclusions`, `sonar.coverage.exclusions`, `sonar.javascript.lcov.reportPaths=coverage/**/lcov.info`). Sin token ni URL con credenciales.
- [x] T005 Validar (verde) T004: `test -f sonar-project.properties` pasa; el `projectKey` coincide con el badge (`grep -n "JesusJs_the-tractore-store" README.md sonar-project.properties`); `git grep -nIE "sonar.*(token|login)\s*[:=]\s*[A-Za-z0-9]{20,}"` devuelve 0 (quickstart paso 3, SC-004).

**Checkpoint**: configuración del scanner lista y sin secretos.

---

## Phase 3: User Story 1 - Análisis y cobertura en cada PR y en `main` (Priority: P1) 🎯 MVP

**Goal**: cada PR y push a `main` envía código y lcov a SonarCloud tras los tests.

**Independent Test**: PR de prueba (con push autorizado por la persona dueña): el job muestra `SonarCloud scan` tras los tests y SonarCloud muestra cobertura ≠ 0.

### Implementation for User Story 1

- [x] T006 [US1] Pre-check (rojo) de `ci.yml`: `grep -n "sonarqube-scan-action\|sonar_gate" .github/workflows/ci.yml` debe devolver **nada** (exit 1). Ejecutar también `actionlint .github/workflows/ci.yml` como línea base (si está instalado) y anotar que pasa sin hallazgos.
- [x] T007 [US1] En `.github/workflows/ci.yml`, job `main`, insertar **después** de `Test with coverage (all)` y **antes** de `Build (all)` el paso `Check Sonar token` (`id: sonar_gate`, `if: ${{ !cancelled() }}`) con `env: SONAR_TOKEN: ${{ secrets.SONAR_TOKEN }}` solo en este paso: escribe `enabled=true|false` en `$GITHUB_OUTPUT`; si falta, emite `::notice::` explicando que se omite el análisis (fork/Dependabot); nunca imprime el valor (contrato `contracts/ci-sonar-steps.md`). Efecto conocido: en PR el paso queda después de `Build (affected)`, y gracias a `!cancelled()` se ejecuta aunque un paso anterior haya fallado.
- [x] T008 [US1] En `.github/workflows/ci.yml`, a continuación de T007 (mismo fichero, no paralelizable), añadir el paso `SonarCloud scan` con `if: ${{ !cancelled() && steps.sonar_gate.outputs.enabled == 'true' }}`, `uses: SonarSource/sonarqube-scan-action@df8fcbf68e4d0aa897a60b23717c13dec6bfe079 # v9.0.0`, `env: SONAR_TOKEN: ${{ secrets.SONAR_TOKEN }}` solo en el paso, **sin** `continue-on-error`. No tocar `permissions`, `concurrency` ni `fetch-depth: 0`. Si el primer análisis real falla por URL, añadir `SONAR_HOST_URL: https://sonarcloud.io` al `env` del paso (research R-002; no asumirlo antes).
- [x] T009 [US1] (actionlint no instalado: validado con parseo YAML y revisión del diff) Validar (verde) T007–T008: `actionlint .github/workflows/ci.yml` pasa (si no está instalado, revisar `git diff .github/workflows/ci.yml`); el grep de T006 ahora encuentra ambos pasos; el orden en el fichero es `Test with coverage (all)` → `Check Sonar token` → `SonarCloud scan` → `Build (all)`; SHA con `# v9.0.0`; `grep -n "SONAR_TOKEN" .github/workflows/ci.yml` solo aparece en los 2 pasos (no en `env` de job ni de workflow).
- [ ] T010 [US1] **Omitida: `SONAR_TOKEN` no está exportado en el shell de la persona dueña (no se pide ni se escribe en el chat).** Validar cobertura local contra el scanner (opcional, quickstart paso 4): `docker run --rm -e SONAR_TOKEN -v "$PWD":/usr/src sonarsource/sonar-scanner-cli`.
- [x] T011 [US1] Commit de T004 y T007–T008: `git diff --cached --stat`, comprobar que coincide con el mensaje, y `ci: add SonarCloud analysis step after tests` (sin push).

**Checkpoint**: US1 verificada en el PR #3: gate en `PASSED` (run 50330591748, sin tests ni lcov porque solo cambiaba documentación y configuración) y cobertura ≠ 0 en el análisis del 2026-12-17 sobre `f9afde2` (run 50092702317, 282 de 596 líneas); los pasos 6–7 del quickstart quedan para Dependabot y para el primer run en `main` tras el merge (ver T023).

---

## Phase 4: User Story 2 - Quality Gate como check obligatorio (Priority: P2)

**Goal**: *(Reorientada el 2026-12-17, R-008)* el Quality Gate bloquea desde el job `main` con `sonar.qualitygate.wait=true`; el ruleset `29736182` (el del front, confirmado) no se modifica. Las tareas T012–T016 describían un borrador de ruleset que se eliminó.

**Independent Test**: `sonar-project.properties` contiene `sonar.qualitygate.wait=true` y `sonar.qualitygate.timeout=300` (FR-011); `git diff main -- .github docs/github` no añade ningún check al ruleset; ningún `gh api -X PUT` ejecutado.

### Implementation for User Story 2

- [~] T012 **(OBSOLETA, superada por R-008, 2026-12-17: el borrador `ruleset-main-with-sonar.json` se eliminó)** [P] [US2] Pre-check (rojo): `test -f docs/github/ruleset-main-with-sonar.json` debe **fallar**; anotar `git diff --quiet HEAD -- docs/github/ruleset-main.json` (debe pasar ahora y seguir pasando al final).
- [~] T013 **(OBSOLETA, superada por R-008, 2026-12-17: el borrador `ruleset-main-with-sonar.json` se eliminó)** [US2] *(El borrador se eliminó el 2026-12-17: research.md R-008.)* Crear `docs/github/ruleset-main-with-sonar.json` copiando `docs/github/ruleset-main.json` (que ya lleva `"id": 29736182`) y añadiendo `{ "context": "SonarCloud Code Analysis", "integration_id": 12526 }` a `required_status_checks` junto al check `main` (`integration_id` 15368). **No modificar `ruleset-main.json`.** Validar que parsea: `node -e 'JSON.parse(require("fs").readFileSync("docs/github/ruleset-main-with-sonar.json","utf8"))'`. JSON no admite comentarios: la nota de orden va en `TESTING.md` (T015).
- [~] T014 **(OBSOLETA, superada por R-008, 2026-12-17: el borrador `ruleset-main-with-sonar.json` se eliminó)** [US2] Validar (verde): el JSON nuevo parsea y contiene ambos checks; `git diff --quiet HEAD -- docs/github/ruleset-main.json` sigue pasando; no se ejecutó ningún `gh api` de escritura.
- [~] T015 **(OBSOLETA, superada por R-008, 2026-12-17: el borrador `ruleset-main-with-sonar.json` se eliminó)** [US2] En `TESTING.md` (sección "Análisis SonarCloud", se completa en T017; si T017 aún no existe, crear la sección) documentar el procedimiento de `specs/001-sonarcloud/contracts/ruleset-put.md` para `docs/github/ruleset-main-with-sonar.json`: el id `29736182` es el del front (confirmado); **aplicar solo después del primer análisis en verde** (el check no existe antes y bloquearía todos los PR) y con confirmación explícita en el chat; el `PUT` reemplaza todas las reglas, partir del ruleset vivo; riesgo de PR de Dependabot/forks sin check, sin bypass.
- [~] T016 **(OBSOLETA, superada por R-008, 2026-12-17: el borrador `ruleset-main-with-sonar.json` se eliminó)** [US2] Commit: `git diff --cached --stat` y `docs: add ruleset draft with SonarCloud required check` (sin push).

**Checkpoint**: US2 queda cubierta por `sonar.qualitygate.wait` (FR-011) y por `TESTING.md` («Quality Gate y ruleset»); no hay ruleset que aplicar.

---

## Phase 5: User Story 3 - Trazabilidad y visibilidad (Priority: P3)

**Goal**: documentación y badge reflejan el estado real de C2 y la deuda.

**Independent Test**: README con badge al proyecto correcto; `cumplimiento-guia.md` C2 con evidencia; `TESTING.md` con análisis, reproducción local y deuda con fecha.

### Implementation for User Story 3

- [x] T017 [US3] Completar en `TESTING.md` (misma sección que T015, mismo fichero: va después) "Análisis SonarCloud": qué se envía (lcov agregado); diferencia PR (`affected`, cobertura parcial; el gate mide código nuevo) vs `main` (`run-many`, referencia 45,3 %); posición del paso en `ci.yml` y que corre con `!cancelled()` (un test fallido no impide enviar el análisis); cómo reproducirlo localmente (quickstart paso 4, sin escribir el token); procedimiento manual para los PR de Dependabot/forks (sin análisis; el check se exige igual, sin bypass, hasta la issue #15 del backend); y una fila en "Deuda técnica con fecha" (p. ej. umbral de cobertura 80 %, fuera de alcance de F1, "por confirmar" si no hay fecha decidida). Alinear también la ruta de los informes (`coverage/{apps|packages}/<proyecto>/lcov.info`).
- [x] T018 [P] [US3] Actualizar `docs/cumplimiento-guia.md`: fila C2 con evidencia (`sonar-project.properties`, pasos en `ci.yml`, SHA del scanner) y pendiente (primer análisis verificado, ruleset sin aplicar); fila C3 (paso de Sonar añadido, aún sin correr en GitHub); cabecera de fecha/commit; y una fila nueva para la desviación de organización personal `jesusjs` con el identificador **C05** (equivalente al C05 de `docs/requisitos.md` del backend) referenciando la ADR 0002. No marcar ✅ nada que no se haya ejecutado en GitHub.
- [x] T019 [US3] Verificar el badge del README: este diff lo añade respecto a `main` (+2 líneas; en esta rama viene de `47d9463`). `grep -n "JesusJs_the-tractore-store" README.md` apunta al mismo `projectKey` de `sonar-project.properties`.
- [x] T020 [US3] Commit: `git diff --cached --stat` y `docs: record SonarCloud status, local reproduction and dated debt` (sin push).

**Checkpoint**: US1–US3 completas en local.

---

## Phase 6: Polish & Cross-Cutting

- [x] T021 [P] (2026-12-16: solo referencias `secrets.SONAR_TOKEN` y texto; `eslint.debt.mjs` no tocado por F1, el diff contra `main` viene de F0; lint 6/6 OK) Revisión final de secretos (SC-004): `git grep -nIiE "sonar.*(token|login)"` **incluyendo `specs/`** y confirmar que solo aparecen referencias `secrets.SONAR_TOKEN` y texto, nunca un valor. Confirmar además que `eslint.debt.mjs` no cambió (`git diff main -- eslint.debt.mjs` vacío) y que `pnpm nx run-many -t lint` sigue igual que antes.
- [x] T022 [P] (2026-12-16: 4 builds OK) Verificar con `pnpm nx run-many -t build --configuration=production` que los cuatro builds de producción pasan (principio VII: cambios de configuración compartida).
- [x] T023 Informar a la persona dueña, sin ejecutarlo:
  - **Lista previa al push** (ajustes manuales, comprobar antes de autorizar el push): (1) Automatic Analysis desactivado en el proyecto de SonarCloud (FR-005); (2) `SONAR_TOKEN` existe solo como secreto de Actions y **no** como secreto de Dependabot (FR-004); (3) la app `sonarqubecloud` está instalada en el repo; (4) `git grep` de secretos limpio (T021).
  - **Verificado en el PR #3** (run 50330591748): SC-001 (análisis visible, job `main` en 1 min 20 s) y el caso positivo de SC-003 (`QUALITY GATE STATUS: PASSED`).
  - **Pendiente**: SC-002 (cobertura de `main` ≈ agregado de `TESTING.md` ±1 punto) y SC-005 (badge con estado válido), con el primer run en `main` tras el merge; SC-003, caso negativo (un gate en rojo hace fallar el job `main`; forks y Dependabot exceptuados), 2026-12-30.
  - **Otras acciones suyas**: ninguna sobre el rebase (el PR #2 está fusionado y la rama al día con `main`). Ya no hay ruleset que aplicar (R-008).
- [ ] T024 Ejecutar `/review-spec` y luego `/pr` y `/log-practica` según el flujo de CLAUDE.md.

---

## Dependencies & Execution Order

- **T001 (gate, ya cumplido)** bloquea desde T003 en adelante; T002 es independiente.
- **Phase 2**: T003 → T004 → T005; bloquea US1 (el scanner necesita el fichero).
- **US1**: T006 → T007 → T008 → T009 → T010 → T011, secuencial (mismo fichero `ci.yml`).
- **US2**: T012 → T013 → T014 → T015 → T016. T015 y T017 editan `TESTING.md`: T017 va después de T015.
- **US3**: T017 → T020; T018 y T019 en paralelo con T017 (ficheros distintos); T018 debe reflejar el resultado de T008.
- **Polish**: tras las historias deseadas; T023 al final de la implementación.

## Parallel Opportunities

- T002 con T003.
- T012 con T006 (ficheros distintos), y US2 completa en paralelo a US1 tras la Phase 2.
- T018 con T017 (US3); T021 con T022 (Polish).

```text
# Ejemplo US3 en paralelo:
Task: "Sección Sonar y deuda con fecha en TESTING.md"
Task: "Fila C2/C3 y C05 en docs/cumplimiento-guia.md"
```

## Implementation Strategy

**MVP = Phase 1 + Phase 2 + US1** (T001–T011): análisis en CI con cobertura. Después US2 (el gate bloquea desde `main`, sin ruleset; T012–T016 obsoletas) y US3 (docs). La verificación en GitHub queda fuera de las tareas ejecutables por Claude: requieren push y confirmación de la persona dueña.

## Notes

- Ninguna tarea hace `git push` ni toca settings de GitHub (FR-010).
- No se pide ni se imprime `SONAR_TOKEN`; si aparece en el chat, avisar y recomendar rotarlo.
- Todo lo diferido lleva fila con fecha en `TESTING.md` o `docs/cumplimiento-guia.md`.
