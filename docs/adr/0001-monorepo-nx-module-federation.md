# 0001 — Monorepo Nx con Module Federation (shell + 3 MFEs) y fronteras por tags

- Estado: propuesta (pendiente de que el autor la acepte)
- Fecha: 2026-12-10

## Contexto
El front del Tractor Store se divide por dominio (explorar, decidir, comprar) y comparte lógica de catálogo/carrito y un sistema de diseño. El repo ya está construido así (shell + `mfe_explore`/`mfe_decide`/`mfe_checkout` con `@nx/module-federation`, `shared-catalog`, `ts-design-system`, pnpm workspaces) pero hasta F0 nada impedía que un MFE importara de otro: `depConstraints` era `*`→`*`. Esta ADR registra la decisión existente y la regla de fronteras añadida en F0.

## Decisión
Un monorepo Nx con pnpm. `shell` (host) carga tres remotes que exponen `./Routes`. Los MFEs solo dependen de `shared-catalog` (`type:lib-shared`, sin dependencias) y `ts-design-system` (`type:lib-ui`); nunca entre ellos. Se impone con tags y `@nx/enforce-module-boundaries`.

## Alternativas consideradas
- App Angular única por rutas lazy: más simple, pero sin despliegue ni equipos independientes, que es el objetivo del reto.
- Repos separados por MFE: duplicaría `shared-catalog` y el design system y encarece los cambios transversales.
- Comunicación por CustomEvents entre MFEs (la guía): desacopla más, pero el repo usa el servicio compartido `CartService` con signals; la desviación está descrita en el README §4 y en `docs/cumplimiento-guia.md` (F9).

## Consecuencias
- Positivas: fronteras explícitas y comprobadas en cada build; un único lugar para lo compartido.
- Negativas / deuda aceptada: el estado compartido por singleton acopla los MFEs en tiempo de ejecución; los remotes solo exponen rutas.
- Cómo se verifica: `pnpm nx run-many -t lint` (verificado en F0 con importaciones violatorias temporales mfe→mfe y shared-catalog→ts-design-system, que fallan) y el job `main` de `ci.yml`.
