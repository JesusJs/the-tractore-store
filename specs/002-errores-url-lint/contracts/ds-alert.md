# Contrato: `ds-alert` (`ts-design-system`)

Selector `ds-alert` (prefijo `ds`, kebab-case). Sin imports de `shared-catalog`.

| Entrada/Salida | Tipo | Notas |
|---|---|---|
| `message` (input requerido) | `string` | texto plano, enlazado con interpolación (sin `innerHTML`) |
| `traceId` (input) | `string \| undefined` | si existe: "Reference: …", seleccionable |
| `severity` (input) | `'error' \| 'warning' \| 'info'` | por defecto `'error'` |
| `dismissed` (output) | `void` | emitido por el botón de cierre (`<button type="button" aria-label="Dismiss">`), accesible con Tab/Enter/Espacio; Escape cuando tiene el foco |

Accesibilidad: `role="alert"` (error) o `role="status"` (info/warning); el significado no depende solo del color (icono/texto "Error"). Colores y espaciado desde tokens (principio V). Story en Storybook.
