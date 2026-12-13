<script setup lang="ts">
import {
  applicationSchema,
  statuses,
  type Application,
} from "#shared/schemas/application";
import type { FormSubmitEvent } from "@nuxt/ui";

const props = defineProps<{
  initialData: Application | null;
  isSubmitting: boolean;
}>();

const today = () => new Date().toISOString().slice(0, 10);

const form = reactive<Application>({
  company: props.initialData?.company ?? "",
  position: props.initialData?.position ?? "",
  appliedDate: props.initialData?.appliedDate ?? today(),
  status: props.initialData?.status ?? "Applied",
});

watch(
  () => props.initialData,
  (next) => {
    form.company = next?.company ?? "";
    form.position = next?.position ?? "";
    form.appliedDate = next?.appliedDate ?? today();
    form.status = next?.status ?? "Applied";
  },
);

const emit = defineEmits<{
  submit: [data: Application];
  cancel: [];
}>();

const onSubmit = (event: FormSubmitEvent<Application>) => {
  emit("submit", event.data);
};
</script>

<template>
  <UForm
    :state="form"
    :schema="applicationSchema"
    class="space-y-4"
    @submit="onSubmit"
  >
    <UFormField label="Company" name="company" required>
      <UInput
        v-model="form.company"
        placeholder="e.g. Cloudflare"
        class="w-full"
        :disabled="isSubmitting"
      />
    </UFormField>

    <UFormField label="Position" name="position" required>
      <UInput
        v-model="form.position"
        placeholder="e.g. Security Engineer"
        class="w-full"
        :disabled="isSubmitting"
      />
    </UFormField>

    <div class="grid gap-4 sm:grid-cols-2">
      <UFormField label="Applied date" name="appliedDate" required>
        <UInput
          v-model="form.appliedDate"
          type="date"
          class="w-full"
          :disabled="isSubmitting"
        />
      </UFormField>

      <UFormField label="Status" name="status" required>
        <USelect
          v-model="form.status"
          :items="[...statuses]"
          class="w-full"
          :disabled="isSubmitting"
        />
      </UFormField>
    </div>

    <div class="flex justify-end gap-2 pt-2">
      <UButton
        color="neutral"
        variant="outline"
        type="button"
        :disabled="isSubmitting"
        @click="emit('cancel')"
      >
        Cancel
      </UButton>

      <UButton type="submit" :loading="isSubmitting" :disabled="isSubmitting">
        {{ initialData ? "Save changes" : "Add application" }}
      </UButton>
    </div>
  </UForm>
</template>
