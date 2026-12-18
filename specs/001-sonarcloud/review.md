# Revisión 001 — 2026-12-18

Revisores: spec-reviewer, architecture-reviewer, security-reviewer. Rama `001-sonarcloud` (solo CI, config de Sonar y docs; no hay código de aplicación).

`pnpm nx affected -t lint test build --base=main`: "No tasks were run" (el diff no toca ningún proyecto Nx). Esto no es un fallo. `nx run-many -t lint` (ejecutado por architecture-reviewer): 9 proyectos, 0 errores, 0 violaciones de fronteras de módulos.

| # | Severidad | Revisor | Archivo:línea | Hallazgo | Propuesta |
|---|---|---|---|---|---|
| 1 | ALTA | spec | `spec.md:32-43,97` | US2, FR-006 y SC-003 describen un ruleset/`PUT` que ya no existe (R-008). SC-003 ("0 PR con gate fallido pueden fusionarse") es falso: forks y Dependabot omiten el scan. | Reescribir US2/FR-006/SC-003 con el comportamiento real (el gate bloquea desde el job `main`, salvo PR sin secreto). Añadir un escenario verificable. |
| 2 | ALTA | spec | `sonar-project.properties:6-7` | `sonar.qualitygate.wait/timeout` no tienen FR en la spec; un gate en rojo ahora tumba el job `main`. `timeout-minutes: 20` queda ajustado. | Añadir FR-011 (sin prueba posible hasta el primer push). |
| 3 | ALTA | arquitectura | `CLAUDE.md:16` | Dice "constitución v1.0.0"; ya es 1.1.0. | Actualizar a v1.1.0 (enmendada 2026-12-18). |
| 4 | MEDIA | spec, arquitectura | `tasks.md:65-79,107` (T012-T016, T023) | Marcadas `[x]`, pero piden `ruleset-main-with-sonar.json`, que no existe. T023 manda aplicar ese fichero. | Marcarlas obsoletas con referencia a R-008. |
| 5 | MEDIA | spec | `tasks.md:40,42` (T009, T010) | T010 `[x]` pero "OMITIDA". T009 validada solo por parseo YAML, sin `actionlint`. | Marcar T010 como omitida y anotar cómo se validó T009. |
| 6 | MEDIA | spec | `spec.md:96`, `plan.md:29` | SC-002 y el plan usan 58,4 %. `TESTING.md:40,44` indica que era optimista y que la cifra real es 45,3 %. | Cambiar a 45,3 % (277/612) o remitir a `TESTING.md`. |
| 7 | MEDIA | arquitectura, spec | `docs/cumplimiento-guia.md:39,81` | Siguen diciendo "30 errores" de lint; constitución, ADR 0003 y `TESTING.md` dicen 25 avisos. | Unificar a "25 avisos (6 reglas en `warn`)". |
| 8 | MEDIA | spec | diff (constitución 1.1.0, ADR 0001/0003, cifras de `TESTING.md` y `cumplimiento-guia.md`) | Cambios fuera del alcance de F1 en este PR; `plan.md` no los contempla (CLAUDE.md: una spec = un PR). | Declararlos en spec/plan o moverlos a otro PR. Decisión suya. |
| 9 | MEDIA | arquitectura | `.specify/memory/constitution.md:62-64` (principio II) | No recoge la desviación `ts-design-system → shared-catalog` (ADR 0001); la constitución prevalece sobre las ADR. | Añadir una línea al principio II (PATCH) o anotar en ADR 0001 que no lo modifica. |
| 10 | MEDIA | arquitectura, seguridad | `TESTING.md:111` (también 106) | Fila de deuda "Umbral 80 %" con "por confirmar" y sin fecha (constitución VII exige fecha). | Poner fecha propuesta (p. ej. 2026-12-30). |
| 11 | MEDIA | seguridad | `ci.yml:64-81`, `ruleset-main.json:44-49` | Sin `SONAR_TOKEN` (forks, Dependabot) el scan se omite y el check `main` pasa sin gate. Documentado en ADR 0002/`TESTING.md`. | Aceptarlo con fecha y asociarlo a la issue. Sin auto-merge de Dependabot. No usar `pull_request_target`. |
| 12 | MEDIA | seguridad | `ci.yml:77-81`, `ruleset-main.json:29` | El scan corre en `pull_request` con secreto y lee `sonar-project.properties` del PR. Un PR de la misma rama puede cambiar el destino del token. `require_code_owner_review` es `false`. | Token con permisos mínimos. CODEOWNERS para `.github/**` y `sonar-project.properties` más revisión obligatoria. |
| 13 | MEDIA | arquitectura | `constitution.md` (principio VIII) | No menciona el riesgo aceptado de Sonar (gate omitido en forks/Dependabot; scan con lcov parcial). | Añadir una línea en la próxima enmienda. |
| 14 | BAJA | seguridad, spec | `ci.yml:66,78` | `!cancelled()` ejecuta el scan aunque fallen los tests; decisión documentada. | Valorar `success()`, o dejarlo y documentar la intención. |
| 15 | BAJA | seguridad | `ci.yml:12-14` | `cancel-in-progress: true` también cancela el análisis de pushes a `main`. | `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`. |
| 16 | BAJA | spec | `spec.md:63` | El edge case dice que `mfe-checkout` tiene 0 tests; ahora tiene 6 y 8,6 % de cobertura. | Actualizar el texto. |
| 17 | BAJA | spec | `spec.md:73`, `sonar-project.properties:3-4` | FR-001/002 listan menos exclusiones que el fichero (coincide con el contrato). | Remitir al contrato como fuente única. |
| 18 | BAJA | spec | `tasks.md` (T019), `README.md:3` | T019 dice que el badge "ya estaba"; el diff contra `main` lo añade. | Corregir la nota. |
| 19 | BAJA | spec | `plan.md:74` vs `ruleset-main.json:2` | `plan.md` dice "SIN CAMBIOS", pero el diff añade `"id"` (la misma línea ya menciona el id). Confirmar que un `PUT` tolera `id` en el cuerpo. | Aclarar el texto a "solo añade el id". |
| 20 | BAJA | arquitectura | `docs/cumplimiento-guia.md:5`, `docs/adr/0001:3-12` | Cabecera y fecha de revisión desactualizadas tras las ediciones del 2026-12-18. | Añadir la referencia a la enmienda 1.1.0. |
| 21 | BAJA | arquitectura | `docs/adr/0002:11,25` | La aceptación del mentor consta solo para el backend; el front la hereda. | Dejarlo explícito. |
| 22 | BAJA | arquitectura | `constitution.md:184-187` | Frase cortada en dos líneas. | Unir las líneas. |
| 23 | BAJA | seguridad | `TESTING.md:85`, `quickstart.md:8` | `sonarsource/sonar-scanner-cli` sin tag ni digest. | Fijar versión. |

