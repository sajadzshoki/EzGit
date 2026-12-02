import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
  compatibilityDate: '2026-11-30',
  modules: ['@nuxtjs/i18n'],
  css: [
    // xterm's stylesheet is bundled at build time — a runtime dynamic import of
    // this CSS fails behind preview proxies (kills the terminal entirely).
    '@xterm/xterm/css/xterm.css',
    '~/assets/css/main.css',
  ],
  // Dev-only: accept any preview host (Arena live preview proxy). Production
  // hosting is unaffected — this configures the dev server only.
  devServer: {
    allowedHosts: true,
  },
  // Same-origin `/api/v1` calls and `/ws/terminal` are forwarded to the
  // NestJS API in dev and preview; in production the host reverse-proxies
  // both to the API service (docs/ARCHITECTURE.md §3). The browser only ever
  // talks same-origin (cookies stay same-site).
  nitro: {
    devProxy: {
      '/api/': {
        target: 'http://localhost:4000/api/',
        changeOrigin: true,
      },
      '/ws/': {
        target: 'http://localhost:4000/ws/',
        changeOrigin: true,
        ws: true,
      },
    },
  },
  vite: {
    // Cast: pnpm may resolve two vite type instances (peer-set variants),
    // which makes PluginOption nominally incompatible across them.
    plugins: [tailwindcss() as unknown as never],
  },
  // Security response headers (docs/SECURITY.md §7). `unsafe-inline` is
  // limited to script/style for the pre-paint theme/locale script and
  // xterm.js inline styles (reviewed); `unsafe-eval` is never allowed.
  routeRules: {
    '/**': {
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://avatars.githubusercontent.com; font-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors 'none'",
      },
    },
  },
  app: {
    head: {
      title: 'EZgit — Learn Git by doing',
      meta: [
        {
          name: 'description',
          content: 'EZgit: learn Git by doing — lessons, docs, and a real terminal.',
        },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
      // Set theme + locale before first paint to avoid flashing (docs/DESIGN-SYSTEM.md §Theming).
      script: [
        {
          innerHTML:
            "try{var t=localStorage.getItem('ezgit-theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}else{document.documentElement.setAttribute('data-theme',window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');}var m=document.cookie.match(/(?:^|;\\s*)ezgit-locale=(en|fa)/);var l=m?m[1]:localStorage.getItem('ezgit-locale');if(l==='en'||l==='fa'){document.documentElement.setAttribute('data-locale',l);document.documentElement.setAttribute('dir',l==='fa'?'rtl':'ltr');}}catch(e){}",
        },
      ],
    },
  },
  i18n: {
    locales: [
      { code: 'en', language: 'en-US', name: 'English', file: 'en.json', dir: 'ltr' },
      { code: 'fa', language: 'fa-IR', name: 'فارسی', file: 'fa.json', dir: 'rtl' },
    ],
    defaultLocale: 'en',
    strategy: 'no_prefix',
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'ezgit-locale',
      redirectOn: 'root',
    },
  },
  typescript: {
    strict: true,
  },
  devtools: { enabled: false },
});
