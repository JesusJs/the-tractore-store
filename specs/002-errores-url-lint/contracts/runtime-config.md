# Contrato: configuración de runtime

Fichero `config.json`, servido en la raíz de cada app (junto a `index.html`), copiado de `config/config.json`:
```json
{ "apiBaseUrl": "http://localhost:5271" }
```
- Obligatorio y válido: `apiBaseUrl` string, URL absoluta `http(s)`, sin credenciales (`user:pass@`). Se quita una `/` final.
- Sin secretos (FR-014). Se carga con `cache: 'no-store'` antes del arranque (`provideAppInitializer`).
- Fallo (404, no JSON, campo ausente o inválido) → el arranque aborta y la app muestra un mensaje de error de configuración; no se envían peticiones.
- Tokens derivados: `CATALOG_API_URL = <base>/api/v1/catalog`, `INVENTORY_API_URL = …/inventory`, `CART_API_URL = …/cart`, `ORDER_API_URL = …/orders`. Cualquier otro literal de URL de backend está prohibido (FR-011, SC-004).
- Despliegue: reemplazar `dist/**/config.json` por el del entorno; no requiere recompilar. El backend debe permitir el `Origin` del front (CORS) `[NEEDS CLARIFICATION]` para cada entorno de C6.
