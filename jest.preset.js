const nxPreset = require('@nx/jest/preset').default;

module.exports = {
  ...nxPreset,
  coverageReporters: ['lcov', 'text-summary'],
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
