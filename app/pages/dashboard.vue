<script setup lang="ts">
import type { TableColumn } from "@nuxt/ui";
import type {
  Application,
  ApplicationRecord,
} from "#shared/schemas/application";

definePageMeta({
  middleware: "auth",
});

const toast = useToast();

const {
  data: applications,
  pending: loading,
  error,
  refresh,
} = useFetch<ApplicationRecord[]>("/api/applications", {
  default: () => [],
  lazy: true,
});

const isOpen = ref<boolean>(false);

const isSubmitting = ref(false);

const onSubmit = async (data: Application) => {
  if (isSubmitting.value) return;

  isSubmitting.value = true;
  const isEdit = selectedId.value !== null;

  try {
    if (selectedId.value !== null) {
      await $fetch(`/api/applications/${selectedId.value}`, {
        method: "PUT",
        body: data,
      });
    } else {
      await $fetch("/api/applications", {
        method: "POST",
        body: data,
      });
    }

    toast.add({
      title: "Success",
      description: isEdit
        ? "Application successfully updated"
        : "Application successfully created",
      color: "success",
      icon: "i-lucide-check-circle",
    });

    await refresh();

    isOpen.value = false;
  } catch (error) {
    console.error("Failed to save application", error);
    toast.add({
      title: "Error",
      description: "Failed to save application",
      color: "error",
      icon: "i-lucide-alert-circle",
    });
  } finally {
    isSubmitting.value = false;
  }
};

const columns: TableColumn<ApplicationRecord>[] = [
  {
    accessorKey: "company",
    header: "Company",
  },
  {
    accessorKey: "position",
    header: "Position",
  },
  {
    accessorKey: "appliedDate",
    header: "Applied Date",
  },
  {
    accessorKey: "status",
    header: "Status",
  },
  {
    id: "actions",
    header: "Actions",
  },
];

const selectedId = ref<number | null>(null);
const selectedApplication = ref<Application | null>(null);
const deletingId = ref<number | null>(null);

const onAdd = () => {
  selectedId.value = null;
  selectedApplication.value = null;
  isOpen.value = true;
};

const onEdit = (data: ApplicationRecord) => {
  selectedId.value = data.id;
  selectedApplication.value = { ...data };
  isOpen.value = true;
};

const isDeleteOpen = ref(false);

const applicationToDelete = ref<ApplicationRecord | null>(null);

const onDelete = (data: ApplicationRecord) => {
  applicationToDelete.value = data;
  isDeleteOpen.value = true;
};

const onConfirmDelete = async () => {
  if (!applicationToDelete.value || deletingId.value !== null) {
    return;
  }

  deletingId.value = applicationToDelete.value.id;

  try {
    await $fetch(`/api/applications/${deletingId.value}`, {
      method: "DELETE",
    });

    toast.add({
      title: "Success",
      description: "Application successfully deleted",
      color: "success",
    });

    isDeleteOpen.value = false;
    applicationToDelete.value = null;

    await refresh();
  } catch (error) {
    console.error("Failed to delete application", error);

    toast.add({
      title: "Error",
      description: "Failed to delete application",
      color: "error",
    });
  } finally {
    deletingId.value = null;
  }
};
const isTableLoading = computed(() => {
  return loading.value || isSubmitting.value || deletingId.value !== null;
});
</script>

<template>
  <div>
    <div class="flex items-center justify-between mb-4">
      <h1 class="text-xl font-semibold">Job Applications</h1>

      <div class="flex gap-2">
        <UButton
          icon="i-lucide-refresh-cw"
          variant="outline"
          :loading="loading"
          :disabled="isTableLoading"
          @click="refresh()"
        >
          Refresh
        </UButton>
        <UButton icon="i-lucide-plus" :disabled="isTableLoading" @click="onAdd">
          Add Application
        </UButton>
      </div>
    </div>
    <UAlert
      v-if="error"
      color="error"
      icon="i-lucide-alert-circle"
      title="Failed to load applications"
      :description="error.message"
    />
    <UTable
      :data="applications"
      :columns="columns"
      :loading="isTableLoading"
      class="flex-1"
    >
      <template #actions-cell="{ row }">
        <div class="flex items-center gap-2">
          <UButton
            icon="i-lucide-pencil"
            color="primary"
            variant="ghost"
            :disabled="isTableLoading"
            @click="onEdit(row.original)"
          />

          <UButton
            icon="i-lucide-trash-2"
            color="error"
            variant="ghost"
            :loading="deletingId === row.original.id"
            :disabled="isTableLoading"
            @click="onDelete(row.original)"
          />
        </div>
      </template>
    </UTable>
    <UModal
      v-model:open="isOpen"
      :dismissible="!isSubmitting"
      :title="selectedId !== null ? 'Edit Application' : 'Add Application'"
      description="Enter your job application details."
    >
      <template #body>
        <ApplicationForm
          :initial-data="selectedApplication"
          :is-submitting="isSubmitting"
          @submit="onSubmit"
          @cancel="isOpen = false"
        />
      </template>
    </UModal>
    <UModal
      v-model:open="isDeleteOpen"
      title="Delete Application"
      description="This action cannot be undone."
      :dismissible="deletingId === null"
      :close="deletingId === null"
    >
      <template #body>
        <p>
          Are you sure you want to delete your application at
          <strong>{{ applicationToDelete?.company }}</strong
          >?
        </p>
      </template>

      <template #footer>
        <div class="flex justify-end gap-2 w-full">
          <UButton
            color="neutral"
            variant="outline"
            :disabled="deletingId !== null"
            @click="isDeleteOpen = false"
          >
            Cancel
          </UButton>

          <UButton
            color="error"
            icon="i-lucide-trash-2"
            :loading="deletingId !== null"
            :disabled="deletingId !== null"
            @click="onConfirmDelete"
          >
            Delete Application
          </UButton>
        </div>
      </template>
    </UModal>
  </div>
</template>
