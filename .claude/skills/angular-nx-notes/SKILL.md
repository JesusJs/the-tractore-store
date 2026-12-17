---
name: angular-nx-notes
description: Versiones y particularidades del stack (Angular 19, Nx 20, pnpm 10, Jest, Module Federation). Cárgala antes de escribir configuración, tests o dependencias.
---
# Stack y particularidades

Versiones verificadas en el repo (2026-12-10): Angular 19.2.x, TypeScript 5.6, Nx 20.8.4, Jest 29 + jest-preset-angular 14.4, Storybook 10.4, Playwright, Node 22 (`.nvmrc`), pnpm 10.34.9 (`packageManager`).

- **No uses pnpm 12 ni lo fijes**: reescribe `pnpm-lock.yaml` como multi-documento y Nx 20.8.4 no lo parsea ("expected a single document in the stream").
- Componentes standalone y `signal()`/`computed()` para estado local; sin NgRx salvo ADR.
- Selectores: `app-*` en MFEs/shell y `ds-*` en el design system. Hay selectores y `@Output` que incumplen las reglas de lint (deuda en `eslint.debt.mjs`, fecha 2026-12-23): no los renombres sin revisar consumidores.
- `@nx/js`, `@nx/web` y `@nx/storybook` están en 22.7.3 mientras el resto de `@nx/*` y `nx` está en 20.8.4 (6 peers sin cumplir): no actualices uno sin el resto. Alinearlos está en la deuda de `TESTING.md` (2026-12-30).
- Module Federation vía `@nx/module-federation`; `shared-catalog` es la dependencia compartida. Un cambio en la config de MF exige probar el build de producción de shell y remotes.
- Antes de afirmar que algo "pasa", ejecútalo: `pnpm nx run-many -t lint test build` (build con `--configuration=production`).
