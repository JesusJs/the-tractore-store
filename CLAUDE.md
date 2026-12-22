# Tractor Store — Frontend (Nx + Angular + Module Federation)

Front del Tractor Store (reto de micro-frontends). El backend (Spring Boot) vive en el repo hermano `the-tractor-store-backend-java` y define el contrato HTTP; este front se construyó sin specs y se está llevando a la guía por fases (ver `docs/cumplimiento-guia.md`).

## Stack
- Angular 19.2 (standalone + signals) · TypeScript 5.6 · Nx 20.8.4 · pnpm 10 (`packageManager`) · Node 22 (`.nvmrc`)
- Module Federation: `shell` (host) + `mfe_explore`, `mfe_decide`, `mfe_checkout` (remotes que exponen `./Routes`)
- Jest 29 + jest-preset-angular · Playwright (E2E, solo plantilla) · Storybook 10 · Tailwind 3 + design tokens en 3 capas
- CI: `.github/workflows/ci.yml` (lint, test, build; `affected` en PR). `deploy.yml` es manual hasta C6.

> Carga la skill `angular-nx-notes` antes de tocar configuración o dependencias (hay trampas conocidas, p. ej. pnpm 12).

## Fuente de verdad (léela antes de proponer nada)
| Qué | Dónde |
|---|---|
| Principios no negociables | `.specify/memory/constitution.md` (v1.0.0, ratificada el 2026-12-10) |
| Contrato HTTP con el backend | `https://github.com/JesusJs/the-tractor-store-backend-java/blob/main/docs/api-contract.md` (skill `api-contract`) |
| Estado frente a la guía | `docs/cumplimiento-guia.md` |
| Pruebas, cobertura y deuda con fecha | `TESTING.md` |
| Decisiones | `docs/adr/` |
| Bitácora de prácticas de IA | `docs/practicas-ia.md` |
| Specs por funcionalidad | `specs/NNN-nombre/` (Spec Kit) |

## Arquitectura (detalle en la skill `nx-architecture`)
- Tags Nx: `type:app` (shell), `type:mfe`, `type:lib-shared` (`shared-catalog`), `type:lib-ui` (`ts-design-system`), `type:e2e`.
- Los MFEs solo dependen de `shared-catalog` y `ts-design-system`, **nunca entre ellos**; `shared-catalog` no depende de nadie. Lo impone `nx lint`.
- Estado del carrito: `CartService` (signals) en `shared-catalog` es el único dueño; el servidor es la fuente de verdad y no se guarda nada en el navegador (ADR 0005).
- URL del backend: `apiBaseUrl` de `src/environments/environment*.ts` de cada app (build-time, `fileReplacements` en `build:production`; ADR 0004) → `provideApiBaseUrl()` → token `API_BASE_URL`, del que derivan los de `packages/shared-catalog/src/lib/tokens.ts`. Producción vacía hasta C6 (la app muestra un error de arranque).

## Flujo de trabajo con IA (obligatorio)
Una funcionalidad = una spec = una rama `NNN-nombre` = un PR.

```
/speckit-specify  → /speckit-clarify → (yo apruebo) → /clear
/speckit-plan     → /speckit-tasks   → /speckit-analyze → (yo apruebo) → /clear
/speckit-implement   (prueba primero)
/review-spec      → corrige hallazgos
/pr               → /log-practica
```
- Cambios de principio o de arquitectura → `/adr` antes de tocar código.

## Comandos
```bash
pnpm install --frozen-lockfile
pnpm nx run-many -t serve --projects="shell,mfe_explore,mfe_decide,mfe_checkout"   # http://localhost:4200
pnpm nx run-many -t lint
pnpm nx run-many -t test --configuration=ci          # lcov en coverage/**/lcov.info
pnpm nx run-many -t build --configuration=production
pnpm nx affected -t lint test build                  # lo que corre la CI en PR
```

## Reglas para ti, Claude
- Respuestas y documentación en **español**; código, nombres y commits en inglés (conventional commits).
- Commits y PR sin líneas `Co-Authored-By` ni firmas o atribuciones de herramientas.
- No inventes campos del contrato: si falta un dato, pregúntame o márcalo `[NEEDS CLARIFICATION]`.
- Nunca leas ni escribas secretos; usa variables de entorno.
- Cuando termines un paso, di qué se puede **ver** (comando, URL o test) para comprobarlo, y no afirmes que algo pasa sin haberlo ejecutado.
- No añadas reglas a `eslint.debt.mjs`; solo se quitan (deuda con fecha en `TESTING.md`).
- Antes de cada commit: `git diff --cached --stat` y comprobar que el contenido coincide con el mensaje.
- Los scripts de edición (bash, python por `heredoc`) empiezan con `set -euo pipefail` o fallan si un reemplazo no encuentra el texto.
- Sin `git push`, sin aplicar rulesets ni tocar settings del repo en GitHub sin mi **confirmación explícita** en el chat.
- Todo lo diferido lleva fila con fecha en `TESTING.md` (deuda) o `docs/cumplimiento-guia.md`.
- Desviarse de la guía o de la constitución exige decisión mía y ADR (`/adr`) antes de tocar código.
