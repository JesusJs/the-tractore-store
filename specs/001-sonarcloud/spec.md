# Feature Specification: F1 — Análisis de calidad con SonarCloud (C2)

**Feature Branch**: `001-sonarcloud` (PR #2 de `chore/f0-base` fusionado; rama al día con `main`)

**Created**: 2026-12-16

**Status**: Implementada (PR #3)

**Input**: "F1 del front: SonarCloud (spec técnica, ciclo sin clarify)…"

> **Naturaleza de la spec**: es una spec técnica de infraestructura/CI pedida explícitamente así; por eso los requisitos nombran herramientas (SonarCloud, GitHub Actions, ruleset). El ciclo real fue: specify → plan → tasks → analyze (correcciones en `425e460`, 2026-12-16) → implement, más `/review-spec` el 2026-12-18. No hubo `/speckit-clarify`: tras el checklist de calidad no quedaban `[NEEDS CLARIFICATION]` (FR-001 resuelto).

> **Alcance ampliado (decisión del autor, 2026-12-18)**: este PR incluye también la enmienda 1.1.0 de la constitución con su ADR 0003, y el ajuste de cifras de lint, cobertura y fechas en `TESTING.md` y `docs/cumplimiento-guia.md`. No son requisitos de F1: se aceptan en este PR porque Oscar propuso incluirlas aquí tras fusionar el PR #2 (revisión 001, hallazgo 8).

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

### User Story 2 - El Quality Gate bloquea desde el job `main` (Priority: P2)

Como responsable del repo, quiero que el Quality Gate "Sonar way" haga fallar el job `main` cuando no pase, para que la calidad del código nuevo no se degrade sin tocar el ruleset (R-008).

**Why this priority**: convierte el análisis en control; depende de P1.

**Independent Test**: `sonar-project.properties` fija `sonar.qualitygate.wait=true` y `sonar.qualitygate.timeout=300`; con un PR cuyo gate falle (requiere push autorizado), el paso `SonarCloud scan` y el job `main` fallan y el log no muestra `QUALITY GATE STATUS: PASSED`.

**Acceptance Scenarios**:

1. **Given** `sonar-project.properties`, **When** se revisa, **Then** contiene `sonar.qualitygate.wait=true` y `sonar.qualitygate.timeout=300` (FR-011; reemplaza al borrador de ruleset descartado el 2026-12-17, `research.md` R-008).
2. **Given** un PR con `SONAR_TOKEN` disponible y un Quality Gate en rojo, **When** corre el job `main`, **Then** el paso `SonarCloud scan` falla y con él el job (verificable tras el primer push autorizado). **Given** un PR de fork o de Dependabot sin secreto, **Then** el scan se omite y el job pasa sin gate (límite aceptado hasta la issue #15 del backend).

---

### User Story 3 - Trazabilidad y visibilidad (Priority: P3)

Como persona que revisa el estado del proyecto, quiero ver el badge del Quality Gate en el README y el estado de C2 y la deuda actualizados en la documentación.

**Why this priority**: cierra el ciclo documental exigido por el proyecto.

**Independent Test**: el README muestra el badge apuntando al proyecto correcto; `docs/cumplimiento-guia.md` marca C2 con evidencia; `TESTING.md` describe el análisis y la deuda con fecha.

**Acceptance Scenarios**:

1. **Given** el README, **When** se renderiza en GitHub, **Then** el badge resuelve al estado actual del Quality Gate de `main`.
2. **Given** `docs/cumplimiento-guia.md`, **When** se lee la fila C2, **Then** refleja el estado real, la desviación de organización personal y lo pendiente (verificar el primer análisis y que el gate bloquea desde `main`).

### Edge Cases

- `SONAR_TOKEN` ausente o inválido: el análisis falla con mensaje claro; no se imprime el token en logs.
- Un proyecto con poca cobertura (p. ej. `mfe-checkout`: 6 tests de guards y 8,6 % según `TESTING.md`): no debe romper el análisis; su cobertura baja ya está registrada como deuda.
- Con `affected` en PR, la cobertura puede ser parcial: se documenta que el gate de cobertura se mide sobre código nuevo.
- Automatic Analysis activo por error: provocaría análisis duplicado y fallo del scanner; debe quedar desactivado.
- Rutas de lcov relativas a cada proyecto: deben resolverse bien contra la raíz del proyecto (sin `sonar.sources`).
- Dependabot: sus workflows no reciben secretos de Actions; el token no se registra como secreto de Dependabot.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El repo MUST incluir un `sonar-project.properties` con organización `jesusjs`, project key `JesusJs_the-tractore-store` y `sonar.javascript.lcov.reportPaths=coverage/**/lcov.info`, **sin** `sonar.sources` (el alcance lo acotan `sonar.exclusions`; ver `research.md`).
- **FR-002**: El análisis MUST excluir `node_modules`, `dist`, `coverage`, `*.spec.ts`, stories y `main.ts`. La lista vigente y completa es la de `contracts/sonar-project.properties.md`, que es la fuente única (incluye `.specify`, `.claude`, `.github`, `specs`, `docs`, `bootstrap.ts`, `test-setup.ts` y `sonar.coverage.exclusions` para ficheros de configuración).
- **FR-003**: `ci.yml` MUST ejecutar el análisis **después** de los tests con cobertura, con `fetch-depth: 0`; en PR sobre `affected`, en `main` con `run-many`.
- **FR-004**: `SONAR_TOKEN` MUST existir solo como secreto de Actions (ya creado), nunca en Dependabot, nunca en el repo, y no debe aparecer en logs ni en la documentación.
- **FR-005**: Automatic Analysis MUST permanecer desactivado en SonarCloud; se documenta como desviación de la guía (organización personal, igual que el backend, C05) y requiere ADR/registro según la constitución.
- **FR-006** (reemplazado el 2026-12-17, ver `research.md` R-008): el Quality Gate "Sonar way" MUST bloquear desde el job `main` mediante `sonar.qualitygate.wait=true`; el ruleset `29736182` NO se modifica y NO se exige el check "SonarCloud Code Analysis" (la app no lo publica en este repo).
- **FR-007**: `TESTING.md` MUST describir el análisis de Sonar, cómo reproducirlo localmente y la deuda con fecha (p. ej. umbral de cobertura).
- **FR-008**: `docs/cumplimiento-guia.md` MUST actualizar la fila C2 con evidencia verificable y lo pendiente.
- **FR-009**: El README MUST mostrar el badge del Quality Gate.
- **FR-010**: Ninguna regla se añade a `eslint.debt.mjs`; no hay `git push` ni cambios en settings de GitHub desde esta feature.
- **FR-011**: `sonar-project.properties` MUST fijar `sonar.qualitygate.wait=true` y `sonar.qualitygate.timeout=300`. Efecto: el scanner espera el resultado (hasta 300 s) y un gate en rojo hace fallar el paso `SonarCloud scan` y el job `main`, aunque lint, test y build pasen. Límite: sin `SONAR_TOKEN` (forks, Dependabot) el scan se omite y no hay gate. La duración del job sigue dentro de `timeout-minutes: 20`. La prueba solo es posible tras el primer push autorizado (log: `QUALITY GATE STATUS`).

### Key Entities

- **Proyecto SonarCloud**: organización `jesusjs`, project key `JesusJs_the-tractore-store`, Automatic Analysis desactivado.
- **Informe de cobertura (lcov)**: uno por proyecto Nx en `coverage/<proyecto>/lcov.info`.
- **Ruleset `29736182`**: reglas de protección de `main`; NO cambia en esta feature (solo se le añadió el `id` al borrador documental).
- **Secreto `SONAR_TOKEN`**: credencial de Actions, no visible.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001** *(verificado en el PR #3: run 50330591748, `QUALITY GATE STATUS: PASSED`, job `main` en 1 min 20 s)*: El 100 % de los PR y pushes a `main` ejecutados en CI producen un análisis visible en SonarCloud en menos de 10 minutos desde el inicio del job.
- **SC-002** *(se verifica con el primer run en `main` tras el merge)*: La cobertura de líneas («Line coverage») de SonarCloud para `main` coincide (±1 punto) con el agregado de lcov reportado en `TESTING.md` (45,3 % de líneas, 277 de 612; la cifra de 58,4 % era optimista, ver `TESTING.md`).
- **SC-003** *(caso positivo verificado en el PR #3, run 50330591748: gate en `PASSED`; caso negativo —un gate en rojo tumba el job `main`— pendiente, 2026-12-30, fila en `TESTING.md`)*: Un PR con `SONAR_TOKEN` disponible y Quality Gate fallido hace fallar el job `main` (log sin `QUALITY GATE STATUS: PASSED`). Excepción aceptada: los PR de forks y de Dependabot no reciben el secreto, el scan se omite y `main` pasa sin gate hasta resolver la issue #15 del backend.
- **SC-004**: 0 apariciones del valor del token en repo, logs y documentación (revisión por búsqueda).
- **SC-005** *(se verifica con el primer run en `main` tras el merge)*: El badge del README resuelve con estado válido (no "not found") en la primera ejecución en `main`.

## Assumptions

- La organización `jesusjs` y el proyecto ya existen en SonarCloud; el token ya está creado como secreto de Actions.
- La CI corrió en GitHub sobre el PR #3 (run 50330591748, 2026-12-18): el scan se ejecutó y el log muestra `QUALITY GATE STATUS: PASSED`. Quedan por verificar el run en `main` (SC-002, SC-005) y el gate en rojo (SC-003, caso negativo).
- El Quality Gate es el predeterminado "Sonar way" (enfocado en código nuevo).
- *(Descartado el 2026-12-17: la app no publica ese check en este repo; ver `research.md` R-008.)* El check requerido es "SonarCloud Code Analysis", de la app `sonarqubecloud` de GitHub, con `integration_id` 12526 (el mismo que usa el backend). El `PUT` del ruleset `29736182` (el del front, confirmado) lo usa tal cual; falta solo confirmar que el nombre del check coincide tras el primer análisis.
- El PR #2 de `chore/f0-base` ya está fusionado y esta rama está al día con `main` (sin commits por detrás).
- Fuera de alcance: subir umbral de cobertura a 80 %, E2E, y consumir el carrito del backend.
