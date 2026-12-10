---
name: nx-architecture
description: Estructura del monorepo Nx, tags y fronteras entre shell, MFEs y librerías. Cárgala al crear proyectos, mover código o añadir imports entre paquetes.
---
# Arquitectura Nx + Module Federation

| Proyecto (nombre Nx) | Ruta | Tag | Puede depender de |
|---|---|---|---|
| `shell` | `apps/shell` | `type:app` | MFEs, `shared-catalog`, `ts-design-system` |
| `mfe_explore`, `mfe_decide`, `mfe_checkout` | `packages/mfe-*` | `type:mfe` | solo `shared-catalog` y `ts-design-system` |
| `ts-design-system` | `packages/ts-design-system` | `type:lib-ui` | `shared-catalog` |
| `shared-catalog` | `packages/shared-catalog` | `type:lib-shared` | nadie |
| `mfe_*-e2e` | `packages/mfe-*-e2e` | `type:e2e` | shell, MFEs |

Reglas:
- Un MFE **nunca** importa de otro MFE. Lo compartido sube a `shared-catalog` (lógica y modelos) o `ts-design-system` (UI).
- `shared-catalog` no importa ningún otro paquete del workspace.
- Los remotes exponen `./Routes`; el shell los carga con `loadChildren`.
- Los límites los impone `@nx/enforce-module-boundaries` en `eslint.config.mjs`; se comprueban con `pnpm nx run-many -t lint`. No relajes un `depConstraint` para que compile: mueve el código.
- Proyecto nuevo = tag desde el primer commit y target `lint`.
- Los nombres Nx de los MFEs llevan guion bajo (`mfe_explore`), las rutas guion (`packages/mfe-explore`).
