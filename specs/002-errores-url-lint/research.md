# Research — F2 (errores visibles, URL por entorno, deuda de lint)

Evidencia leída el 2026-12-18 en esta rama (`002-errores-url-lint`), en `origin/001-sonarcloud` (constitución 1.1.0) y en `docs/api-contract.md` de `main` del backend. Lo no verificable se marca `[NEEDS CLARIFICATION]`.

## 1. URL de la API por entorno

**Hechos verificados**
- `tokens.ts` define 4 `InjectionToken` con `providedIn: 'root'` y `factory` que concatena una constante `BACKEND_BASE = 'http://localhost:5271'`.
- El shell carga los remotes con `loadChildren: () => import('mfe_x/Routes')` (`apps/shell/src/app/app.routes.ts`). Los remotes solo exponen `./Routes` (`module-federation.config.ts`). **Cuando corren dentro del shell no usan su propio `app.config.ts`**: usan el injector del shell. Su `app.config.ts`/`bootstrap.ts` solo se usan al servir un MFE suelto.
- El estado compartido ya depende de que `shared-catalog` sea una única instancia entre host y remotes (`CartService` singleton, constitución IV), y funciona hoy; por tanto el token se resuelve una sola vez en el injector raíz del shell. Esto se re-verifica en el quickstart (escenario 3).
- `provideAppInitializer` existe en `@angular/core` 19.2.22 y `APP_INITIALIZER` está marcado *deprecated* en ese mismo `index.d.ts`.
- `docs/cumplimiento-guia.md` (F7, C6) pide "configuración por entorno" y dice que sin ella no se puede desplegar; no fija el mecanismo. El texto de la guía original **no está en el repo** `[NEEDS CLARIFICATION]`: si exige `environment.ts`, la ADR 0004 documenta la desviación.
- `deploy.yml` está en manual hasta C6, que necesita URL por entorno.

**Decisión**: `config.json` leído en runtime con `provideAppInitializer`, empaquetado en un único `provideApiConfig()` de `shared-catalog`. Requiere **ADR 0004** (número 0004 porque 0002 y 0003 existen en el PR #3).

| Criterio | A. `environment.ts` + `fileReplacements` | B. `config.json` runtime + `provideAppInitializer` (elegida) |
|---|---|---|
| Cambiar la URL sin recompilar (C6) | ❌ una compilación por entorno × 4 apps | ✅ se sustituye un fichero estático del artefacto |
| Una sola fuente para las 4 apps | ❌ `fileReplacements` en 4 `project.json`; la lib compartida tendría que importar un `environment` que pertenece a cada app (acopla lib → app, o exige inyectar igualmente) | ✅ un `provideApiConfig()` y un `config/config.json` copiado por `assets` |
| Fallo claro si falta/invalid | Error de compilación o valor vacío en runtime | Rechazo del initializer → arranque aborta; se muestra error visible |
| Coste | Cero código nuevo | ~1 función + 1 petición HTTP antes del arranque; riesgo si `config.json` se cachea (se sirve con `cache: 'no-store'`) |
| Seguridad | URL pública en el bundle | URL pública en un fichero; sin secretos (FR-014) |
| Compatibilidad MF | Sin riesgo | Sin riesgo mientras `shared-catalog` sea singleton (ya requerido hoy) |

**Diseño**
- `API_BASE_URL` (token sin `factory` por defecto que devuelva localhost: si no se cargó la config, `inject()` lanza error explícito). Los 4 tokens por dominio derivan de él (`${base}/api/v1/catalog`, etc.).
- `provideApiConfig()` = `provideAppInitializer(() => loadApiConfig())` + provider del token. Se añade a `app.config.ts` de shell y de los 3 MFEs (estos solo para el arranque suelto).
- `loadApiConfig()` hace `fetch('config.json', { cache: 'no-store' })` relativo al `<base href>`; valida `{ apiBaseUrl: string }`: URL absoluta `http(s)`, sin credenciales embebidas, sin `/` final (se normaliza). Cualquier fallo → error con mensaje claro.
- Valor local por defecto: `config/config.json` en el repo trae `http://localhost:5271` (FR-013, sin pasos manuales). Despliegue: se reemplaza el fichero en `dist/**/config.json`.
- Fallo visible: `bootstrap.ts` de cada app captura el rechazo y escribe un mensaje en `document.body` (texto, nunca HTML) en vez de solo `console.error`.

**Alternativas descartadas**: variable inyectada en `index.html` (`window.__CONFIG__`; necesita plantilla de despliegue y no tiene validación tipada); `environment.ts` por app con fábrica en lib (A); un `ConfigService` por MFE (duplica y rompe la fuente única).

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
4. `api-config.spec` (JSON válido, ausente, no JSON, URL inválida, normaliza `/` final, no-store) y `tokens.spec` (4 URLs derivadas; error si no hay config).
5. `ds-alert.spec` (rol, cierre por teclado, `traceId`) + story.
6. Specs de flujo: decide (carga/error/0 stock; añadir con `CartService` simulado que devuelve `ApiError`, opción A), checkout (`placeOrder` 404/409/otro, carrito intacto), cart/stores (fallo → aviso).
7. Specs de contrato entre MFEs (selector + `index.html`; el `entry.component` de checkout se conserva) y de a11y de plantillas; después se vacía `eslint.debt.mjs`.
