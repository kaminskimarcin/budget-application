import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['api/**/*.test.js'],
    testTimeout: 60000,
    hookTimeout: 60000,
    fileParallelism: false,
    reporters: ['verbose', 'junit'],
    outputFile: {
      junit: 'reports/api-junit.xml',
    },
  },
});
