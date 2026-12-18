## Qué cambia y por qué

<!-- Resumen breve. Enlaza el issue o la fase de la guía (p. ej. F3, C2) si aplica. -->

## Tipo de cambio

- [ ] Funcionalidad
- [ ] Corrección
- [ ] Refactor / deuda técnica (sin cambio funcional)
- [ ] CI / tooling / documentación

## Checklist

- [ ] `pnpm nx affected -t lint test build` pasa en local
- [ ] Añadí o actualicé tests para el cambio (ver `TESTING.md`)
- [ ] No bajé la cobertura de los proyectos tocados
- [ ] Respeta los límites de módulos de Nx (MFEs solo dependen de `shared-catalog` y `ts-design-system`)
- [ ] Sin secretos, tokens ni datos personales en el código, los logs o las capturas
- [ ] Si cambia la URL de la API, el contrato con el backend o Module Federation, lo documenté en el README

## Cómo probarlo

<!-- Pasos o comandos para verificar; capturas si hay cambio visual. -->
