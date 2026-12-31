const typescript = require('@typescript-eslint/eslint-plugin')
const parser = require('@typescript-eslint/parser')
const react = require('eslint-plugin-react')
const accessibility = require('eslint-plugin-jsx-a11y')
const prettier = require('eslint-plugin-prettier')

module.exports = [
  {
    ignores: [
      '.next/**',
      '.next-ui-tests/**',
      'playwright-report/**',
      'test-results/**',
      'research/**',
      'next-env.d.ts',
    ],
  },
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: {
      '@typescript-eslint': typescript,
      react,
      'jsx-a11y': accessibility,
      prettier,
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...accessibility.flatConfigs.recommended.rules,
      'jsx-a11y/accessible-emoji': ['error'],
      'prettier/prettier': ['error'],
      // Listed by hand: the recommended typescript-eslint rules are not adopted.
      '@typescript-eslint/adjacent-overload-signatures': ['error'],
      '@typescript-eslint/consistent-type-assertions': ['error'],
      '@typescript-eslint/no-array-constructor': ['error'],
      '@typescript-eslint/no-empty-function': ['error'],
      '@typescript-eslint/no-empty-interface': ['error'],
      '@typescript-eslint/no-explicit-any': ['warn'],
      '@typescript-eslint/no-inferrable-types': ['error'],
      '@typescript-eslint/no-misused-new': ['error'],
      '@typescript-eslint/no-namespace': ['error'],
      '@typescript-eslint/no-non-null-assertion': ['warn'],
      '@typescript-eslint/no-this-alias': ['error'],
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          caughtErrors: 'none',
        },
      ],
      '@typescript-eslint/no-use-before-define': ['error'],
      '@typescript-eslint/no-var-requires': ['error'],
      '@typescript-eslint/prefer-namespace-keyword': ['error'],
      '@typescript-eslint/triple-slash-reference': ['error'],
      'no-var': ['error'],
      'prefer-const': ['error'],
      'prefer-rest-params': ['error'],
      'prefer-spread': ['error'],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/firestore/pipelines', '**/firestore/lite/pipelines'],
              message: 'next.config.js leaves out the code that they need.',
            },
          ],
        },
      ],
      // The rule above does not see import(), which is how the app loads
      // Firestore.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportExpression[source.value=/firestore.*pipelines$/]',
          message: 'next.config.js leaves out the code that they need.',
        },
      ],
      '@typescript-eslint/no-wrapper-object-types': ['error'],
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: ['class', 'typeAlias', 'typeParameter'],
          format: ['PascalCase'],
        },
        {
          selector: 'interface',
          format: ['PascalCase'],
          custom: {
            regex: '^I[A-Z]',
            match: false,
          },
        },
      ],
    },
  },
  {
    files: ['**/*.js'],
    rules: { '@typescript-eslint/no-var-requires': 'off' },
  },
]
