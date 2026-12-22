# Research — F2 (errores visibles, URL por entorno, deuda de lint)

Evidencia leída el 2026-12-18 en esta rama (`002-errores-url-lint`), en `origin/001-sonarcloud` (constitución 1.1.0) y en `docs/api-contract.md` de `main` del backend. Lo no verificable se marca `[NEEDS CLARIFICATION]`.

## 1. URL de la API por entorno

**Hechos verificados**
- `tokens.ts` define 4 `InjectionToken` con `providedIn: 'root'` y `factory` que concatena `BACKEND_BASE = 'http://localhost:5271'`.
- El shell carga los remotes con `loadChildren: () => import('mfe_x/Routes')`; los remotes solo exponen `./Routes`. Dentro del shell los remotes **usan el injector del shell**; su `app.config.ts` solo cuenta al servirlos sueltos.
- Ningún `project.json` tiene hoy `fileReplacements`; los 4 `build` usan `@nx/angular:webpack-browser` con configuraciones `production` y `development` (soporta `fileReplacements`; se comprueba con el build de producción en el quickstart).
- Las URLs de los remotes en producción se configuran en `apps/shell/webpack.prod.config.ts` (`remotes`, bloque comentado), no en código Angular.
- Guía (Sesión 3, C6, «Variables de entorno en build vs runtime», citada por el autor el 2026-12-18; no está en el repo): build-time es suficiente para el Tractor Store; `config.json` runtime es «más flexible pero más compleja»; el hito pide `environment.prod.ts` con la URL del backend y las de los remotes.

**Decisión** (ADR 0004, aceptada 2026-12-18): build-time. `environment.ts` / `environment.prod.ts` por app + `fileReplacements` en `build:production`; `API_BASE_URL` en `shared-catalog` sin valor por defecto; los 4 tokens derivan de él; cada `app.config.ts` provee `provideApiBaseUrl(environment.apiBaseUrl)`.

| Criterio | A. build-time (elegida) | B. `config.json` runtime + `provideAppInitializer` (descartada) |
|---|---|---|
| Alineación con la guía | ✅ es lo que pide el hito | ⚠️ «más compleja»; innecesaria según la guía |
| Cambiar la URL | recompilar las apps afectadas (aceptado por la guía) | sustituir un fichero estático |
| Código nuevo | `provideApiBaseUrl` + 8 ficheros pequeños | loader asíncrono + validación + copia de assets + manejo de fallo previo al arranque |
| Fuente única | la URL vive en 4 `environment`; test de consistencia | un solo fichero |
| Fallo claro | `provideApiBaseUrl` lanza al evaluar `app.config`; `main.ts` lo muestra | rechazo del initializer |
| Seguridad | URL pública en el bundle; sin secretos | URL pública en un fichero |
| Riesgo MF | ninguno: el valor lo aporta el injector del shell | depende de `shared-catalog` singleton (ya requerido hoy) |

**Diseño**
- `API_BASE_URL`: `InjectionToken<string>` sin `factory`; inyectarlo sin provider lanza error. Tokens por dominio: `${base}/api/v1/catalog|inventory|cart|orders`.
- `provideApiBaseUrl(url)`: valida (absoluta `http(s)`, sin credenciales, no vacía), quita `/` final y devuelve el provider; lanza `Error` claro si no cumple.
- `main.ts` de cada app: `import('./bootstrap').catch(err => import('@the-tractor-store/shared-catalog').then(m => m.showBootError(err)))`: `showBootError` (exportada desde `shared-catalog`) hace `console.error` y escribe un mensaje de texto visible en `document.body` (cumple el escenario 3 de la US2). El import es dinámico para no consumir el módulo compartido antes de que Module Federation inicialice el scope.
- Local: `environment.ts` con `http://localhost:5271` (FR-013, sin pasos manuales). Producción: `environment.prod.ts` con `apiBaseUrl: ''` hasta que C6 aporte la URL real `[NEEDS CLARIFICATION]`; la app de producción falla visiblemente en lugar de apuntar a un destino erróneo.
- Test de consistencia (`environments-consistency.spec.ts`): lee los 4 pares de ficheros y exige el mismo `apiBaseUrl` por entorno (evita la divergencia que introduce repetir el valor).

**URLs de los remotes en `environment.prod.ts`**: **fuera de F2**. No las consume `environment` sino `webpack.prod.config.ts` (tiempo de build de Module Federation); llevarlas a `environment.prod.ts` implica carga dinámica de remotes (cambiar `app.routes.ts` y la configuración de MF), lo que complica esta feature. Fila fechada en `TESTING.md`: C6, 2026-12-30 (por confirmar).

**Alternativas descartadas**: `config.json` runtime (B); `window.__CONFIG__` en `index.html` (plantilla de despliegue, sin validación tipada); servicio de configuración por MFE (duplica la lógica).

## 2. Dónde viven `ApiError` y el banner

**Hechos**: `depConstraints`: MFE → solo `lib-shared`/`lib-ui`; `lib-ui` → `lib-shared`; `lib-shared` → nada. `httpErrorInterceptor` vive en `shared-catalog`; hoy hace `console.error` y relanza `new Error(texto)`, perdiendo `status`, cuerpo y cabecera.

