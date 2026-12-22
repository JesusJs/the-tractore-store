# Contrato: URL base de la API por entorno (build-time)

Decisión: [ADR 0004](../../../docs/adr/0004-url-api-por-entorno-en-build.md) (aceptada 2026-12-18, según la guía C6).

## Ficheros (uno por app: `apps/shell`, `packages/mfe-explore`, `packages/mfe-decide`, `packages/mfe-checkout`)
```ts
// src/environments/environment.ts  (local)
export const environment = { production: false, apiBaseUrl: 'http://localhost:5271' };
// src/environments/environment.prod.ts  (se aplica con fileReplacements en la configuración `production` del target `build`)
export const environment = { production: true, apiBaseUrl: '' /* C6: URL del backend de producción [NEEDS CLARIFICATION] */ };
```
`fileReplacements` solo en `build:production`; `development` y `serve` usan `environment.ts`.

## API de `shared-catalog`
- `API_BASE_URL`: `InjectionToken<string>` **sin** valor por defecto; inyectarlo sin haberlo provisto lanza error.
- `provideApiBaseUrl(url: string, production = false): Provider[]`: valida y normaliza la URL. Reglas: absoluta `http`/`https` (en producción, solo `https`), sin credenciales (`user:pass@`), sin query ni fragmento, sin `/` final (se quita). Si no cumple, lanza `Error` con mensaje claro **al evaluar `app.config.ts`**, es decir, al arrancar.
- `CATALOG_API_URL`, `INVENTORY_API_URL`, `CART_API_URL`, `ORDER_API_URL` derivan de `API_BASE_URL`: `<base>/api/v1/catalog|inventory|cart|orders`. Cualquier otro literal de URL de backend está prohibido (FR-011, SC-004).
- Cada `app.config.ts` añade `provideApiBaseUrl(environment.apiBaseUrl, environment.production)`. En el shell, los remotes usan ese injector; los `app.config.ts` de los MFEs solo cuentan al servirlos sueltos.
- `showBootError(err, doc = document)` (exportada desde `shared-catalog`) muestra un mensaje de texto visible (`textContent`, nunca HTML) en `document.body` si el arranque falla; los 4 `main.ts` la llaman con import dinámico, para cumplir el escenario 3 de la US2.
- `provideTestApiBaseUrl(url = 'http://api.test')`: helper solo para tests; los specs que inyecten servicios reales lo añaden a sus `providers`.

## Reglas
- Sin secretos en los `environment` (FR-014): solo la URL pública.
- Las 4 `environment*.ts` deben coincidir en `apiBaseUrl`: lo comprueba un test de consistencia.
- Cambiar la URL de un entorno exige recompilar (aceptado por la guía, ADR 0004).
- Fuera de F2: URLs de los remotes en producción (`apps/shell/webpack.prod.config.ts`), pendiente de C6 (2026-12-30, por confirmar).
