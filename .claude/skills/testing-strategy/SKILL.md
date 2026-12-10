---
name: testing-strategy
description: Estrategia de pruebas del front (tipos, herramientas, comandos, cobertura). Cárgala al escribir o planificar tests.
---
# Estrategia de pruebas

La fuente de verdad es `TESTING.md` (cobertura actual y plan al 80 %). Resumen:

| Tipo | Herramienta | Dónde | Estado |
|---|---|---|---|
| Unitario / componente | Jest 29 + jest-preset-angular, TestBed | `*.spec.ts` junto al código | en uso |
| HTTP | `HttpTestingController` | specs de servicios | en uso |
| Mock de API en E2E | MSW | — | pendiente |
| E2E | Playwright | `packages/mfe-*-e2e` | solo plantilla de Nx |
| Visual | Storybook | `ts-design-system` | 1 story |

Reglas:
- Un test que falla primero es parte de la tarea; no se escribe código de producción sin él.
- Los tests no llaman al backend real.
- Comandos: `pnpm nx test <proyecto>`, `pnpm nx run-many -t test --configuration=ci` (lcov en `coverage/**/lcov.info`).
- Cada bug corregido lleva un test de regresión con `describe('regresión: …')`.
- La cobertura no baja en los proyectos tocados; el umbral global del 80 % se fija cuando el agregado supere ~70 % (ver `TESTING.md`).
- `mfe-checkout` y `mfe-decide` son los mayores huecos; priorízalos al tocarlos.
