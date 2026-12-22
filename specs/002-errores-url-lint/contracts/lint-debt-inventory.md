# Inventario de `eslint.debt.mjs` (25 avisos, medidos con `pnpm nx run-many -t lint --skip-nx-cache` el 2026-12-18)

Regla → corrección → ¿renombra algo usado entre MFEs?

| # | Archivo:línea | Regla | Corrección | ¿Rompe contrato entre MFEs? |
|---|---|---|---|---|
| 1 | `mfe-explore/src/app/remote-entry/entry.component.ts:10` | component-selector | `app-mfe_explore-entry` → `app-mfe-explore-entry`; actualizar `mfe-explore/src/index.html:11` | No: solo lo usa su `index.html` (arranque suelto); el shell usa `./Routes` |
| 2 | `mfe-decide/src/app/remote-entry/entry.component.ts:21` | component-selector | `app-mfe_decide-entry` → `app-mfe-decide-entry`; `mfe-decide/src/index.html:11` | No (ídem) |
| 3 | `mfe-checkout/src/app/remote-entry/entry.component.ts:22` | component-selector | `app-mfe_checkout-entry` → `app-mfe-checkout-entry`; `mfe-checkout/src/index.html:11` (este componente **se conserva**: `bootstrap.ts` lo usa como raíz del arranque suelto) | No (ídem) |
| 4–5 | `ts-design-system/.../checkout-store.component.ts:21,22` | no-output-native | `select` → `storeSelected`, `close` → `dismissed`; actualizar su plantilla | No: componente sin consumidores y no exportado en `index.ts` |
| 6 | `mfe-decide/.../entry.component.ts:100` | no-empty-function | `error: () => {}` → `error: () => this.recommendations.set([])` (degrada sin recomendaciones) | No |
| 7 | `mfe-decide/.../entry.component.html:31` | label-has-associated-control | `<label>` de "Select Variant" sobre un grupo (`ds-variant-option`): usar `<span id>` + `role="group" aria-labelledby` | No |
| 8–11 | `mfe-checkout/.../remote-entry/entry.component.html:15,22,38,64` | label-has-associated-control | `for`/`id` por campo (o `<label>` envolvente); ids únicos, en el array de `extraPickups` con `$index` | No |
| 12–17 | `mfe-checkout/.../remote-entry/entry.component.html:89,90,94` | click-events-have-key-events + interactive-supports-focus (3 elementos × 2) | overlay: `(keydown.escape)` + `role="dialog" aria-modal`; backdrop sin `(click)` en `div` o con `<button>` de cierre; ítems de tienda → `<button type="button">` | No |
| 18–21 | `mfe-checkout/.../page/checkout/checkout.component.html:10,17,44,71` | label-has-associated-control | igual que 8–11 | No |
| 22–25 | `mfe-checkout/.../page/checkout/checkout.component.html:102,103` | click + focus (2 elementos × 2) | igual que 12–17 | No |

Total = **25**: component-selector 3, no-output-native 2, no-empty-function 1, label-has-associated-control 9, click-events-have-key-events 5, interactive-supports-focus 5.

Notas
- Ninguno de los 25 avisos estaba en `pages/produc-detail` (eliminado en `f402850`), así que el total no cambia.
- La verificación de "no rompe" se apoya en `grep` de selectores/outputs sobre `packages/` y `apps/` (resultado: solo los usos de la tabla). Se repite en el quickstart.
- Los avisos de otras reglas (`no-unused-vars`, `no-explicit-any`: 54 avisos en total en el lint) **no** son parte de esta deuda (spec, Assumptions).
- Si al corregir las plantillas apareciera un consumidor entre MFEs no detectado: alias temporal + migración + retirada en PR posterior; no se relajan `depConstraints` (FR-019).
