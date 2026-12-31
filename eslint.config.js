import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', '.shots', 'test-results', 'playwright-report', 'scripts'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['**/*.tsx'],
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
  {
    // The rules must be reproducible: no browser, no clock, no hidden randomness, no view code.
    files: ['src/core/**', 'src/content/**'],
    rules: {
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'performance', 'Date'],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random' }],
      'no-restricted-imports': ['error', { patterns: ['react*', 'pixi*', '*/ui/*', '*/render/*', '*/save/*'] }],
    },
  },
);
