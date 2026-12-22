# 0003 — Enmienda 1.1.0 de la constitución: cifras y fechas, y desviar de la guía exige una ADR

- Estado: aceptada (2026-12-18, por el autor)
- Fecha: 2026-12-18

## Contexto
- La constitución 1.0.0 (ratificada el 2026-12-10) ya está en `main`. La aprobación de la revisión del PR #2 (2026-12-18) propone dos cambios sobre ella; como ya está ratificada, se tramitan como enmienda, no como retoque (gobernanza, `constitution.md`).
- Cifras: con el prefijo `ds` en `ts-design-system`, `eslint.debt.mjs` deja 25 avisos y no 30 (3 + 2 + 5 + 5 + 9 + 1, contados por regla en la revisión).
- Gobernanza: la regla actual dice que desviarse de la guía exige «una decisión del mentor registrada en `docs/cumplimiento-guia.md` o en una ADR». La elección entre `CartStore` + CustomEvents tipados y el servicio compartido `CartService` (principio IV) es una decisión técnica del autor, no un trámite del mentor; hace falta que quede justificada por escrito.

## Decisión
Enmienda **MINOR 1.1.0** (2026-12-18), porque amplía una regla de gobernanza y no elimina ni redefine ningún principio:
1. Principio V (calidad): «25 avisos» en vez de «30».
2. Principio IV (estado): la decisión de F3 (2026-12-30) deja de depender del mentor y se toma **con una ADR**: (a) `CartStore` + CustomEvents tipados, o (b) mantener el servicio compartido justificando la desviación.
3. Gobernanza: «Desviarse de la guía exige una ADR que justifique la decisión, enlazada desde `docs/cumplimiento-guia.md`». Vale para toda desviación de la guía, no solo para el carrito.
4. Principio VIII («Estado actual»): el Quality Gate de Sonar bloquea desde el job `main`, y los PR de forks y de Dependabot pasan sin gate (hallazgo 13 de la misma revisión).

Se alinean `docs/cumplimiento-guia.md` (decisión pendiente del carrito) y la ADR 0001 (la frase sobre el mentor). Las fechas de F2/F3 siguen siendo una propuesta sujeta a confirmación.

## Alternativas consideradas
- Retocar la 1.0.0 sin enmienda — la gobernanza pide enmienda con ADR para cualquier cambio de la constitución ratificada.
- Acotar la regla de la ADR solo al carrito — evitaría trabajo, pero dejaría desviaciones sin justificar. No se elige.
- Mantener «decisión del mentor» — contradice que la elección técnica es del autor.

## Consecuencias
- Positivas: toda desviación de la guía queda con su razón escrita y enlazada; las cifras coinciden con el lint real.
- Negativas / deuda aceptada: las desviaciones que hoy solo están anotadas en `cumplimiento-guia.md` pasan a necesitar su ADR. La del carrito se escribe en F3 (2026-12-30).
- Cómo se verifica: `grep -n "1.1.0" .specify/memory/constitution.md`; `grep -rn "decisión del mentor" .specify docs --exclude=0003-*` no devuelve nada; `git diff --check`.
