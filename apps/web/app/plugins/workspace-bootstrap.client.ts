/**
 * Workspace bootstrap (client-only): loads the session and project list after
 * mount and consumes OAuth callback query params (`?auth=connected`).
 */
import { defineNuxtPlugin } from 'nuxt/app';

import { useAuthStore } from '~/stores/auth.store';
import { useProjectsStore } from '~/stores/projects.store';

export default defineNuxtPlugin((nuxtApp) => {
  const auth = useAuthStore();
  const projects = useProjectsStore();

  nuxtApp.hook('app:mounted', () => {
    void (async () => {
      auth.consumeCallbackParams(window.location.search);
      await auth.load();
      if (auth.state.signedIn) {
        await projects.load();
      }
    })();
  });
});
