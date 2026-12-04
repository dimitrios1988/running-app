// @ts-check
const { defineConfig } = require('eslint/config');
const angular = require('angular-eslint');

module.exports = defineConfig([
  {
    files: ['**/*.ts'],
    extends: [angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-class-suffix': [
        'error',
        {
          suffixes: ['Page', 'Component'],
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'app',
          style: 'kebab-case',
        },
      ],
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'app',
          style: 'camelCase',
        },
      ],
      // New in angular-eslint 22's recommended set. The Angular 22 update pinned
      // every component to ChangeDetectionStrategy.Eager to keep Angular 21
      // behaviour; moving components to OnPush is separate work.
      '@angular-eslint/prefer-on-push-component-change-detection': 'off',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@ionic/angular/lazy',
              message:
                "Import Ionic components from '@ionic/angular'. The app bootstraps with provideIonicAngular(), so IonicModule's lazy custom-element loader never runs and any tag registered only via IonicModule silently fails to upgrade in optimized production builds.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.spec.ts'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended],
    rules: {},
  },
]);
