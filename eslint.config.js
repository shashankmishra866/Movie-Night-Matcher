const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'dist/*',
      'web-build/*',
      '.expo/*',
      'node_modules/*',
      'functions/*',
      // Untouched Expo starter files (matches .prettierignore)
      'src/app/explore.tsx',
      'src/components/animated-icon.tsx',
      'src/components/app-tabs.tsx',
      'src/components/app-tabs.web.tsx',
      'src/components/ui/collapsible.tsx',
    ],
  },
]);
