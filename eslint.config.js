const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  {
    ignores: [
      'node_modules/**',
      'presentation/build/**',
      'uploads/**',
    ],
  },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-console': 'off',
      'no-hardcoded-credentials': 'off',
    },
  },
  {
    files: ['v1-vulnerable/**/*.js'],
    rules: {
      'no-secrets/no-secrets': 'off',
    },
  },
];