## Notas
- Sin secretos en el repo ni en la documentación (grep por patrones, sin valores impresos).
- Fuera de alcance de la revisión estática: Automatic Analysis desactivado, ruleset vivo y primer análisis (SC-001/002/005), que dependen de un push que usted autorice. No se verificaron los SHA de las acciones contra sus tags (sin red).
- Los descartes: el hallazgo "sin test" no aplica (no hay código de aplicación nuevo). No hay reglas nuevas en `eslint.debt.mjs` ni imports entre MFEs.

## Decisiones (2026-12-18, del autor)

Se corrigen todos los ALTA y MEDIA, los BAJA de documentación, y se difiere el resto con fecha 2026-12-30 en `TESTING.md`.

| # | Decisión | Dónde queda |
|---|---|---|
| 1 | Corregido: US2, FR-006 y SC-003 describen que el gate bloquea desde el job `main` con `sonar.qualitygate.wait`; SC-003 con la excepción de forks y Dependabot. | `spec.md` |
| 2 | Corregido: FR-011 nuevo (`qualitygate.wait/timeout` y su efecto). | `spec.md` |
| 3 | Corregido: `CLAUDE.md` cita la constitución v1.1.0. | `CLAUDE.md` |
| 4 | Corregido: T012–T016 pasan a `[~]` (obsoletas por R-008); se reorientan la fase 4, el checkpoint y T023. | `tasks.md` |
| 5 | Corregido: T010 pasa a `[ ]` con "omitida: motivo". T009 ya indicaba que se validó solo por parseo YAML. | `tasks.md` |
| 6 | Corregido: 58,4 % → 45,3 % en SC-002, plan y T017. | `spec.md`, `plan.md`, `tasks.md` |
| 7 | Corregido: "30 errores" → "25 avisos" en `cumplimiento-guia.md`. No quedan menciones al estado previo en esos pasajes. | `docs/cumplimiento-guia.md` |
| 8 | Aceptado: la enmienda 1.1.0 y las ADR 0001/0003 se quedan en este PR porque Oscar propuso incluirlas aquí tras fusionar el #2. Constancia en la spec y el plan. | `spec.md`, `plan.md` |
| 9 | Corregido: una línea en el principio II que remite a la ADR 0001, dentro de la 1.1.0 (también en el Sync Impact Report). | `constitution.md` |
| 10 | Corregido: umbral del 80 % con fecha 2026-12-30, sujeta a confirmación. | `TESTING.md` |
| 11, 12 | Riesgos aceptados y registrados como deuda con fecha 2026-12-30 (Dependabot/forks; CODEOWNERS y token de permisos mínimos). Cambiar el ruleset exige su confirmación explícita. | `TESTING.md` |
| 13 | Corregido: nota en «Estado actual» del principio VIII, dentro de la 1.1.0. | `constitution.md` |
| 14, 15 | Diferidos al 2026-12-30 (cambian `ci.yml`). | `TESTING.md` |
| 16, 17, 18, 19 | Corregidos (documentación). | `spec.md`, `tasks.md`, `plan.md` |
| 20, 21, 22 | Corregidos (documentación). | `cumplimiento-guia.md`, ADR 0001, ADR 0002, `constitution.md` |
| 23 | Diferido al 2026-12-30: fijar el tag o digest exige verificar la versión, y no hay red. | `TESTING.md` |

Revisión cerrada 2026-12-18: sin bloqueantes; decisiones arriba.
