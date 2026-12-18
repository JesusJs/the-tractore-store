// Deuda de lint preexistente (F0): reglas degradadas a "warn" para que la CI nazca en verde
// sin cambiar funcionalidad (renombrar selectores/outputs rompe consumidores).
// Cada regla se retira de aquí al corregirla; ver docs/cumplimiento-guia.md.
export default [
  {
    files: ['**/*.ts'],
    rules: {
      '@angular-eslint/component-selector': 'warn',
      '@angular-eslint/no-output-native': 'warn',
      '@typescript-eslint/no-empty-function': 'warn',
    },
  },
  {
    files: ['**/*.html'],
    rules: {
      '@angular-eslint/template/label-has-associated-control': 'warn',
      '@angular-eslint/template/click-events-have-key-events': 'warn',
      '@angular-eslint/template/interactive-supports-focus': 'warn',
    },
  },
];
