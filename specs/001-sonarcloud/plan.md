# Implementation Plan: F1 — Análisis de calidad con SonarCloud (C2)

**Branch**: `001-sonarcloud` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: `specs/001-sonarcloud/spec.md` (spec técnica, ciclo sin clarify)

## Summary

Enviar a SonarCloud el código y la cobertura lcov de cada PR y de cada push a `main`, desde el job `main` ya existente de `ci.yml`, sin job nuevo. El enfoque: (1) `sonar-project.properties` en la raíz, (2) dos pasos nuevos en `ci.yml` tras los tests (comprobación del token + scanner), (3) documentación: `TESTING.md`, fila C2 de `docs/cumplimiento-guia.md`, y el `PUT` del ruleset **solo documentado, no ejecutado**. El badge del README ya existe (commit `47d9463`). Decisiones y alternativas en [research.md](./research.md).

## Technical Context

**Language/Version**: YAML (GitHub Actions) y `.properties`; sin código TypeScript nuevo. Node 22 (`.nvmrc`), pnpm 10 (`packageManager`).

**Primary Dependencies**: `SonarSource/sonarqube-scan-action` v9.0.0 (fijada por SHA; ver R-002), `nrwl/nx-set-shas` y acciones ya fijadas en `ci.yml`.

**Storage**: N/A.

**Testing**: no hay lógica que probar con Jest. La verificación es operativa (ver [quickstart.md](./quickstart.md)): lcov generado y con rutas válidas, `actionlint`, análisis visible en SonarCloud tras el primer push autorizado. Cumple el principio III con pre-checks en rojo (ver Constitution Check).

**Target Platform**: GitHub Actions (`ubuntu-latest`) + SonarCloud (plan gratuito, organización `jesusjs`).

**Project Type**: monorepo Nx (config de CI/infra, sin proyecto nuevo ni tag nuevo).

**Performance Goals**: análisis visible en < 10 min desde el inicio del job (SC-001). El job tiene `timeout-minutes: 20`.

**Constraints**: `SONAR_TOKEN` solo como secreto de Actions, nunca en `env` de job completo (R-004); `permissions: contents: read` sin ampliar; sin `git push`, sin tocar settings ni ruleset en GitHub (FR-010).

**Scale/Scope**: 6 proyectos Nx con lcov (`coverage/{apps|packages}/<proyecto>/lcov.info`, rutas `SF:` relativas a la raíz del workspace, verificado); 45,3 % de líneas de partida (277 de 612, `TESTING.md`).

## Constitution Check

*GATE: antes de Phase 0. Re-evaluado tras Phase 1 (misma conclusión).*

| Principio | Estado | Nota |
|---|---|---|
| I. Contrato con el backend | N/A | No toca HTTP. |
| II. Fronteras Nx | OK | Sin proyectos ni imports nuevos. |
| III. Pruebas primero | **OK (pre-checks en rojo)** | No hay código de aplicación nuevo, así que no hay test Jest. Cada artefacto lleva antes una tarea de pre-check que debe fallar (`test -f sonar-project.properties`; `grep sonarqube-scan-action` en `ci.yml`; `test -f docs/github/ruleset-main-with-sonar.json` (obsoleto, R-008)), y la tarea de validación posterior la vuelve verde. La cobertura de los proyectos no se toca. |
| IV. Estado entre MFEs | N/A | |
| V. Design system | N/A | |
| VI. Seguridad proporcionada | OK | Acción por SHA con tag en comentario, `permissions` mínimos, `persist-credentials: false`, token solo en el paso que lo usa y nunca impreso. |
| VII. Simplicidad y deuda | OK | Un paso en el job existente; deuda con fecha a `TESTING.md` / `cumplimiento-guia.md`; nada en `eslint.debt.mjs`. |
| VIII. Entregable y operable | OK | El Quality Gate bloquea desde el job `main` (`sonar.qualitygate.wait`); el ruleset no se modifica (R-008). Riesgo aceptado: forks y Dependabot pasan sin gate. |
| Gobernanza (desviación de la guía exige ADR) | **Resuelto (2026-12-16)** | La ADR 0002 está *aceptada*: mentor aceptó la desviación en el backend (PR #3, ADR 0010); motivo: repos en la cuenta personal de GitHub. |

Sin violaciones que requieran "Complexity Tracking".

## Project Structure

### Documentation (this feature)

```text
specs/001-sonarcloud/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── sonar-project.properties.md   # contrato del fichero de configuración
│   ├── ci-sonar-steps.md             # contrato de los pasos de ci.yml
│   └── ruleset-put.md                # PUT documentado (no ejecutado)
├── checklists/requirements.md
└── tasks.md                          # lo genera /speckit-tasks
```

### Source Code (repository root)

```text
sonar-project.properties              # NUEVO
.github/workflows/ci.yml              # MODIFICADO: 2 pasos tras `Test with coverage (all)` y antes de `Build (all)`, con `if: ${{ !cancelled() }}`
TESTING.md                            # MODIFICADO: sección Sonar, procedimiento del ruleset (destino único) y deuda con fecha
docs/cumplimiento-guia.md             # MODIFICADO: fila C2 (y C3 parcial) + C05
docs/github/ruleset-main.json         # MODIFICADO: solo añade `"id": 29736182` (documental; no se envía como cuerpo de `PUT` sin comprobar antes que la API lo tolera)
docs/github/ruleset-main-with-sonar.json  # (eliminado el 2026-12-17, ver research.md R-008)
.specify/memory/constitution.md       # ALCANCE AMPLIADO (spec.md): enmienda 1.1.0, ADR 0001 y ADR 0003, propuestas por Oscar para este PR tras fusionar el #2
docs/adr/0002-sonarcloud-organizacion-personal.md  # pasa a "aceptada" (decisión tuya)
README.md                             # ya tiene el badge (47d9463); solo verificar
```

**Structure Decision**: sin proyectos nuevos; todo en la raíz del workspace y `.github/`. El scanner analiza todo el proyecto desde la raíz, acotado por `sonar.exclusions`; los lcov usan rutas relativas a ella.

## Riesgos que el plan hace visibles

1. *(Superado el 2026-12-17: el gate bloquea desde el job `main`, sin check propio en el ruleset; el riesgo pasa a ser que Dependabot/forks pasan sin gate. Ver `research.md` R-008.)* **Check requerido que nunca se reporta**: si el ruleset exige "SonarCloud Code Analysis" y un PR de Dependabot o de fork no se analiza (sin secreto), ese check no aparece y el PR **no se puede fusionar**. Decisión (2026-12-16): se exige el check igualmente, sin bypass; esos PR se aplican a mano según `TESTING.md` hasta la issue #15 del backend. Se documenta en `contracts/ruleset-put.md`.
2. **Orden de aplicación del ruleset**: el check solo existe tras el primer análisis; aplicar el `PUT` antes bloquea todos los PR.
3. **Cobertura parcial en PR (`affected`)**: el gate de Sonar mide código nuevo, así que es coherente; el valor de `main` (run-many) es el agregado de referencia.
4. *(Superado el 2026-12-17: confirmado en los runs del PR #3.)* **Scanner y SonarCloud**: R-002 asume que la acción v9 sirve para SonarCloud sin `sonar.host.url`.
5. **Confidencialidad**: el código se envía a una organización personal externa a Quind; la ADR 0002 ya lo señala. Riesgo aceptado por el autor: repo público, proyecto de aprendizaje sin datos de clientes (registrado en la ADR 0002).
