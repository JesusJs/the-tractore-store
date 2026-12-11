<!--
Sync Impact Report (1.0.0)
- Estado: BORRADOR, pendiente de aprobación del autor. No está ratificada.
- Cambio de versión: ninguna → 1.0.0 (versión inicial).
- Origen: adaptada de la constitución del backend (principios de contrato, pruebas primero,
  seguridad proporcionada y simplicidad) y del estado real del repo medido en F0
  (docs/cumplimiento-guia.md). Donde el repo aún no cumple un principio, se indica en
  "Estado actual" con la deuda y su fecha.
- Plantillas dependientes: no se modifican (leen la constitución en tiempo de ejecución).
- TODOs diferidos: ninguno.
- Aprobación: pendiente. Al aprobarla, registrar con ADR 0001 (aceptada) y fecha aquí.
-->
# Constitución de Tractor Store — Frontend

## Principios fundamentales

### I. Contrato con el backend primero

El contrato HTTP lo define el backend (`../the-tractor-store-backend/docs/api-contract.md`).

- Toda llamada MUST ir a `/api/v1/...` con la base tomada de los tokens de
  `shared-catalog` (`tokens.ts`); ningún componente construye URLs con literales.
- Toda petición al backend MUST usar `withCredentials: true` (cookie de sesión `ts_session`).
- El front MUST interpretar el error único del backend `{ code, message, details?, traceId }`;
  el interceptor de errores MUST conservar `status` y cuerpo, y la UI MUST mostrar al usuario
  los errores 404 y 409.
- Si el front y el contrato discrepan, se resuelve con el autor y una ADR; nunca se inventan
  campos (`[NEEDS CLARIFICATION]`).

**Cómo se comprueba**: tests con `HttpTestingController` por endpoint consumido (método, URL,
`withCredentials`); tests del interceptor y de la UI de error; revisión del subagente
`spec-reviewer` contra el contrato.

**Estado actual**: la base es `http://localhost:5271` fija en `tokens.ts` (sin configuración por
entorno); el interceptor pierde `status` y cuerpo y la UI no muestra errores. Deuda: configuración
por entorno junto con C6; errores en la UI en la spec correspondiente.

**Razón**: el backend es la fuente del contrato; una desviación rompe la integración.

### II. Monorepo Nx con fronteras verificadas

- `shell` (`type:app`) carga los remotes `mfe_explore`, `mfe_decide` y `mfe_checkout`
  (`type:mfe`), que exponen `./Routes`.
- Los MFEs MUST depender solo de `shared-catalog` (`type:lib-shared`) y `ts-design-system`
  (`type:lib-ui`), nunca entre ellos. `shared-catalog` MUST NOT depender de ningún otro
  paquete del workspace. El shell puede depender de todos.
- Todo proyecto nuevo MUST llevar tag y target `lint` desde su primer commit.
- Los `depConstraints` MUST NOT relajarse para que algo compile: se mueve el código.

**Cómo se comprueba**: `pnpm nx run-many -t lint` (`@nx/enforce-module-boundaries`) en cada PR y
en `main`; revisión del subagente `architecture-reviewer`. Referencia: ADR 0001.

**Razón**: sin fronteras comprobadas, los MFEs acaban acoplados y dejan de ser independientes.

### III. Pruebas primero (NO NEGOCIABLE)

- Cada tarea de implementación MUST empezar con un test que falla antes del código que lo hace
  pasar.
- Unitarios y de componente con Jest y TestBed; HTTP con `HttpTestingController`; los tests
  MUST NOT llamar al backend real. E2E con Playwright y mocks de red (MSW) cuando se adopte.
- Cada bug corregido MUST llevar un test de regresión.
- La cobertura de los proyectos tocados MUST NOT bajar; el objetivo global es 80 % de líneas.

**Cómo se comprueba**: `tasks.md` coloca cada test antes de su implementación
(`/speckit-analyze`); `pnpm nx run-many -t test --configuration=ci` en CI; cobertura en
`TESTING.md`.

**Estado actual**: 58,4 % de líneas y 43,9 % de ramas (agregado); `mfe_checkout` sin tests;
sin umbral configurado; E2E solo plantilla. Plan en `TESTING.md`.

**Razón**: sin QA dedicado, los tests son la red de seguridad.

### IV. Estado y comunicación entre MFEs

- El estado local MUST usar signals de Angular; el estado compartido entre MFEs MUST vivir en
  servicios de `shared-catalog` (hoy `CartService`). No se introduce NgRx ni otra librería de
  estado sin ADR.
- Los datos que el backend ya posee MUST NOT duplicarse como fuente de verdad en el cliente:
  cuando el front consuma el carrito del servidor, `localStorage` deja de ser la fuente.
