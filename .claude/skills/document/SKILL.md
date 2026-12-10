---
name: document
description: Actualiza README, TESTING y la documentación de despliegue tras cerrar una spec, sin inventar nada que el código no haga.
disable-model-invocation: true
---
# /document

1. Lee el diff de la spec y los documentos existentes.
2. Actualiza solo lo afectado:
   - `README.md`: qué es, cómo correrlo en 5 minutos, estructura del workspace, URL desplegada (cuando exista).
   - `TESTING.md`: tipos de test, comandos, cobertura actual por proyecto y plan.
   - `docs/cumplimiento-guia.md`: filas afectadas con evidencia.
   - `DEPLOYMENT.md` (cuando exista, C6): entornos, pipeline y rollback.
3. Cada comando que documentes debe haberse ejecutado al menos una vez; si no, márcalo `(sin verificar)`.
