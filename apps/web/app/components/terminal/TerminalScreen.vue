<script setup lang="ts">
/**
 * TerminalScreen — xterm.js host rendering the terminal session.
 *
 * Phase 3: output streams from the sandbox session
 * (app/repositories/execution.repository.ts — WebSocket). Lines may arrive
 * asynchronously, so output is flushed on change and the prompt returns when
 * the session reports ready. xterm initializes on the client only.
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { useTerminalStore } from '~/stores/terminal.store';
import type { TerminalLine } from '~/types';

const host = ref<HTMLElement | null>(null);
const failed = ref(false);
const store = useTerminalStore();

const PROMPT = 'user@ezgit:~$ ';
const GREEN = '\x1b[38;5;78m';
const RED = '\x1b[38;5;203m';
const DIM = '\x1b[38;5;245m';
const RESET = '\x1b[0m';

let term: import('@xterm/xterm').Terminal | null = null;
let fit: import('@xterm/addon-fit').FitAddon | null = null;
let buffer = '';
let lastWrittenId = 0;

// The terminal keeps one look in both themes (terminal-* tokens are
// theme-invariant by design — docs/DESIGN-SYSTEM.md §Theming).
const TERMINAL_THEME = {
  background: '#0f1319',
  foreground: '#d7dde5',
  cursor: '#d7dde5',
  selectionBackground: '#263140',
  black: '#0f1319',
  green: '#22c55e',
  red: '#f87171',
  brightGreen: '#4ade80',
} as const;

function writeLine(line: TerminalLine) {
  if (term === null) return;
  switch (line.kind) {
    case 'command':
      term.write(`${GREEN}${PROMPT}${RESET}${line.text}\r\n`);
      break;
    case 'err':
      term.write(`${RED}${line.text}${RESET}\r\n`);
      break;
    case 'system':
      term.write(`${DIM}${line.text}${RESET}\r\n`);
      break;
    default:
      term.write(`${line.text}\r\n`);
  }
}

function writePrompt() {
  term?.write(`${GREEN}${PROMPT}${RESET}`);
}

function flushNewLines() {
  const lines = store.state.lines;
  for (const line of lines) {
    if (line.id > lastWrittenId) {
      writeLine(line);
      lastWrittenId = line.id;
    }
  }
}

function handleData(data: string) {
  if (term === null) return;
  if (data === '\r') {
    const input = buffer;
    buffer = '';
    term.write('\r\n');
    store.execute(input);
    // A synchronous outcome (echoed error/clear) already has its lines; for a
    // real run the prompt returns when the session flips back to ready.
    if (store.state.status !== 'busy') {
      flushNewLines();
      writePrompt();
    }
    return;
  }
  if (data === '\x7f') {
    if (buffer.length > 0) {
      buffer = buffer.slice(0, -1);
      term.write('\b \b');
    }
    return;
  }
  if (data === '\x03') {
    buffer = '';
    term.write(`${GREEN}${PROMPT}${RESET}`);
    return;
  }
  if (data >= ' ' && data !== '\x7f') {
    buffer += data;
    term.write(data);
  }
}

onMounted(async () => {
  if (host.value === null) return;
  try {
    const [{ Terminal }, { FitAddon }] = await Promise.all([
      import('@xterm/xterm'),
      import('@xterm/addon-fit'),
    ]);

    term = new Terminal({
      fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, Consolas, monospace",
      fontSize: 13,
      lineHeight: 1.35,
      cursorBlink: true,
      convertEol: true,
      theme: TERMINAL_THEME,
    });
    fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host.value);
    fit.fit();

    // Replay the session log (survives navigation — PRD §UI rules).
    flushNewLines();
    writePrompt();
    term.onData(handleData);
  } catch (error) {
    // Never let a terminal init failure take the app down (template falls
    // back to plain lines below).
    console.error('xterm failed to initialize:', error);
    failed.value = true;
  }
});

onBeforeUnmount(() => {
  term?.dispose();
  term = null;
});

watch(
  () => store.state.lines.length,
  () => flushNewLines(),
);

watch(
  () => store.state.status,
  (status) => {
    if (status === 'ready') {
      flushNewLines();
      writePrompt();
    }
  },
);

watch(
  () => store.state.clearTick,
  () => {
    // Store ids keep increasing across clears, so lastWrittenId stays valid.
    term?.clear();
    buffer = '';
    writePrompt();
  },
);
</script>

<template>
  <div v-if="!failed" ref="host" class="terminal-ltr h-full w-full px-3 py-2" />
  <!-- Plain fallback if xterm cannot initialize — keeps the session visible. -->
  <div v-else class="terminal-ltr h-full w-full overflow-y-auto px-3 py-2 font-mono text-xs">
    <p v-for="line in store.state.lines" :key="line.id" class="whitespace-pre-wrap">
      {{ line.kind === 'command' ? `${PROMPT}${line.text}` : line.text }}
    </p>
    <p>{{ PROMPT }}</p>
  </div>
</template>
