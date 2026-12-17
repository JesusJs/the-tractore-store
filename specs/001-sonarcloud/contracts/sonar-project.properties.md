# Contrato: `sonar-project.properties` (raíz)

```properties
sonar.organization=jesusjs
sonar.projectKey=JesusJs_the-tractore-store
sonar.sources=apps,packages
sonar.exclusions=**/node_modules/**,**/dist/**,**/coverage/**,**/*.spec.ts,**/*.stories.ts,**/main.ts,**/bootstrap.ts,**/test-setup.ts
sonar.coverage.exclusions=**/*.spec.ts,**/*.stories.ts,**/main.ts,**/bootstrap.ts,**/test-setup.ts
sonar.javascript.lcov.reportPaths=coverage/**/lcov.info
```

Invariantes: sin token; `projectKey` idéntico al del badge; los `SF:` del lcov son relativos a la raíz. (Solo contrato: el fichero real lo crea `/speckit-implement`.)
