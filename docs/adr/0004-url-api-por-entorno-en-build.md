# 0004 — URL de la API por entorno en build (`environment.ts` + `fileReplacements`) y no en runtime

- Estado: aceptada (2026-12-18, por el autor)
- Fecha: 2026-12-18

## Contexto
- La URL del backend está fija: `BACKEND_BASE = 'http://localhost:5271'` en `packages/shared-catalog/src/lib/tokens.ts`, de la que derivan los 4 `InjectionToken` (`CATALOG_API_URL`, `INVENTORY_API_URL`, `CART_API_URL`, `ORDER_API_URL`). El principio I de la constitución exige que toda llamada tome la base de esos tokens.
- C6 (despliegue) necesita una URL por entorno; sin ella `deploy.yml` no puede reactivarse (`docs/cumplimiento-guia.md`, C6).
- Guía, Sesión 3, C6 («Variables de entorno en build vs runtime»), según la cita del autor (la guía no está en el repo): para el Tractor Store basta build-time; `config.json` en runtime es una alternativa «más flexible pero más compleja»; el hito pide configurar `environment.prod.ts` con la URL del backend y las URLs de los remotes.
- El shell carga los remotes con `loadChildren: import('mfe_x/Routes')`; dentro del shell los remotes usan el injector del shell (su `app.config.ts` solo se usa al servirlos sueltos). `shared-catalog` ya es una instancia única entre host y remotes (`CartService` compartido, principio IV).
- Las URLs de los remotes en producción se configuran hoy en `apps/shell/webpack.prod.config.ts` (`withModuleFederation({ ...config, remotes: [...] })`, bloque comentado), no en el código Angular; `environment.prod.ts` no las alimenta.

## Decisión
Build-time, tal como indica la guía. Cada una de las 4 apps tiene `src/environments/environment.ts` (local) y `environment.prod.ts` con `{ production, apiBaseUrl }`; la configuración `production` del target `build` las intercambia con `fileReplacements`. Un `API_BASE_URL` (`InjectionToken` en `shared-catalog`, sin valor por defecto) es la única base; los 4 tokens por dominio derivan de él. Cada `app.config.ts` lo aporta con `provideApiBaseUrl(environment.apiBaseUrl, environment.production)`, que valida la URL (`http(s)`, solo `https` en producción, sin credenciales, query ni fragmento; quita la `/` final) y falla al arrancar si es inválida o está vacía. Sin `config.json` ni `provideAppInitializer`.

Las URLs de los remotes en `environment.prod.ts` **quedan fuera de F2** y pasan a C6 (2026-12-30, sujeta a confirmación): no se leen del `environment` sino de `webpack.prod.config.ts`, y moverlas a configuración de aplicación exige carga dinámica de remotes, que complicaría esta feature.

## Alternativas consideradas
- **`config.json` en runtime con `provideAppInitializer`** (la propuesta inicial de esta ADR) — permite cambiar la URL sin recompilar, pero la guía la califica de más compleja y para este proyecto considera suficiente build-time; añade una petición antes del arranque y depende de que `shared-catalog` siga siendo singleton para que los remotes obtengan el valor. Descartada por complejidad.
- **Variable global inyectada en `index.html` (`window.__CONFIG__`)** — runtime también, exige plantilla de despliegue y no tiene validación tipada. Descartada por la misma razón.
- **Un servicio de configuración por MFE** — duplica la lógica y rompe la base única. No se elige.

## Consecuencias
- Positivas: el mecanismo estándar de Angular, sin código de arranque asíncrono ni dependencia nueva; coincide con la guía; en el shell, los remotes obtienen la URL del injector del shell.
- Negativas / deuda aceptada (la guía lo acepta):
  - Cambiar la URL de un entorno exige **recompilar** las apps afectadas.
  - La misma URL vive en 4 ficheros `environment` (uno por app). Riesgo de divergencia: lo cubre un test que compara los `apiBaseUrl` de las 4 apps.
  - El valor de producción de `apiBaseUrl` aún no se conoce (`[NEEDS CLARIFICATION]`, C6): hasta entonces `environment.prod.ts` queda vacío y la app de producción falla al arrancar de forma visible en vez de apuntar a un destino erróneo.
  - URLs de los remotes en producción: pendientes en C6 (2026-12-30, por confirmar).
  - El backend debe permitir por CORS el `Origin` de cada entorno (no verificado).
- Cómo se verifica: tests de `provideApiBaseUrl` (válida, vacía, inválida, con credenciales, normalización) y de los 4 tokens derivados; test de consistencia de las 4 `environment`; `grep -rn "localhost:5271" packages/shared-catalog/src` sin resultados; `pnpm nx run-many -t build --configuration=production` y comprobar que el bundle de cada app contiene la URL de `environment.prod.ts`; `pnpm nx run-many -t lint test build` en verde.

## Efecto sobre la constitución
Ningún principio cambia; se sigue tomando la base de los tokens de `shared-catalog` (principio I). Al cerrar F2 hay que actualizar el «Estado actual» de los principios I y VIII (la URL fija deja de existir); es un ajuste de redacción (PATCH) que puede hacerse con `/speckit-constitution`.
