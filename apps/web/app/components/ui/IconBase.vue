<script setup lang="ts">
/**
 * IconBase — inline SVG icon set (stroke style). No icon dependency: the
 * icons are simple geometric shapes that follow the reference visual language.
 */
export type IconName =
  | 'home'
  | 'book'
  | 'book-open'
  | 'terminal'
  | 'folder'
  | 'file'
  | 'plus'
  | 'x'
  | 'check'
  | 'check-circle'
  | 'info'
  | 'search'
  | 'play'
  | 'code'
  | 'clock'
  | 'branch'
  | 'merge'
  | 'commit'
  | 'cloud'
  | 'undo'
  | 'star'
  | 'bulb'
  | 'external'
  | 'github'
  | 'sun'
  | 'moon'
  | 'trash'
  | 'refresh'
  | 'user'
  | 'sign-out'
  | 'bars'
  | 'arrow-right'
  | 'chevron-down'
  | 'chevron-up'
  | 'chevron-right'
  | 'panel-left'
  | 'panel-right'
  | 'maximize'
  | 'warning';

interface IconSpec {
  d: string;
  viewBox?: string;
  fill?: boolean;
}

const ICONS: Record<IconName, IconSpec> = {
  home: { d: 'M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' },
  book: {
    d: 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z M20 17H6.5a2.5 2.5 0 0 0 0 5H20',
  },
  'book-open': {
    d: 'M2 4h5a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-5a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h6z',
  },
  terminal: { d: 'M4 17l6-6-6-6 M12 19h8' },
  folder: { d: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z' },
  file: { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6' },
  plus: { d: 'M12 5v14 M5 12h14' },
  x: { d: 'M18 6L6 18 M6 6l12 12' },
  check: { d: 'M20 6L9 17l-5-5' },
  'check-circle': { d: 'M22 11.08V12a10 10 0 1 1-5.93-9.14 M22 4L12 14.01l-3-3' },
  info: { d: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 16v-4 M12 8h.01' },
  search: { d: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35' },
  play: { d: 'M6 4l14 8-14 8V4z' },
  code: { d: 'M16 18l6-6-6-6 M8 6l-6 6 6 6' },
  clock: { d: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2' },
  branch: {
    d: 'M6 3v12 M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M21 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M6 15a9 9 0 0 1 9-9',
  },
  merge: {
    d: 'M21 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M6 21V9a9 9 0 0 1 9 9',
  },
  commit: { d: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M12 3v6 M12 15v6' },
  cloud: { d: 'M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z' },
  undo: { d: 'M1 4v6h6 M3.51 15a9 9 0 1 0 2.13-9.36L1 10' },
  star: {
    d: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  },
  bulb: {
    d: 'M9 18h6 M10 22h4 M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z',
  },
  external: {
    d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6 M15 3h6v6 M10 14L21 3',
  },
  github: {
    d: 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.018 8.018 0 0 0 16 8c0-4.42-3.58-8-8-8z',
    viewBox: '0 0 16 16',
    fill: true,
  },
  sun: {
    d: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z M12 1v2 M12 21v2 M4.22 4.22l1.42 1.42 M18.36 18.36l1.42 1.42 M1 12h2 M21 12h2 M4.22 19.78l1.42-1.42 M18.36 5.64l1.42-1.42',
  },
  moon: { d: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z' },
  trash: {
    d: 'M3 6h18 M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2 M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6 M10 11v6 M14 11v6',
  },
  refresh: {
    d: 'M23 4v6h-6 M1 20v-6h6 M3.51 9a9 9 0 0 1 14.85-3.36L23 10 M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
  },
  user: { d: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
  'sign-out': { d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9' },
  bars: { d: 'M5 20v-6 M12 20V10 M19 20V4' },
  'arrow-right': { d: 'M5 12h14 M12 5l7 7-7 7' },
  'chevron-down': { d: 'M6 9l6 6 6-6' },
  'chevron-up': { d: 'M18 15l-6-6-6 6' },
  'chevron-right': { d: 'M9 6l6 6-6 6' },
  'panel-left': { d: 'M3 4h18v16H3z M9 4v16' },
  'panel-right': { d: 'M3 4h18v16H3z M15 4v16' },
  maximize: {
    d: 'M8 3H5a2 2 0 0 0-2 2v3 M16 3h3a2 2 0 0 1 2 2v3 M8 21H5a2 2 0 0 1-2-2v-3 M16 21h3a2 2 0 0 0 2-2v-3',
  },
  warning: {
    d: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z M12 9v4 M12 17h.01',
  },
};

const props = withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 20 });

const spec = ICONS[props.name];
</script>

<template>
  <svg
    :width="size"
    :height="size"
    :viewBox="spec.viewBox ?? '0 0 24 24'"
    :fill="spec.fill === true ? 'currentColor' : 'none'"
    :stroke="spec.fill === true ? 'none' : 'currentColor'"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class="shrink-0"
  >
    <path :d="spec.d" />
  </svg>
</template>