- No se duplican componentes entre MFEs: lo común sube a `ts-design-system` o `shared-catalog`.

**Cómo se comprueba**: revisión del subagente `architecture-reviewer`; tests de los servicios
compartidos.

**Estado actual**: el carrito vive en `localStorage` (issue #1 abierta para consumir el del
servidor); hay componentes duplicados de checkout y producto. Los CustomEvents tipados de
`shared-catalog` existen pero no se usan (desviación de la guía, F9).

**Razón**: una sola fuente de verdad evita estados inconsistentes entre remotes.

### V. Design system y accesibilidad

- Color, espaciado y tipografía MUST salir de los tokens de `packages/design-tokens` (3 capas)
  y del preset de Tailwind; no se fijan valores en componentes.
- Las plantillas MUST cumplir las reglas de accesibilidad de `@angular-eslint/template`
  (etiquetas asociadas a controles, elementos interactivos enfocables y con teclado).
- Los componentes reutilizables viven en `ts-design-system` con su story cuando sean visuales.

**Cómo se comprueba**: `nx lint`; revisión de stories; `/review-spec`.

**Estado actual**: las reglas de accesibilidad y de selectores están degradadas a `warn` en
`eslint.debt.mjs` (~33 avisos); se corrigen a más tardar el 2026-12-17 (ver `TESTING.md`).

**Razón**: consistencia visual y un mínimo de accesibilidad comprobado por máquina.

### VI. Seguridad proporcionada

- Cero secretos, tokens o claves en el repositorio o en el bundle: solo configuración por
  entorno; el secret scanning y la push protection del repo MUST seguir activos.
- La sesión es la cookie HttpOnly del backend; el front MUST NOT leerla ni guardar datos
  sensibles o personales en `localStorage`, URLs o logs de consola.
- Prohibido `innerHTML` con datos externos y `bypassSecurityTrust*` sin justificación en ADR.
- Las acciones de GitHub MUST fijarse por SHA con el tag en comentario, con `permissions`
  mínimos y `persist-credentials: false`.
- `pnpm audit --prod` MUST pasar a bloqueante cuando el tooling de build salga de
  `dependencies` (deuda fechada en `TESTING.md`).

**Cómo se comprueba**: revisión del subagente `security-reviewer`; `ci.yml`; Dependabot semanal
con `cooldown` de 7 días.

**Estado actual**: `pnpm audit --prod` reporta 268 hallazgos porque el tooling está en
`dependencies`; el job es informativo hasta el 2026-12-17.

**Razón**: seguridad acorde a una demo sin login, sin dejar huecos obvios.

### VII. Simplicidad y deuda visible

- YAGNI: toda complejidad no exigida por la spec MUST justificarse en "Complexity Tracking"
  del `plan.md`.
- Todo lo diferido MUST tener fila con fecha en `TESTING.md` (deuda) o en
  `docs/cumplimiento-guia.md`; no se añaden reglas a `eslint.debt.mjs`, solo se quitan.
- Los cambios de configuración compartida (Nx, Module Federation, versiones de pnpm/Node)
  MUST verificarse con lint, test y build de producción antes de integrarse.

**Cómo se comprueba**: `/speckit-analyze`, la "Constitution Check" del plan y
`architecture-reviewer`.

**Razón**: una sola persona y plazo corto; cada pieza extra compite con lo esencial.

### VIII. Entregable y operable

- La CI (`ci.yml`) MUST pasar lint, test y build de producción en cada PR y en `main`, con pnpm
  (`packageManager`) y Node (`.nvmrc`) fijados e instalación `--frozen-lockfile`.
- `main` MUST protegerse con un ruleset que exija el check `main` y revisión de PR
  (borrador en `docs/github/ruleset-main.json`; aplicarlo requiere confirmación del autor).
- El despliegue (`deploy.yml`) es manual hasta C6 y requiere Pages habilitado y URL de API por
  entorno.

**Cómo se comprueba**: estado de los checks en el PR; `gh api` del ruleset.

**Estado actual**: `ci.yml` sin ejecutar aún en GitHub; `main` sin protección; Pages sin
habilitar.

**Razón**: un front que no se puede construir ni desplegar de forma reproducible no es entregable.

## Gobernanza

- Esta constitución prevalece sobre cualquier otra práctica del repo. Enmendarla requiere
  propuesta, aprobación del autor y una ADR; se versiona con semver (MAJOR: se elimina o redefine
  un principio; MINOR: se amplía o añade; PATCH: redacción o fechas).
- Todo PR MUST comprobar su cumplimiento (Constitution Check del plan y `/review-spec`).
- Guía de desarrollo para la IA: `CLAUDE.md`.

**Versión**: 1.0.0 (BORRADOR) | **Ratificada**: pendiente | **Última enmienda**: 2026-12-10
