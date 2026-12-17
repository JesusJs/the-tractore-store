---
name: api-contract
description: Contrato HTTP con el backend (rutas /api/v1, cookie de sesión, errores, URL configurable). Cárgala al tocar servicios HTTP, interceptores o tokens de URL.
---
# Contrato con el backend

La fuente de verdad es el contrato del backend en GitHub: https://github.com/JesusJs/the-tractor-store-backend-java/blob/main/docs/api-contract.md (repo `JesusJs/the-tractor-store-backend-java`: léelo con `gh api` o desde el repo hermano; no copies su contenido aquí). Si el front y el contrato discrepan, manda el contrato: avísame y se resuelve con el autor y una ADR; nunca inventes campos (principio I de la constitución).

Reglas del lado del front:
- Todas las rutas cuelgan de `/api/v1/...`. La base sale de los tokens de `packages/shared-catalog/src/lib/tokens.ts`, nunca de literales en componentes.
- Toda petición al backend usa `withCredentials: true` (cookie de sesión `ts_session`, HttpOnly).
- El backend responde errores con `{ code, message, details?, traceId }` y `X-Trace-Id`. El interceptor debe conservar `status` y ese cuerpo; la UI debe mostrar 404 y 409 de forma legible (hoy no lo hace: deuda).
- Hoy el carrito vive en `localStorage` (`tractor_cart`); `GET /api/v1/cart` solo se llama para obtener la cookie. Consumir el carrito del servidor es la issue #1 del repo.
- La URL base hoy es `http://localhost:5271` fija (`BACKEND_BASE`); pasarla a configuración por entorno está pendiente (C6).
- Cada endpoint nuevo consumido: un test con `HttpTestingController` que compruebe método, URL y `withCredentials`.
