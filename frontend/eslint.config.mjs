import tseslint from 'typescript-eslint';
import eslintConfigPrettier from 'eslint-config-prettier';
import reactPlugin from 'eslint-plugin-react';
import reactHooksPlugin from 'eslint-plugin-react-hooks';

export default tseslint.config(
  {
    ignores: ['node_modules/**', '.next/**', 'dist/**', 'scripts/**', 'e2e/**'],
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      ...tseslint.configs.recommended,
      reactPlugin.configs.flat.recommended,
      {
        plugins: {
          'react-hooks': reactHooksPlugin,
        },
        rules: {
          ...reactHooksPlugin.configs.recommended.rules,
          '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
          '@typescript-eslint/no-explicit-any': ['warn'],
          'react/react-in-jsx-scope': 'off',
          'react/prop-types': 'off',
          'react/no-unknown-property': 'off',
          'react/display-name': 'off',
        },
      },
      eslintConfigPrettier,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: {
      react: {
        version: '19.1',
      },
    },
  }
);
