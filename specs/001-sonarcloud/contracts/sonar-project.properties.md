# Contrato: `sonar-project.properties` (raíz)

```properties
sonar.organization=jesusjs
sonar.projectKey=JesusJs_the-tractore-store
sonar.exclusions=**/node_modules/**,**/dist/**,**/coverage/**,.specify/**,.claude/**,.github/**,specs/**,docs/**,**/*.spec.ts,**/*.stories.ts,**/main.ts,**/bootstrap.ts,**/test-setup.ts
sonar.coverage.exclusions=**/*.spec.ts,**/*.stories.ts,**/main.ts,**/bootstrap.ts,jest.preset.js,**/jest.config.ts,**/*.config.ts,**/*.config.js,**/*.config.mjs,**/webpack.config.*,**/module-federation.config.*,**/tailwind.config.*,**/test-setup.ts
sonar.javascript.lcov.reportPaths=coverage/**/lcov.info
```

Invariantes: sin `sonar.sources` (el alcance del proyecto lo define `sonar.exclusions`; el scanner avisa de que `sources` ya no tiene efecto); sin token; `projectKey` idéntico al del badge; los `SF:` del lcov son relativos a la raíz. (Solo contrato: el fichero real lo crea `/speckit-implement`.)