**Decisión**
- `ApiError`, `parseApiError`, `toApiError` y `apiErrorMessage` → **`shared-catalog`** (el interceptor ya está ahí y los MFEs ya lo importan). `apiErrorMessage` es una función pura `ApiError → string` (texto en inglés de una tabla fija).
- `ds-alert` → **`ts-design-system`**, **presentacional**: inputs `message`, `traceId?`, `severity`, output `dismissed`. **No importa `shared-catalog`**: así no depende ni de la excepción de la ADR 0001 y no hay riesgo de ciclo.
- Cada página traduce: `error.set(err)` y en la plantilla `<ds-alert [message]="msg(err)" [traceId]="err.traceId" (dismissed)="error.set(null)">`. Ningún MFE importa a otro (solo comparten las dos libs).

| Alternativa | Por qué no |
|---|---|
| `ds-alert` recibe `ApiError` directamente | Obliga a `ts-design-system → shared-catalog` (permitido por ADR 0001, pero innecesario) y mete dominio en la lib de UI (FR-003: "sin dependencias de dominio"). |
| Servicio global de errores + banner en el shell | Una sola ubicación, pero crea estado compartido nuevo entre MFEs (principio IV: no ampliar estado compartido hasta F3) y oculta qué flujo falló. |
| `ApiError` en `ts-design-system` | Rompe la dirección de dependencia (el interceptor de `shared-catalog` no puede importarla). |

**Reglas de mapeo** (ver [contracts/api-error.md](./contracts/api-error.md)): primero `code` conocido, luego clase de `status`, luego genérico. No se muestra el `message` del backend (evita filtrar texto interno; el contrato lo emite en inglés sin garantía de redacción para usuario). El `traceId` se muestra como texto seleccionable.

**Verificación del contrato** (`docs/api-contract.md`, `main`): el error único es exactamente `{ code, message, details?, traceId }`; `details` solo aparece cuando aporta información (la clave se omite, no es `null`); `X-Trace-Id` va en toda respuesta; los códigos 404 `VARIANT_NOT_FOUND` y 409 `OUT_OF_STOCK` existen. El 403 de CORS (`Invalid CORS request`) y cualquier respuesta de proxy **no** siguen el formato → `parseApiError` debe tolerarlo (FR-002). Discrepancias: ninguna con la spec. Salvedades (decididas, ver `plan.md`): H1 (el front no llama a `POST /cart/items`: opción A) y H3 (cabecera no expuesta por CORS: `traceId` del cuerpo primero; issue [#19](https://github.com/JesusJs/the-tractor-store-backend-java/issues/19)).

## 3. P3 — Deuda de lint

Inventario completo (25 avisos, 11 archivos) en [contracts/lint-debt-inventory.md](./contracts/lint-debt-inventory.md). Conclusión: **ninguna corrección rompe el contrato entre MFEs**.
- Los 3 selectores `app-mfe_x-entry` solo se usan en el `index.html` de su propio MFE (`grep`). El shell consume `./Routes`, no selectores.
- Los outputs `select`/`close` de `ds-checkout-store` no tienen consumidores: el componente **no se exporta** en `ts-design-system/src/index.ts` y no aparece en ninguna plantilla.
- Salvaguarda para el riesgo "rompe en ejecución, no en compilación": test que (a) comprueba el selector del componente y (b) lee el `index.html` del MFE y exige que contenga ese selector; test del componente que comprueba los nuevos nombres de output. Un binding `(select)` a un output inexistente **no** da error de compilación en Angular (se trata como evento DOM), por eso el contrato se protege con estos tests y con el `grep` de consumidores del quickstart, no con el compilador.
- Si hubiera roto el contrato, la ruta sería: alias temporal (`output({ alias })`/selector doble) en un primer PR, migrar consumidores, retirar el alias. **No hace falta** aquí.

## 4. Decisiones menores

- Disponibilidad en decide: `inventory` pasa a `signal<'loading' | 'error' | {stock:number}>`; botón deshabilitado en `loading`, `error` y `stock === 0`; textos "Out of stock" / "Availability unavailable" (clarificación 2026-12-18). El contrato: "El front muestra 'Out of stock' si `stock === 0`".
- Mocks de red: `HttpTestingController`; sin MSW (F4).
- `mockBackendInterceptor` es un passthrough sin efecto (su propio comentario lo dice); no se toca (fuera de alcance, se anota como candidato de limpieza).

- Decide ya no tiene tests (se borró `produc-detail`, único spec): los tests de la página de producto (`remote-entry/entry.component`) son nuevos y suben su cobertura desde 0.
- FR-009 (tarjeta de `mfe-explore`) aplazado a F3 (H2): no se crea botón ni peticiones de inventario por producto.

## 5. Orden de pruebas primero (insumo para `/speckit-tasks`)

1. `api-error.spec` (parseo: cuerpo válido, sin cuerpo, no-JSON, cuerpo en string, red caída `status 0`, solo cabecera).
2. `http-error.interceptor.spec` (conserva `status`, cuerpo, `traceId`; relanza `ApiError`).
3. `api-error-message.spec` (tabla de códigos/status).
4. `api-base-url.spec` (válida, vacía, inválida, con credenciales, normaliza `/` final) y `tokens.spec` (4 URLs derivadas; error si no hay provider) + `environments-consistency.spec` (4 apps coinciden por entorno).
5. `ds-alert.spec` (rol, cierre por teclado, `traceId`) + story.
6. Specs de flujo: decide (carga/error/0 stock; añadir con `CartService` simulado que devuelve `ApiError`, opción A), checkout (`placeOrder` 404/409/otro, carrito intacto), cart/stores (fallo → aviso).
7. Specs de contrato entre MFEs (selector + `index.html`; el `entry.component` de checkout se conserva) y de a11y de plantillas; después se vacía `eslint.debt.mjs`.
