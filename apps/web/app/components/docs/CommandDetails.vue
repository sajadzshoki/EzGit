<script setup lang="ts">
/**
 * CommandDetails — documentation entry for one Git command: syntax, what it
 * does, when to use, example, expected effect, risks, related commands.
 */
import type { CommandDefinition } from '@ezgit/learning-engine';

import BaseBadge from '~/components/ui/BaseBadge.vue';
import IconBase from '~/components/ui/IconBase.vue';
import { useAppLocale } from '~/composables/useAppLocale';

const props = defineProps<{ command: CommandDefinition }>();
const emit = defineEmits<{ selectRelated: [id: string] }>();

const { t, pick } = useAppLocale();

function relatedNames(): string[] {
  return props.command.relatedCommandIds.map((id) => id.replace(/-/g, ' ').replace('git ', 'git '));
}
</script>

<template>
  <article class="rounded-lg border border-border bg-surface-sunken p-4">
    <code
      dir="ltr"
      class="mb-3 inline-block rounded-md bg-surface px-2.5 py-1 font-mono text-sm font-semibold text-accent-text"
    >
      {{ command.syntax }}
    </code>

    <section class="mb-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('docs.whatItDoes') }}</h4>
      <p class="text-sm leading-relaxed text-foreground-muted prose-fa">
        {{ pick(command.explanation) }}
      </p>
    </section>

    <section class="mb-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('docs.whenToUse') }}</h4>
      <p class="text-sm leading-relaxed text-foreground-muted prose-fa">
        {{ pick(command.whenToUse) }}
      </p>
    </section>

    <section v-if="command.examples.length > 0" class="mb-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('docs.example') }}</h4>
      <code
        dir="ltr"
        class="mb-1 block rounded-md bg-surface px-2.5 py-1.5 font-mono text-sm text-foreground"
      >
        {{ command.examples[0]!.command }}
      </code>
      <p class="text-sm text-foreground-muted prose-fa">
        {{ pick(command.examples[0]!.expected) }}
      </p>
    </section>

    <section class="mb-3">
      <h4 class="mb-1 text-sm font-semibold text-foreground">{{ t('docs.effect') }}</h4>
      <p class="text-sm text-foreground-muted prose-fa">{{ pick(command.expectedEffect) }}</p>
    </section>

    <section v-if="command.riskNotes && command.riskNotes.length > 0" class="mb-3">
      <h4 class="mb-1 flex items-center gap-1.5 text-sm font-semibold text-warning-text">
        <IconBase name="warning" :size="15" />
        {{ t('docs.risks') }}
      </h4>
      <p v-for="(note, i) in command.riskNotes" :key="i" class="text-sm text-warning-text prose-fa">
        {{ pick(note) }}
      </p>
    </section>

    <section v-if="relatedNames().length > 0">
      <h4 class="mb-1.5 text-sm font-semibold text-foreground">{{ t('docs.related') }}</h4>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="(name, i) in relatedNames()"
          :key="name"
          type="button"
          class="rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-xs text-foreground-muted hover:border-accent hover:text-accent-text"
          dir="ltr"
          @click="emit('selectRelated', command.relatedCommandIds[i]!)"
        >
          {{ name }}
        </button>
      </div>
    </section>
  </article>
</template>
