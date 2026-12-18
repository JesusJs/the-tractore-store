import nx from '@nx/eslint-plugin';

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    ignores: ['**/dist'],
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?js$'],
          depConstraints: [
            // shell: de todos
            {
              sourceTag: 'type:app',
              onlyDependOnLibsWithTags: [
                'type:mfe',
                'type:lib-shared',
                'type:lib-ui',
              ],
            },
            // MFEs: solo shared-catalog y ts-design-system, nunca entre ellos
            {
              sourceTag: 'type:mfe',
              onlyDependOnLibsWithTags: ['type:lib-shared', 'type:lib-ui'],
            },
            // ts-design-system: a lo sumo los modelos compartidos
            {
              sourceTag: 'type:lib-ui',
              onlyDependOnLibsWithTags: ['type:lib-shared'],
            },
            // shared-catalog: de nadie
            {
              sourceTag: 'type:lib-shared',
              onlyDependOnLibsWithTags: [],
            },
            {
              sourceTag: 'type:e2e',
              onlyDependOnLibsWithTags: ['type:app', 'type:mfe'],
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      '**/*.ts',
      '**/*.tsx',
      '**/*.cts',
      '**/*.mts',
      '**/*.js',
      '**/*.jsx',
      '**/*.cjs',
      '**/*.mjs',
    ],
    // Override or add rules here
    rules: {},
  },
];
