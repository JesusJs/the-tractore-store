---
name: review-spec
description: Revisa la implementación de la spec actual con tres subagentes en paralelo (spec, arquitectura, seguridad) y consolida un informe. Úsala después de /speckit-implement y antes de /pr.
disable-model-invocation: true
argument-hint: "[NNN opcional; por defecto la spec de la rama actual]"
---
# /review-spec

1. Identifica la spec: argumento `$ARGUMENTS` o el prefijo `NNN` de `git branch --show-current`. Lee `specs/NNN-*/spec.md`, `plan.md` y `tasks.md`.
2. Obtén el diff contra main: `git diff main...HEAD --stat` y `git diff main...HEAD`.
3. Lanza **en paralelo, en un solo mensaje**, tres subagentes con la herramienta Agent, pasando a cada uno la ruta de la spec y la lista de archivos cambiados:
   - `spec-reviewer`
   - `architecture-reviewer`
   - `security-reviewer`
4. Pasa a los tres, además, estos checks; cada incumplimiento es un hallazgo:
   - Un MFE importa de otro MFE, o `shared-catalog` importa algo (rompe los tags de Nx).
   - Código nuevo sin test, o tests que no afirman **exactamente** lo que pide la spec.
   - Llamadas HTTP que no usan los tokens de URL ni `withCredentials`, o que ignoran el formato de error del backend.
   - Errores 404/409 del backend que la UI no muestra al usuario.
   - Reglas de lint degradadas a `warn` nuevas en `eslint.debt.mjs` (solo se permite quitar, nunca añadir).
   - Colores, espaciados o tipografías fijas en vez de tokens de `design-tokens`.
5. Ejecuta `pnpm nx affected -t lint test build` (si falla, es hallazgo BLOQUEANTE).
6. Consolida en `specs/NNN-*/review.md`:
   ```
   # Revisión NNN — fecha
   | # | Severidad (BLOQUEANTE/ALTA/MEDIA/BAJA) | Revisor | Archivo:línea | Hallazgo | Propuesta |
   ```
   Elimina duplicados y descarta hallazgos que no puedas sustentar con el código.
7. Muéstrame la tabla y pregúntame cuáles corriges. No corrijas nada sin mi confirmación.
