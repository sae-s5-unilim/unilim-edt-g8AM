import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import vue from 'eslint-plugin-vue';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import vueParser from 'vue-eslint-parser';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      'apps/api/src/generated/**',
      '**/.agents/**',
      '**/.venv/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Règle d'équipe : aucun `any`, les données inconnues sont typées `unknown` puis validées.
      '@typescript-eslint/no-explicit-any': 'error',
      // Le préfixe `_` marque ce qu'on écarte volontairement, y compris dans une
      // déstructuration qui sert à retirer des attributs avant de propager le reste.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },
  // Le front : composants Vue, code navigateur.
  ...vue.configs['flat/recommended'],
  {
    files: ['apps/web/**/*.{ts,vue}'],
    languageOptions: {
      globals: globals.browser,
      parser: vueParser,
      parserOptions: {
        parser: tseslint.parser,
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: ['.vue'],
      },
    },
    rules: {
      // `console.error` et `console.warn` sont les seules traces qu'on garde : un
      // `console.log` oublié est du débogage qui a échappé à la revue.
      'no-console': ['error', { allow: ['error', 'warn'] }],

      // Les composants génériques portent un nom court assumé (Popup, Sidebar, Icon, Filter) :
      // le dossier dit déjà de quoi il s'agit.
      'vue/multi-word-component-names': 'off',

      // Vue 3 n'a plus de filtres du tout : la règle ne peut donc rien attraper de réel, et
      // elle prend les unions TypeScript d'un transtypage (`x as string | number`) pour la
      // syntaxe `|` de Vue 2.
      'vue/no-deprecated-filter': 'off',
    },
  },
  {
    // Fichiers de configuration du front : hors du programme TypeScript, donc pas de règles
    // qui demandent le typage.
    files: ['apps/web/*.js', 'apps/web/*.cjs'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    files: ['**/*.mjs', '**/*.config.ts'],
    ...tseslint.configs.disableTypeChecked,
  },
  prettier,
);
