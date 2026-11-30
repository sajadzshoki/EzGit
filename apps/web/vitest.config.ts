import { fileURLToPath } from 'node:url';

import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

/**
 * Vitest config for @ezgit/web.
 *
 * Component/composable tests run in happy-dom with real vue-i18n messages;
 * workspace packages resolve to their TS sources so tests never need `dist`.
 */
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./app', import.meta.url)),
      '@': fileURLToPath(new URL('./app', import.meta.url)),
      '@ezgit/shared-types': fileURLToPath(
        new URL('../../packages/shared-types/src/index.ts', import.meta.url),
      ),
      '@ezgit/learning-engine': fileURLToPath(
        new URL('../../packages/learning-engine/src/index.ts', import.meta.url),
      ),
      '@ezgit/git-core': fileURLToPath(
        new URL('../../packages/git-core/src/index.ts', import.meta.url),
      ),
      '@ezgit/ui': fileURLToPath(new URL('../../packages/ui/src/index.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'happy-dom',
    include: ['app/**/*.spec.ts'],
  },
});
