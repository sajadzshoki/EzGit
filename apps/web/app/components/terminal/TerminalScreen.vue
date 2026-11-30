<script setup lang="ts">
/**
 * TerminalScreen — xterm.js host rendering the terminal session.
 *
 * Phase 1: output comes from the mock execution seam
 * (app/repositories/execution.repository.ts). Phase 3 swaps the seam for the
 * WebSocket executor; this component's contract (write lines, send input)
 * stays identical. xterm initializes on the client only.
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { useTheme } from '~/composables/useTheme';
import { useTerminalStore } from '~/stores/terminal.store';
import type { TerminalLine } from '~/types';

const host = ref<HTMLElement | null>(null);
const store = useTerminalStore();
const { theme } = useTheme();

const PROMPT = 'user@ezgit:~$ ';
const GREEN = '\x1b[38;5;78m';
const RED = '\x1b[38;5;203m';
const DIM = '\x1b[38;5;245m';
const RESET = '\x1b[0m';

let term: import('@xterm/xterm').Terminal | null = null;
let fit: import('@xterm/addon-fit').FitAddon | null = null;
let buffer = '';
let lastWrittenId = 0;

function terminalTheme() {
  // Values mirror the terminal-* tokens (packages/ui/src/tokens.ts).
  return theme.value === 'dark' || true
    ? {
        background: '#0f1319',
        foreground: '#d7dde5',
        cursor: '#d7dde5',
        selectionBackground: '#263140',
        black: '#0f1319',
        green: '#22c55e',
        red: '#f87171',
        brightGreen: '#4ade80',
      }
    : {
        background: '#0f1319',
        foreground: '#d7dde5',
        cursor: '#d7dde5',
        selectionBackground: '#263140',
        black: '#0f1319',
        green: '#22c55e',
        red: '#f87171',
        brightGreen: '#4ade80',
      };
}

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
    flushNewLines();
    writePrompt();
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
  const [{ Terminal }, { FitAddon }] = await Promise.all([
    import('@xterm/xterm'),
    import('@xterm/addon-fit'),
  ]);
  await import('@xterm/xterm/css/xterm.css');

  term = new Terminal({
    fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, Consolas, monospace",
    fontSize: 13,
    lineHeight: 1.35,
    cursorBlink: true,
    convertEol: true,
    theme: terminalTheme(),
  });
  fit = new FitAddon();
  term.loadAddon(fit);
  term.open(host.value);
  fit.fit();

  // Replay the session log (survives navigation — PRD §UI rules).
  flushNewLines();
  writePrompt();
  term.onData(handleData);
});

onBeforeUnmount(() => {
  term?.dispose();
  term = null;
});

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
  <div ref="host" class="terminal-ltr h-full w-full px-3 py-2" />
</template>
