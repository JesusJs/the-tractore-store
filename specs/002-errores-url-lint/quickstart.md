# Quickstart — validar F2

Prerrequisitos: Node 22 (`.nvmrc`), `pnpm install --frozen-lockfile`. Backend real solo para el escenario 3 (opcional): `http://localhost:5271`.

1. **Calidad completa** (SC-005, SC-006)
   `pnpm nx run-many -t lint` → 0 avisos de las 6 reglas; `eslint.debt.mjs` sin reglas.
   `pnpm nx run-many -t test --configuration=ci` → verde; cobertura de proyectos tocados ≥ la de `TESTING.md`.
   `pnpm nx run-many -t build --configuration=production`.
2. **Errores (US1)**: `pnpm nx test shared-catalog ts-design-system mfe_decide mfe_checkout mfe_explore` → casos 404 `VARIANT_NOT_FOUND`, 409 `OUT_OF_STOCK`, 5xx, red caída, cuerpo no JSON; botón "Out of stock" / "Availability unavailable".
3. **URL por entorno (US2)** (ADR 0004: build-time)
   - `pnpm nx run-many -t serve --projects="shell,mfe_explore,mfe_decide,mfe_checkout"` → `http://localhost:4200`; en DevTools > Network, las peticiones van a la `apiBaseUrl` de `environment.ts`.
   - Cambiar `apiBaseUrl` en `environment.ts` de las 4 apps (el test de consistencia falla si difieren) y recargar: shell y remotes cambian de destino. En producción, cambiarla exige `pnpm nx run-many -t build --configuration=production`.
   - `environment.prod.ts` con `apiBaseUrl: ''` (hasta C6) → el build de producción compila, pero la app muestra un error de arranque visible y no envía peticiones a `/api/v1`.
   - `grep -rn "localhost:5271" packages/shared-catalog/src` → sin resultados.
4. **Contrato entre MFEs (US3)**: `grep -rnE "app-mfe[_-]|ds-checkout-store|checkout-store" packages apps --include=*.html --include=*.ts` → solo los usos del inventario; `pnpm nx lint` mantiene `@nx/enforce-module-boundaries` en verde.
5. **Teclado (SC-007)**: en `/mfe_checkout/checkout`, Tab hasta "Choose a store", Enter abre el modal, Escape lo cierra, cada tienda es un botón.
