# Feature Specification: F1 — Análisis de calidad con SonarCloud (C2)

**Feature Branch**: `001-sonarcloud` (apilada sobre `chore/f0-base`; PR #2 aún sin fusionar)

**Created**: 2026-12-16

**Status**: Draft

**Input**: "F1 del front: SonarCloud (spec técnica, ciclo ligero sin clarify ni analyze)…"

> **Naturaleza de la spec**: es una spec técnica de infraestructura/CI pedida explícitamente así; por eso los requisitos nombran herramientas (SonarCloud, GitHub Actions, ruleset). El ciclo es ligero: sin `/speckit-clarify` ni `/speckit-analyze`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Análisis y cobertura en cada PR y en `main` (Priority: P1)

Como persona que desarrolla en el front, quiero que cada PR y cada push a `main` envíe a SonarCloud el código fuente y la cobertura (lcov), para ver bugs, vulnerabilidades, code smells y cobertura sin salir del PR.

**Why this priority**: es el núcleo de C2; sin análisis no hay Quality Gate ni badge.

**Independent Test**: abrir un PR de prueba y comprobar que el job de CI ejecuta el análisis tras los tests con cobertura y que el proyecto en SonarCloud muestra el análisis de esa rama/PR con porcentaje de cobertura distinto de 0.

**Acceptance Scenarios**:

1. **Given** un PR con cambios, **When** corre la CI, **Then** los tests se ejecutan solo sobre lo `affected`, se genera `coverage/**/lcov.info` y el análisis se envía tras ellos.
2. **Given** un push a `main`, **When** corre la CI, **Then** los tests corren sobre todos los proyectos (`run-many`) y el análisis se envía con la cobertura agregada.
3. **Given** cualquier ejecución, **When** se hace checkout, **Then** el historial es completo (`fetch-depth: 0`) para que SonarCloud calcule código nuevo y blame.
4. **Given** un PR desde un fork o de Dependabot sin acceso al secreto, **When** corre la CI, **Then** el paso de análisis se omite de forma explícita sin romper el resto del pipeline.

---

### User Story 2 - Quality Gate como check obligatorio (Priority: P2)

Como responsable del repo, quiero que el Quality Gate "Sonar way" bloquee el merge a `main` cuando falle, para que la calidad del código nuevo no se degrade.

**Why this priority**: convierte el análisis en control; depende de P1.

**Independent Test**: existe un borrador de ruleset y un `PUT` documentado con el check; tras aplicarlo manualmente (decisión de la persona dueña, después del primer análisis verde), un PR cuyo gate falla no puede fusionarse.

**Acceptance Scenarios**:

1. *(Reemplazado el 2026-12-17: el gate bloquea desde el job `main`; ver `research.md` R-008.)* **Given** el ruleset `29736182` (el del front, confirmado, creado el 2026-12-16), **When** se revisan el borrador `docs/github/ruleset-main-with-sonar.json` y el `PUT` documentado en `TESTING.md`, **Then** ambos incluyen el check de Quality Gate con su `integration_id` como requerido.
2. **Given** el documento con el `PUT`, **When** la persona dueña del repo lo revisa, **Then** puede aplicarlo con su confirmación; esta feature **no lo ejecuta**.

---

### User Story 3 - Trazabilidad y visibilidad (Priority: P3)

Como persona que revisa el estado del proyecto, quiero ver el badge del Quality Gate en el README y el estado de C2 y la deuda actualizados en la documentación.

**Why this priority**: cierra el ciclo documental exigido por el proyecto.

**Independent Test**: el README muestra el badge apuntando al proyecto correcto; `docs/cumplimiento-guia.md` marca C2 con evidencia; `TESTING.md` describe el análisis y la deuda con fecha.

**Acceptance Scenarios**:

1. **Given** el README, **When** se renderiza en GitHub, **Then** el badge resuelve al estado actual del Quality Gate de `main`.
2. **Given** `docs/cumplimiento-guia.md`, **When** se lee la fila C2, **Then** refleja el estado real, la desviación de organización personal y lo pendiente (aplicar ruleset, verificar primer análisis).

### Edge Cases

- `SONAR_TOKEN` ausente o inválido: el análisis falla con mensaje claro; no se imprime el token en logs.
- Un proyecto sin lcov (p. ej. `mfe-checkout`, 0 tests): no debe romper el análisis; queda como cobertura 0 / deuda ya registrada.
- Con `affected` en PR, la cobertura puede ser parcial: se documenta que el gate de cobertura se mide sobre código nuevo.
- Automatic Analysis activo por error: provocaría análisis duplicado y fallo del scanner; debe quedar desactivado.
- Rutas de lcov relativas a cada proyecto: deben resolverse bien contra la raíz del proyecto (sin `sonar.sources`).
- Dependabot: sus workflows no reciben secretos de Actions; el token no se registra como secreto de Dependabot.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El repo MUST incluir un `sonar-project.properties` con organización `jesusjs`, project key `JesusJs_the-tractore-store` y `sonar.javascript.lcov.reportPaths=coverage/**/lcov.info`, **sin** `sonar.sources` (el alcance lo acotan `sonar.exclusions`; ver `research.md`).
- **FR-002**: El análisis MUST excluir `node_modules`, `dist`, `coverage`, `*.spec.ts`, stories y `main.ts`.
- **FR-003**: `ci.yml` MUST ejecutar el análisis **después** de los tests con cobertura, con `fetch-depth: 0`; en PR sobre `affected`, en `main` con `run-many`.
- **FR-004**: `SONAR_TOKEN` MUST existir solo como secreto de Actions (ya creado), nunca en Dependabot, nunca en el repo, y no debe aparecer en logs ni en la documentación.
- **FR-005**: Automatic Analysis MUST permanecer desactivado en SonarCloud; se documenta como desviación de la guía (organización personal, igual que el backend, C05) y requiere ADR/registro según la constitución.
- **FR-006** (reemplazado el 2026-12-17, ver `research.md` R-008: el gate bloquea desde el job `main` y no se toca el ruleset; texto original): La documentación (`TESTING.md`) y el borrador `docs/github/ruleset-main-with-sonar.json` (eliminado) MUST entregar el `PUT` al ruleset `29736182` que añade el check del Quality Gate "Sonar way" con su `integration_id`; **no se ejecuta** sin confirmación explícita en el chat.
- **FR-007**: `TESTING.md` MUST describir el análisis de Sonar, cómo reproducirlo localmente y la deuda con fecha (p. ej. umbral de cobertura).
- **FR-008**: `docs/cumplimiento-guia.md` MUST actualizar la fila C2 con evidencia verificable y lo pendiente.
- **FR-009**: El README MUST mostrar el badge del Quality Gate.
- **FR-010**: Ninguna regla se añade a `eslint.debt.mjs`; no hay `git push` ni cambios en settings de GitHub desde esta feature.

### Key Entities

- **Proyecto SonarCloud**: organización `jesusjs`, project key `JesusJs_the-tractore-store`, Automatic Analysis desactivado.
- **Informe de cobertura (lcov)**: uno por proyecto Nx en `coverage/<proyecto>/lcov.info`.
- **Ruleset `29736182`**: reglas de protección de `main`; recibe el check requerido.
- **Secreto `SONAR_TOKEN`**: credencial de Actions, no visible.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** *(verificación pendiente de push autorizado)*: El 100 % de los PR y pushes a `main` ejecutados en CI producen un análisis visible en SonarCloud en menos de 10 minutos desde el inicio del job.
- **SC-002** *(pendiente de push autorizado)*: La cobertura mostrada en SonarCloud para `main` coincide (±1 punto) con el agregado de lcov reportado en `TESTING.md` (58,4 % líneas a 2026-12-10).
- **SC-003** *(pendiente de aplicar el ruleset, acción de la persona dueña)*: Tras aplicar el ruleset, 0 PR con Quality Gate fallido pueden fusionarse.
- **SC-004**: 0 apariciones del valor del token en repo, logs y documentación (revisión por búsqueda).
- **SC-005** *(pendiente de push autorizado)*: El badge del README resuelve con estado válido (no "not found") en la primera ejecución en `main`.

## Assumptions

- La organización `jesusjs` y el proyecto ya existen en SonarCloud; el token ya está creado como secreto de Actions.
- La CI aún no ha corrido en GitHub (según `docs/cumplimiento-guia.md`), por lo que la verificación end-to-end depende de un push que la persona dueña autorice.
- El Quality Gate es el predeterminado "Sonar way" (enfocado en código nuevo).
- *(Descartado el 2026-12-17: la app no publica ese check en este repo; ver `research.md` R-008.)* El check requerido es "SonarCloud Code Analysis", de la app `sonarqubecloud` de GitHub, con `integration_id` 12526 (el mismo que usa el backend). El `PUT` del ruleset `29736182` (el del front, confirmado) lo usa tal cual; falta solo confirmar que el nombre del check coincide tras el primer análisis.
- Esta rama se rebasará/ajustará cuando se fusione el PR #2 de `chore/f0-base`.
- Fuera de alcance: subir umbral de cobertura a 80 %, E2E, y consumir el carrito del backend.
