---
name: pr
description: Crea el pull request de la spec actual con la plantilla del repo. Úsala cuando la revisión está resuelta.
disable-model-invocation: true
---
# /pr

1. Verifica: rama `NNN-nombre` (no main), árbol limpio, `pnpm nx affected -t lint test build` en verde, `specs/NNN-*/review.md` sin BLOQUEANTES abiertos. Si algo falla, detente y dímelo.
2. **Pasada de coherencia**: haz grep en `specs/NNN-*/`, `docs/`, `TESTING.md`, `README.md`, `CLAUDE.md` y `.specify/memory/constitution.md` de las afirmaciones de estado (`pendiente`, `Draft`, `diferido`, `abierto`, `fusionado`, `cerrado` y sus femeninos, `en curso`, «cuando se fusione», «tras el merge», «en esta rama», `sin push`, `no ha corrido`, `sin ejecutar`, `no probado`, `no ejecutado` y el nombre de la rama actual, `git branch --show-current`) y de los nombres de clases, servicios y hashes de commit citados. Contrasta cada una con el código (`grep`/`git log`) y con GitHub (`gh pr list --state all`). Muéstrame la lista de las que no coinciden y, **tras mi confirmación explícita**, corrígelas en un commit `docs` antes de seguir.
3. Commits en conventional commits (`feat(checkout): ...`), en inglés.
4. `git push -u origin HEAD` **solo con mi confirmación explícita** en el chat.
5. Rellena `.github/PULL_REQUEST_TEMPLATE.md` con datos reales: resumen de la spec, cambios, comandos para verlo, checklist marcado honestamente, hallazgos no aplicados de `review.md`.
6. Créalo como *draft* y **sin revisor**: `gh pr create --draft --base main --title "<tipo>(<ámbito>): <spec>" --body-file <archivo temporal>`.
7. Espera los checks con `gh pr checks --watch` y devuélveme la URL y su estado.
8. **Paso a *ready***, solo si: (a) `review.md` cerrada; (b) `gh pr checks` en verde; (c) te lo confirmo en el chat. Entonces `gh pr ready` y añade el revisor que yo indique. Si falta algo, déjalo en draft y dime qué.
