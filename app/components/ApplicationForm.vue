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

const form = reactive<Application>({
  company: props.initialData?.company ?? "",
  position: props.initialData?.position ?? "",
  appliedDate: props.initialData?.appliedDate ?? "",
  status: props.initialData?.status ?? "Applied",
});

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
    class="space-y-4"
    @submit="onSubmit"
    :schema="applicationSchema"
  >
    <UFormField label="Company" name="company">
      <UInput
        v-model="form.company"
        placeholder="Enter company name"
        class="w-full"
      />
    </UFormField>
    <UFormField label="Position" name="position">
      <UInput
        v-model="form.position"
        placeholder="Enter position name"
        class="w-full"
      />
    </UFormField>
    <UFormField label="Applied Date" name="appliedDate">
      <UInput
        v-model="form.appliedDate"
        placeholder="Enter applied date"
        class="w-full"
        type="date"
      />
    </UFormField>
    <UFormField label="Status" name="status">
      <USelect v-model="form.status" :items="[...statuses]" class="w-full" />
    </UFormField>
    <div class="flex justify-end gap-2">
      <UButton
        color="neutral"
        variant="outline"
        type="button"
        @click="emit('cancel')"
      >
        Cancel
      </UButton>

      <UButton type="submit" :loading="isSubmitting" :disabled="isSubmitting">
        Save Application
      </UButton>
    </div>
  </UForm>
</template>
