# Bitácora de prácticas de desarrollo con IA

Evidencia de cómo se construyó y se está llevando a la guía el front. Una entrada por spec o bloque de trabajo (la añade `/log-practica`).

| Fecha | Spec | Práctica | Herramienta | Qué funcionó | Qué no / ajuste | Evidencia |
|---|---|---|---|---|---|---|
| 2026-12-10 | F0 | Diagnóstico contra la guía y arreglo de la CI con verificación en una copia limpia del repo | Claude Code, `gh api`, `nx`, `pnpm` | La causa de los runs rotos (Pages sin habilitar) salió de las anotaciones del check-run, aunque los logs habían expirado; probar lint/test/build en una copia limpia destapó que pnpm 12 rompe el parser de lockfile de Nx 20.8.4 y que `shared-catalog` nunca se lintaba; los tags de Nx se comprobaron con violaciones temporales | `pnpm audit --prod` da 268 hallazgos y quedó informativo; ~33 errores de lint previos se degradaron a `warn` en vez de corregirlos para no cambiar selectores/outputs públicos | `docs/cumplimiento-guia.md`, commits de `chore/f0-base` |

## Catálogo de prácticas
- Verificar contra el código y ejecutar antes de afirmar (cada fila de `docs/cumplimiento-guia.md` lleva evidencia).
- Probar las reglas de fronteras con una violación temporal, para comprobar que fallan de verdad.
- Reproducir la CI en una copia limpia (`--frozen-lockfile`) antes de confiar en un workflow.

## Aprendizajes
(Se rellena con `/log-practica`.)
