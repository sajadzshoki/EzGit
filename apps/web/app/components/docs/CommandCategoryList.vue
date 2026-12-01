<script setup lang="ts">
/**
 * CommandCategoryList — expandable categories with command rows, per the
 * dashboard reference (icon, name, count, chevron).
 */
import type { CommandCategory, CommandDefinition } from '@ezgit/learning-engine';

import CommandDetails from '~/components/docs/CommandDetails.vue';
import IconBase from '~/components/ui/IconBase.vue';
import type { IconName } from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';
import type { CommandCategoryGroup } from '~/repositories/commands.repository';

const props = defineProps<{
  groups: CommandCategoryGroup[];
  expanded: (category: CommandCategory) => boolean;
  selectedCommandId: string | null;
  searching: boolean;
}>();
const emit = defineEmits<{
  toggleCategory: [category: CommandCategory];
  selectCommand: [id: string | null];
}>();

const { t, pick } = useAppLocale();

const CATEGORY_ICONS: Record<CommandCategory, IconName> = {
  'getting-started': 'play',
  basic: 'code',
  history: 'clock',
  branching: 'branch',
  merging: 'merge',
  remote: 'cloud',
  'undoing-changes': 'undo',
  advanced: 'star',
};

const CATEGORY_LABELS: Record<CommandCategory, string> = {
  'getting-started': 'docs.catGettingStarted',
  basic: 'docs.catBasic',
  history: 'docs.catHistory',
  branching: 'docs.catBranching',
  merging: 'docs.catMerging',
  remote: 'docs.catRemote',
  'undoing-changes': 'docs.catUndoing',
  advanced: 'docs.catAdvanced',
};

function categoryLabel(category: CommandCategory): string {
  return t(CATEGORY_LABELS[category]);
}

function commandCountLabel(count: number): string {
  return t('docs.commandCount', { count });
}

function toggleRow(command: CommandDefinition) {
  emit('selectCommand', props.selectedCommandId === command.id ? null : command.id);
}
</script>

<template>
  <div class="flex flex-col">
    <div v-for="group in groups" :key="group.category">
      <!-- Category row -->
      <button
        type="button"
        class="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-start transition-colors hover:bg-state-hover"
        :aria-expanded="searching || expanded(group.category)"
        @click="emit('toggleCategory', group.category)"
      >
        <IconBase :name="CATEGORY_ICONS[group.category]" :size="17" class="text-foreground-muted" />
        <span class="flex-1 text-sm font-medium text-foreground">{{
          categoryLabel(group.category)
        }}</span>
        <span class="text-xs text-foreground-subtle">{{
          commandCountLabel(group.commands.length)
        }}</span>
        <IconBase
          name="chevron-right"
          :size="14"
          class="text-foreground-subtle transition-transform rtl:rotate-180"
          :class="searching || expanded(group.category) ? 'rotate-90 rtl:-rotate-90' : ''"
        />
      </button>

      <!-- Commands -->
      <div
        v-if="searching || expanded(group.category)"
        class="ms-3 border-s border-border-muted ps-2"
      >
        <div v-for="command in group.commands" :key="command.id">
          <button
            type="button"
            class="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-start transition-colors"
            :class="selectedCommandId === command.id ? 'bg-accent-soft' : 'hover:bg-state-hover'"
            @click="toggleRow(command)"
          >
            <code
              dir="ltr"
              class="font-mono text-xs"
              :class="selectedCommandId === command.id ? 'text-accent-text' : 'text-foreground'"
            >
              {{ command.name }}
            </code>
            <span class="flex-1 truncate text-xs text-foreground-subtle">{{
              pick(command.summary)
            }}</span>
          </button>
          <div v-if="selectedCommandId === command.id" class="px-1.5 pb-2.5">
            <CommandDetails
              :command="command"
              @select-related="(id) => emit('selectCommand', id)"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
