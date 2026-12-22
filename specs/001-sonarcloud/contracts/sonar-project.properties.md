# Contrato: `sonar-project.properties` (raíz)

```properties
sonar.organization=jesusjs
sonar.projectKey=JesusJs_the-tractore-store
sonar.exclusions=**/node_modules/**,**/dist/**,**/coverage/**,.specify/**,.claude/**,.github/**,specs/**,docs/**,**/*.spec.ts,**/*.stories.ts,**/main.ts,**/bootstrap.ts,**/test-setup.ts
sonar.coverage.exclusions=**/*.spec.ts,**/*.stories.ts,**/main.ts,**/bootstrap.ts,jest.preset.js,**/jest.config.ts,**/playwright.config.ts,**/webpack.config.*,**/webpack.prod.config.*,**/module-federation.config.*,**/tailwind.config.*,**/postcss.config.*,**/eslint.config.*,**/test-setup.ts
sonar.javascript.lcov.reportPaths=coverage/**/lcov.info
sonar.qualitygate.wait=true
sonar.qualitygate.timeout=300
```

`sonar.qualitygate.wait=true` hace que el scanner espere el resultado del Quality Gate y falle el paso (y con él el job `main`) si el gate no pasa; `timeout` son 300 s. La acción `sonarqube-scan-action` v9 no tiene un input propio para esto: sus parámetros extra van en este fichero o en `args` (README de la acción en el SHA fijado).

Invariantes: sin `sonar.sources` (el alcance del proyecto lo define `sonar.exclusions`; el scanner avisa de que `sources` ya no tiene efecto); sin token; `projectKey` idéntico al del badge; los `SF:` del lcov son relativos a la raíz. (Solo contrato: el fichero real lo crea `/speckit-implement`.)
