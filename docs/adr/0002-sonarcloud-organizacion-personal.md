# 0002 — SonarCloud del front en la organización personal `jesusjs` (no la de Quind)

- Estado: aceptada (2026-12-16, decisión del autor)
- Fecha: 2026-12-16

## Contexto
- La guía (C2) pide el proyecto de SonarCloud en la organización de Quind. La spec `specs/001-sonarcloud/` (F1) lo crea en la organización personal `jesusjs`, con "Automatic Analysis" desactivado y `SONAR_TOKEN` como secreto de Actions.
- El backend ya tomó esta decisión: ADR 0010 de `JesusJs/the-tractor-store-backend-java` (`docs/adr/0010-sonarcloud-en-alcance-sonar-way.md`, estado *aceptada* por el dueño del repositorio el 2026-11-23). Allí se cita el acuerdo de meet4 para usar la organización personal con el plan gratuito, y la desviación quedó registrada como C05 en `docs/requisitos.md` del backend.
- Esa ADR del backend también documenta que, en el plan gratuito, solo se pueden usar los Quality Gates integrados (Sonar way); lo verificó el dueño del backend, no está confirmado por documentación oficial para el plan gratuito.
- El front y el backend viven en repositorios separados; cada uno se analiza desde el suyo.
- Resuelto (2026-12-16, por el autor): el mentor aceptó la misma desviación para el backend al aprobar el PR #3 con la ADR 0010 (meet4). La aceptación del mentor consta solo para el backend; el front la hereda por decisión del autor.

## Decisión
El front se analiza en SonarCloud desde la organización personal `jesusjs`, igual que el backend, con el Quality Gate integrado "Sonar way". El gate bloquea desde el job `main` (`sonar.qualitygate.wait=true`, `sonar.qualitygate.timeout=300`); el ruleset de `main` no cambia. Es una desviación consciente de la guía (C2) registrada como C05, no una excepción de principio.

## Alternativas consideradas
- Organización de Quind — es lo que pide la guía y daría gobierno corporativo, pero requiere permisos y alta de proyectos que no controla el autor, y dejaría front y backend en organizaciones distintas. Motivo confirmado por el autor (2026-12-16): los repos viven en la cuenta personal de GitHub `JesusJs`, no en la organización de Quind, y una organización de SonarCloud se vincula a una cuenta u organización de GitHub; usar la de Quind exigiría mover el repo.
- Exigir el check "SonarCloud Code Analysis" en el ruleset (`docs/github/ruleset-main-with-sonar.json`, eliminado) — descartada: la app SonarQubeCloud no publica ese check en este repo y exigirlo bloquearía todos los PR (`specs/001-sonarcloud/research.md`, R-008).
- Sin SonarCloud — evita la dependencia externa, pero no hay cobertura medida ni bloqueo automático de bugs y vulnerabilidades en código nuevo (C2 y C3 quedarían sin cumplir).

## Consecuencias
- Positivas: coherencia con el backend (misma organización, mismo gate); sin dependencias de alta en la organización de Quind.
- Negativas / deuda aceptada: el análisis del código no vive en la organización de Quind; dependencia de una cuenta personal (continuidad si cambia el dueño); solo Quality Gates integrados; un servicio externo puede bloquear el merge si cae; los PR desde forks y Dependabot no reciben el secreto y no se analizan. Confidencialidad — riesgo aceptado por el autor (2026-12-16): el repo es público y es un proyecto de aprendizaje sin datos de clientes, por lo que enviar el código a una organización personal externa no expone información confidencial. Si el repo pasara a privado o incorporara código/datos de un cliente, esta ADR se revisa.
- Dependabot y forks: no reciben `SONAR_TOKEN`: el análisis se omite y `main` pasa sin gate. Sus PR se revisan a mano según `TESTING.md` hasta que se resuelva la issue #15 del backend.
- Condición de revisión (propuesta, a confirmar con el mentor): revisar esta ADR si el mentor pide migrar a la organización de Quind, si el repositorio deja de ser público o si el plan gratuito deja de cubrir el uso. Al migrar: crear el proyecto en la organización de Quind, rotar `SONAR_TOKEN` y actualizar `sonar-project.properties`, el badge y el ruleset.
- Cómo se verifica: el análisis aparece en SonarCloud bajo `jesusjs` tras el primer push a `main`; el Quality Gate bloquea desde el job `main` (`sonar.qualitygate.wait=true`; el check "SonarCloud Code Analysis" no se exige porque la app no lo publica en este repo); fila C2 y C05 de `docs/cumplimiento-guia.md` referencian esta ADR.
- No cambia ningún principio de `.specify/memory/constitution.md`; no hace falta `/speckit-constitution`.
