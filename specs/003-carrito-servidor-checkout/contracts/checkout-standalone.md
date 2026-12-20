# Contrato: arranque suelto de `mfe_checkout`

Objetivo (FR-012, FR-013): una sola implementación del checkout y mismo comportamiento suelto (`:4203`, según los puertos de e2e) y dentro del shell.

## Piezas

| Archivo | Rol | Cambio |
|---|---|---|
| `src/index.html` | Documento del arranque suelto | Sin cambio (`<app-mfe-checkout-entry>`). |
| `src/main.ts` | Carga dinámica de `./bootstrap` con aviso de arranque | Sin cambio. |
| `src/bootstrap.ts` | `bootstrapApplication(AppComponent, appConfig)` | Cambia la raíz. |
| `src/app/app.component.ts` | Raíz mínima: `<router-outlet />`; `selector: 'app-mfe-checkout-entry'` | **Nuevo**. |
| `src/app/app.routes.ts` | Rutas del arranque suelto | Ver tabla. |
| `src/app/remote-entry/entry.routes.ts` | `./Routes` que expone Module Federation (lo carga el shell) | Sin cambio. |
| `src/app/remote-entry/entry.component.*` | Formulario y modal duplicados | **Eliminados**. |
| `src/page/checkout/checkout.component.*` | Única implementación del formulario y del modal | Foco del modal (H4). |

## Rutas

| Modo | Ruta | Resultado |
|---|---|---|
| Shell | `mfe_checkout` → `loadChildren(mfe_checkout/Routes)` | `''` carrito, `checkout`, `thanks` |
| Suelto | `mfe_checkout` → `loadChildren(remoteRoutes)` | mismas tres, **mismas URLs** |
| Suelto | `''` (exacto) y `**` | `redirectTo: 'mfe_checkout'` |

Navegaciones absolutas existentes (`/mfe_checkout/thanks`, `/mfe_checkout/checkout`) funcionan sin cambios. Las que apuntan a `/mfe_explore…` (seguir comprando; redirección del guard con carrito vacío) caen en `**` y vuelven al carrito: **limitación aceptada del modo suelto** (no hay explore).

## Invariantes comprobables

1. `grep -rn "Choose a Store" packages/mfe-checkout/src` → una sola plantilla; `grep -rn "RemoteEntryComponent" packages/mfe-checkout/src` → sin resultados.
2. Selector de `AppComponent` = tag de `index.html` (test movido desde el spec borrado).
3. Suelto y en shell: `POST /orders` llega al backend, 201 → recibo, fallo → `ds-alert` con `traceId` y carrito intacto.
4. Modal: `role="dialog"`, `aria-modal="true"`, Escape cierra, el foco vuelve al botón que lo abrió.
5. `module-federation.config.ts` sigue exponiendo solo `./Routes`.
6. `nx build mfe_checkout --configuration=production` pasa.

## Fuera de alcance

Cambiar el puerto, exponer más módulos por Module Federation, añadir un explore ficticio al modo suelto.
