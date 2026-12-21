const nxPreset = require('@nx/jest/preset').default;

module.exports = {
  ...nxPreset,
  coverageReporters: ['lcov', 'text-summary'],
  // Each project runs jest on its own, so this is a per-project floor (only enforced when coverage is collected, e.g. `--configuration=ci`).
  coverageThreshold: { global: { lines: 80 } },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.spec.ts',
    '!src/**/*.stories.ts',
    '!src/**/main.ts',
    '!src/**/bootstrap.ts',
    '!src/**/boot-error.ts',
    '!src/environments/**',
    '!src/test-setup.ts',
  ],
};
