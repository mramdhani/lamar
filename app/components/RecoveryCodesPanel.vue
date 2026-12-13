<script setup lang="ts">
const props = defineProps<{ codes: string[] }>();

const toast = useToast();
const copied = ref(false);

const asText = computed(
  () =>
    [
      "Lamar — two-factor recovery codes",
      `Generated: ${new Date().toISOString()}`,
      "",
      "Each code can be used once. Store them somewhere safe.",
      "",
      ...props.codes,
    ].join("\n") + "\n",
);

const copyAll = async () => {
  try {
    await navigator.clipboard.writeText(props.codes.join("\n"));
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    toast.add({
      title: "Copy failed",
      description: "Select the codes and copy them manually.",
      color: "error",
    });
  }
};

const download = () => {
  const url = URL.createObjectURL(
    new Blob([asText.value], { type: "text/plain" }),
  );
  const link = document.createElement("a");

  link.href = url;
  link.download = "lamar-recovery-codes.txt";
  link.click();
  URL.revokeObjectURL(url);
};
</script>

<template>
  <div class="overflow-hidden rounded-lg border border-default">
    <ol
      class="grid grid-cols-2 gap-px bg-(--ui-border) font-mono text-[13px]"
      aria-label="Recovery codes"
    >
      <li
        v-for="(code, index) in codes"
        :key="code"
        class="fade-in flex items-center gap-2 bg-default px-3 py-2.5 select-all"
        :style="{ '--i': index }"
      >
        <span class="text-[10px] text-dimmed tabular">
          {{ String(index + 1).padStart(2, "0") }}
        </span>
        <span class="text-highlighted tracking-wide">{{ code }}</span>
      </li>
    </ol>
    <div class="flex gap-2 border-t border-default bg-muted/50 p-2">
      <UButton
        size="sm"
        color="neutral"
        variant="ghost"
        :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
        class="flex-1 justify-center"
        @click="copyAll"
      >
        {{ copied ? "Copied" : "Copy all" }}
      </UButton>
      <UButton
        size="sm"
        color="neutral"
        variant="ghost"
        icon="i-lucide-download"
        class="flex-1 justify-center"
        @click="download"
      >
        Download .txt
      </UButton>
    </div>
  </div>
</template>
