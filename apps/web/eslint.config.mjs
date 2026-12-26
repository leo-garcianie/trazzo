import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ['src/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: {
      // Every text lives in messages/, so it exists in every language.
      'react/jsx-no-literals': [
        'error',
        { noStrings: true, allowedStrings: ['Trazzo'], ignoreProps: true },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    '.amplify/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // The journeys create and delete it while this runs.
    'test-results/**',
  ]),
]);

export default eslintConfig;
