# 0002 — SonarCloud del front en la organización personal `jesusjs` (no la de Quind)

- Estado: propuesta
- Fecha: 2026-12-16

## Contexto
- La guía (C2) pide el proyecto de SonarCloud en la organización de Quind. La spec `specs/001-sonarcloud/` (F1) lo crea en la organización personal `jesusjs`, con "Automatic Analysis" desactivado y `SONAR_TOKEN` como secreto de Actions.
- El backend ya tomó esta decisión: ADR 0010 de `JesusJs/the-tractor-store-backend-java` (`docs/adr/0010-sonarcloud-en-alcance-sonar-way.md`, estado *aceptada* por el dueño del repositorio el 2026-11-23). Allí se cita el acuerdo de meet4 para usar la organización personal con el plan gratuito, y la desviación quedó registrada como C05 en `docs/requisitos.md` del backend.
- Esa ADR del backend también documenta que, en el plan gratuito, solo se pueden usar los Quality Gates integrados (Sonar way); lo verificó el dueño del backend, no está confirmado por documentación oficial para el plan gratuito.
- El front y el backend viven en repositorios separados; cada uno se analiza desde el suyo.
- `[NEEDS CLARIFICATION]` ¿El mentor aceptó explícitamente esta desviación para el **backend**? La ADR 0010 la cita como acuerdo de meet4 pero no nombra al mentor ni deja constancia escrita de su aceptación.

## Decisión
El front se analiza en SonarCloud desde la organización personal `jesusjs`, igual que el backend, con el Quality Gate integrado "Sonar way" como check obligatorio del ruleset de `main`. Es una desviación consciente de la guía (C2) registrada como C05, no una excepción de principio.

## Alternativas consideradas
- Organización de Quind — es lo que pide la guía y daría gobierno corporativo, pero requiere permisos y alta de proyectos que no controla el autor, y dejaría front y backend en organizaciones distintas. `[NEEDS CLARIFICATION]` confirmar el motivo real (permisos, plazo, coste) antes de aceptar; no lo asumo.
- Sin SonarCloud — evita la dependencia externa, pero no hay cobertura medida ni bloqueo automático de bugs y vulnerabilidades en código nuevo (C2 y C3 quedarían sin cumplir).

## Consecuencias
- Positivas: coherencia con el backend (misma organización, mismo gate, mismo `integration_id` 12526 en el ruleset); sin dependencias de alta en la organización de Quind.
- Negativas / deuda aceptada: el análisis del código no vive en la organización de Quind; dependencia de una cuenta personal (continuidad si cambia el dueño); solo Quality Gates integrados; un servicio externo puede bloquear el merge si cae; los PR desde forks y Dependabot no reciben el secreto y no se analizan. Al ser el código de un cliente/entregable de Quind, conviene confirmar que la política de Quind permite enviar el código del front a una organización personal externa.
- Condición de revisión (propuesta, a confirmar con el mentor): revisar esta ADR si el mentor pide migrar a la organización de Quind, si el repositorio deja de ser público o si el plan gratuito deja de cubrir el uso. Al migrar: crear el proyecto en la organización de Quind, rotar `SONAR_TOKEN` y actualizar `sonar-project.properties`, el badge y el ruleset.
- Cómo se verifica: el análisis aparece en SonarCloud bajo `jesusjs` tras el primer push a `main`; el check "SonarCloud Code Analysis" figura como requerido en el ruleset; fila C2 y C05 de `docs/cumplimiento-guia.md` referencian esta ADR.
- No cambia ningún principio de `.specify/memory/constitution.md`; no hace falta `/speckit-constitution`.
