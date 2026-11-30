/**
 * Test helpers — mount components with real vue-i18n messages and a memory
 * router so localization and navigation behave like the app.
 */

import { createMemoryHistory, createRouter } from 'vue-router';
import { mount } from '@vue/test-utils';
import type { MountingOptions } from '@vue/test-utils';
import { createI18n } from 'vue-i18n';

import en from '../i18n/locales/en.json';
import fa from '../i18n/locales/fa.json';

export function createTestI18n(locale: 'en' | 'fa' = 'en') {
  return createI18n({
    legacy: false,
    locale,
    fallbackLocale: 'en',
    messages: { en, fa },
    missingWarn: false,
    fallbackWarn: false,
  });
}

export async function createTestRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div>learning</div>' } },
      { path: '/learn', component: { template: '<div>learn</div>' } },
      { path: '/documentation', component: { template: '<div>docs</div>' } },
      { path: '/playground', component: { template: '<div>playground</div>' } },
    ],
  });
  await router.push('/');
  await router.isReady();
  return router;
}

export async function mountWithPlugins(
  component: Parameters<typeof mount>[0],
  options: MountingOptions<unknown> = {},
) {
  const i18n = createTestI18n();
  const router = await createTestRouter();
  const extraGlobal = options.global ?? {};
  return mount(component, {
    ...options,
    global: {
      ...extraGlobal,
      plugins: [i18n, router],
      stubs: { teleport: true, ...((extraGlobal.stubs as object) ?? {}) },
    },
    // Mounting options differ per component signature; the helper is generic.
  } as never);
}

/** Renders every message key path for locale-completeness assertions. */
export function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix === '' ? key : `${prefix}.${key}`;
    return typeof value === 'object' && value !== null
      ? collectKeys(value as Record<string, unknown>, path)
      : [path];
  });
}
