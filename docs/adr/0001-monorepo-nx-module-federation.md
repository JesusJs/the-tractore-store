# 0001 — Monorepo Nx con Module Federation (shell + 3 MFEs) y fronteras por tags

- Estado: aceptada (2026-12-10, por el autor)
- Fecha: 2026-12-10
- Revisada: 2026-12-18 (desviación `lib-ui` → `lib-shared`; ver ADR 0003)

## Contexto
El front del Tractor Store se divide por dominio (explorar, decidir, comprar) y comparte lógica de catálogo/carrito y un sistema de diseño. El repo ya está construido así (shell + `mfe_explore`/`mfe_decide`/`mfe_checkout` con `@nx/module-federation`, `shared-catalog`, `ts-design-system`, pnpm workspaces) El front se construyó con Antigravity y sin specs; desde F1 todo lo nuevo se hace con Spec Kit. Hasta F0 nada impedía que un MFE importara de otro: `depConstraints` era `*`→`*`. Esta ADR registra la decisión existente y la regla de fronteras añadida en F0.

## Decisión
Un monorepo Nx con pnpm. `shell` (host) carga tres remotes que exponen `./Routes`. Los MFEs solo dependen de `shared-catalog` (`type:lib-shared`, sin dependencias) y `ts-design-system` (`type:lib-ui`); nunca entre ellos. Se impone con tags y `@nx/enforce-module-boundaries`.

**Desviación de la guía (decisión del autor, 2026-12-18):** `type:lib-ui` (`ts-design-system`) puede depender de `type:lib-shared` (`shared-catalog`), porque el design system consume modelos de `shared-catalog`. No hay ciclo: `type:lib-shared` no depende de ninguna etiqueta y `depConstraints` lo impide. Hoy `ts-design-system` no importa nada de `shared-catalog`; la regla solo lo permite.

## Alternativas consideradas
- App Angular única por rutas lazy: más simple, pero sin despliegue ni equipos independientes, que es el objetivo del reto.
- Repos separados por MFE: duplicaría `shared-catalog` y el design system y encarece los cambios transversales.
- Comunicación por CustomEvents tipados entre MFEs (la guía): ver el principio IV de la constitución; la elección entre esto y el servicio compartido `CartService` se decide en F3 (2026-12-30) con una ADR propia; esta ADR no la fija.

## Consecuencias
- Positivas: fronteras explícitas y comprobadas en cada build; un único lugar para lo compartido.
- Negativas / deuda aceptada: el design system queda acoplado a los modelos de `shared-catalog` (un cambio en ellos puede afectarlo); el estado compartido por singleton acopla los MFEs en tiempo de ejecución; los remotes solo exponen rutas.
- Cómo se verifica: `pnpm nx run-many -t lint` (verificado en F0 con importaciones violatorias temporales mfe→mfe y shared-catalog→ts-design-system, que fallan) y el job `main` de `ci.yml`. La regla `type:lib-ui` → `type:lib-shared` está en `eslint.config.mjs` (`depConstraints`).
