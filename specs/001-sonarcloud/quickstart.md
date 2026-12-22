# Quickstart — validar F1

Prerrequisitos: Node 22, pnpm 10, `pnpm install --frozen-lockfile`. Ningún valor de token se escribe en ficheros ni en el chat.

1. **Lcov local** — `pnpm nx run-many -t test --configuration=ci --parallel=3` → debe existir `coverage/**/lcov.info` (`find coverage -name lcov.info`; `SF:` relativos a la raíz). Esperado: 6 ficheros (`docs/cumplimiento-guia.md` ya lo verificó); el de `mfe_checkout` cubre 14 de 162 líneas tras el PR #2.
2. **Sintaxis del workflow** — `actionlint .github/workflows/ci.yml` (si está instalado) o revisión del diff de `ci.yml`; comprobar que el SHA del scanner lleva `# v9.0.0`.
3. **Sin secretos** — `git grep -nIE "sonar.*(token|login)\s*[:=]\s*[A-Za-z0-9]{20,}"` debe devolver 0 (SC-004).
4. **Análisis local opcional** — con `SONAR_TOKEN` ya exportado en tu shell: `docker run --rm -e SONAR_TOKEN -v "$PWD":/usr/src sonarsource/sonar-scanner-cli`. Analiza la rama local sin pasar por CI.
5. **En GitHub (requiere tu push autorizado)** — abrir PR de prueba: el job debe mostrar el paso `SonarCloud scan` tras los tests; en SonarCloud, proyecto `JesusJs_the-tractore-store` con cobertura ≠ 0 (US1).
6. **PR sin secreto** — PR de Dependabot: el paso `Check Sonar token` emite el notice y el scan se omite, el resto del job pasa (US1-4).
7. **`main`** — tras el merge, cobertura en Sonar ≈ agregado de `TESTING.md` ±1 punto (SC-002) y badge del README con estado válido (SC-005).
8. **Ruleset** — fuera de esta feature: ver `contracts/ruleset-put.md`.
