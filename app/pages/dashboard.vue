<script setup lang="ts">
import type { TableColumn } from "@nuxt/ui";
import {
  statuses,
  type Application,
  type ApplicationRecord,
  type ApplicationStatus,
} from "#shared/schemas/application";
import type { SecurityOverviewResponse } from "#shared/types/auth";

definePageMeta({
  middleware: "auth",
});

const toast = useToast();
const { user } = useAuth();

const {
  data: applications,
  pending: loading,
  error,
  refresh,
} = useFetch<ApplicationRecord[]>("/api/applications", {
  default: () => [],
  lazy: true,
});

const { data: security } = useFetch<SecurityOverviewResponse>(
  "/api/auth/security",
  { lazy: true },
);

// ── Filters ──────────────────────────────────────────────────────────────

const searchQuery = ref("");
const activeStatus = ref<ApplicationStatus | "All">("All");

const counts = computed(() => {
  const map: Record<ApplicationStatus, number> = {
    Applied: 0,
    Interviewing: 0,
    Offered: 0,
    Rejected: 0,
  };

  for (const app of applications.value) {
    if (app.status in map) map[app.status]++;
  }

  return map;
});

const totalCount = computed(() => applications.value.length);

const responseRate = computed(() => {
  if (totalCount.value === 0) return 0;

  const progressed = counts.value.Interviewing + counts.value.Offered;

  return Math.round((progressed / totalCount.value) * 100);
});

const filteredApplications = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();

  return applications.value.filter((item) => {
    if (activeStatus.value !== "All" && item.status !== activeStatus.value) {
      return false;
    }

    if (!query) return true;

    return (
      item.company.toLowerCase().includes(query) ||
      item.position.toLowerCase().includes(query)
    );
  });
});

// ── Status presentation ──────────────────────────────────────────────────

const statusColor: Record<
  ApplicationStatus,
  "info" | "warning" | "success" | "error"
> = {
  Applied: "info",
  Interviewing: "warning",
  Offered: "success",
  Rejected: "error",
};

const statusBarClass: Record<ApplicationStatus, string> = {
  Applied: "bg-sky-500",
  Interviewing: "bg-amber-500",
  Offered: "bg-emerald-500",
  Rejected: "bg-rose-500",
};

const formatDate = (isoDate: string) => {
  const parsed = new Date(`${isoDate}T00:00:00`);

  if (Number.isNaN(parsed.getTime())) return isoDate;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
};

// ── CRUD state ───────────────────────────────────────────────────────────

const isOpen = ref(false);
const isSubmitting = ref(false);
const selectedId = ref<number | null>(null);
const selectedApplication = ref<Application | null>(null);

const isDeleteOpen = ref(false);
const applicationToDelete = ref<ApplicationRecord | null>(null);
const deletingId = ref<number | null>(null);

const isTableLoading = computed(
  () => loading.value || isSubmitting.value || deletingId.value !== null,
);

const columns: TableColumn<ApplicationRecord>[] = [
  { accessorKey: "company", header: "Company" },
  { accessorKey: "position", header: "Position" },
  { accessorKey: "appliedDate", header: "Applied" },
  { accessorKey: "status", header: "Status" },
  { id: "actions", header: "" },
];

const onAdd = () => {
  selectedId.value = null;
  selectedApplication.value = null;
  isOpen.value = true;
};

const onEdit = (data: ApplicationRecord) => {
  selectedId.value = data.id;
  selectedApplication.value = {
    company: data.company,
    position: data.position,
    appliedDate: data.appliedDate,
    status: data.status,
  };
  isOpen.value = true;
};

const onDelete = (data: ApplicationRecord) => {
  applicationToDelete.value = data;
  isDeleteOpen.value = true;
};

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
      title: isEdit ? "Application updated" : "Application added",
      description: `${data.company} — ${data.position}`,
      color: "success",
      icon: "i-lucide-circle-check",
    });

    await refresh();
    isOpen.value = false;
  } catch {
    toast.add({
      title: "Unable to save",
      description: "Failed to save application. Please try again.",
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    isSubmitting.value = false;
  }
};

const onConfirmDelete = async () => {
  if (!applicationToDelete.value || deletingId.value !== null) return;

  deletingId.value = applicationToDelete.value.id;

  try {
    await $fetch(`/api/applications/${deletingId.value}`, {
      method: "DELETE",
    });

    toast.add({
      title: "Application removed",
      description: `${applicationToDelete.value.company} was deleted.`,
      color: "success",
      icon: "i-lucide-trash-2",
    });

    isDeleteOpen.value = false;
    applicationToDelete.value = null;

    await refresh();
  } catch {
    toast.add({
      title: "Delete failed",
      description: "Unable to delete application.",
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    deletingId.value = null;
  }
};
</script>

<template>
  <div class="space-y-6">
    <!-- Page header -->
    <div
      class="rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      style="--i: 0"
    >
      <div>
        <p class="eyebrow">
          Workspace · {{ user?.name }}
        </p>
        <h1
          class="mt-1.5 text-2xl font-semibold tracking-tight text-highlighted sm:text-[28px]"
        >
          Job Applications
        </h1>
      </div>

      <div class="flex items-center gap-2">
        <UButton
          icon="i-lucide-refresh-cw"
          color="neutral"
          variant="outline"
          :loading="loading"
          :disabled="isTableLoading"
          @click="refresh()"
        >
          Refresh
        </UButton>
        <UButton
          icon="i-lucide-plus"
          :disabled="isTableLoading"
          @click="onAdd"
        >
          Add application
        </UButton>
      </div>
    </div>

    <!-- Summary metrics -->
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div class="rise panel p-4" style="--i: 1">
        <p class="eyebrow">Total tracked</p>
        <p class="tabular mt-2 text-2xl font-semibold text-highlighted">
          {{ totalCount }}
        </p>
        <p class="mt-1 text-xs text-muted">
          {{ counts.Applied }} waiting response
        </p>
      </div>

      <div class="rise panel p-4" style="--i: 2">
        <p class="eyebrow">Interviewing</p>
        <p class="tabular mt-2 text-2xl font-semibold text-highlighted">
          {{ counts.Interviewing }}
        </p>
        <p class="mt-1 text-xs text-muted">
          {{ responseRate }}% progression rate
        </p>
      </div>

      <div class="rise panel p-4" style="--i: 3">
        <p class="eyebrow">Offers</p>
        <p class="tabular mt-2 text-2xl font-semibold text-highlighted">
          {{ counts.Offered }}
        </p>
        <p class="mt-1 text-xs text-muted">
          {{ counts.Rejected }} closed / rejected
        </p>
      </div>

      <NuxtLink
        to="/security"
        class="rise panel group flex flex-col justify-between p-4 transition-colors hover:border-primary/50"
        style="--i: 4"
      >
        <div class="flex items-center justify-between">
          <p class="eyebrow">Security posture</p>
          <UIcon
            name="i-lucide-arrow-up-right"
            class="size-3.5 text-dimmed transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
          />
        </div>
        <div class="mt-2 flex items-center gap-2">
          <span
            class="size-2 rounded-full bg-success"
            aria-hidden="true"
          />
          <span class="text-sm font-semibold text-highlighted">
            TOTP 2FA Active
          </span>
        </div>
        <p class="mt-1 font-mono text-[11px] text-muted">
          <template v-if="security">
            {{ security.twoFactor.recoveryCodesRemaining }} backup codes ·
            {{ security.sessions.active }} session{{
              security.sessions.active === 1 ? "" : "s"
            }}
          </template>
          <template v-else>Manage 2FA & sessions</template>
        </p>
      </NuxtLink>
    </div>

    <!-- Pipeline distribution bar -->
    <div
      v-if="totalCount > 0"
      class="rise panel space-y-3 p-4"
      style="--i: 5"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="eyebrow">Pipeline breakdown</p>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <button
            v-for="status in statuses"
            :key="status"
            type="button"
            class="inline-flex items-center gap-1.5 text-muted transition-colors hover:text-highlighted"
            :class="activeStatus === status ? 'font-medium text-highlighted' : ''"
            @click="activeStatus = activeStatus === status ? 'All' : status"
          >
            <span
              class="size-2 rounded-full"
              :class="statusBarClass[status]"
              aria-hidden="true"
            />
            <span>{{ status }}</span>
            <span class="tabular font-mono text-dimmed">{{ counts[status] }}</span>
          </button>
        </div>
      </div>

      <div
        class="flex h-2 w-full overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label="Application status distribution"
      >
        <div
          v-for="(status, idx) in statuses"
          v-show="counts[status] > 0"
          :key="status"
          class="grow-x h-full transition-all duration-500"
          :class="statusBarClass[status]"
          :style="{
            width: `${(counts[status] / totalCount) * 100}%`,
            '--i': idx,
          }"
        />
      </div>
    </div>

    <!-- Error alert -->
    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="Failed to load applications"
      :description="error.message"
    />

    <!-- Filter bar + Table / Mobile cards -->
    <div class="rise panel overflow-hidden" style="--i: 6">
      <div
        class="flex flex-col gap-3 border-b border-default p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <UInput
          v-model="searchQuery"
          icon="i-lucide-search"
          placeholder="Search company or position..."
          class="w-full sm:max-w-xs"
        />

        <div class="flex flex-wrap items-center gap-1.5">
          <UButton
            v-for="option in (['All', ...statuses] as const)"
            :key="option"
            size="xs"
            :color="activeStatus === option ? 'primary' : 'neutral'"
            :variant="activeStatus === option ? 'soft' : 'ghost'"
            @click="activeStatus = option"
          >
            {{ option }}
          </UButton>
        </div>
      </div>

      <!-- Empty state -->
      <div
        v-if="!loading && filteredApplications.length === 0"
        class="flex flex-col items-center justify-center px-6 py-14 text-center"
      >
        <div
          class="mb-3 inline-flex size-10 items-center justify-center rounded-xl border border-default bg-muted/60 text-muted"
        >
          <UIcon name="i-lucide-briefcase" class="size-5" />
        </div>
        <p class="text-sm font-medium text-highlighted">
          {{
            totalCount === 0
              ? "No applications tracked yet"
              : "No applications match your filter"
          }}
        </p>
        <p class="mt-1 max-w-sm text-xs text-muted">
          {{
            totalCount === 0
              ? "Add your first job application to start tracking your pipeline."
              : "Try clearing the search query or switching the status filter."
          }}
        </p>
        <div class="mt-4">
          <UButton
            v-if="totalCount === 0"
            size="sm"
            icon="i-lucide-plus"
            @click="onAdd"
          >
            Add application
          </UButton>
          <UButton
            v-else
            size="sm"
            color="neutral"
            variant="outline"
            @click="
              searchQuery = '';
              activeStatus = 'All';
            "
          >
            Clear filters
          </UButton>
        </div>
      </div>

      <template v-else>
        <!-- Desktop table -->
        <div class="hidden md:block">
          <UTable
            :data="filteredApplications"
            :columns="columns"
            :loading="isTableLoading"
            class="w-full"
          >
            <template #company-cell="{ row }">
              <span class="font-medium text-highlighted">
                {{ row.original.company }}
              </span>
            </template>

            <template #position-cell="{ row }">
              <span class="text-toned">{{ row.original.position }}</span>
            </template>

            <template #appliedDate-cell="{ row }">
              <span class="tabular font-mono text-xs text-muted">
                {{ formatDate(row.original.appliedDate) }}
              </span>
            </template>

            <template #status-cell="{ row }">
              <UBadge
                :color="statusColor[row.original.status]"
                variant="subtle"
                size="sm"
              >
                {{ row.original.status }}
              </UBadge>
            </template>

            <template #actions-cell="{ row }">
              <div class="flex items-center justify-end gap-1">
                <UButton
                  icon="i-lucide-pencil"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  aria-label="Edit application"
                  :disabled="isTableLoading"
                  @click="onEdit(row.original)"
                />
                <UButton
                  icon="i-lucide-trash-2"
                  color="error"
                  variant="ghost"
                  size="xs"
                  aria-label="Delete application"
                  :loading="deletingId === row.original.id"
                  :disabled="isTableLoading"
                  @click="onDelete(row.original)"
                />
              </div>
            </template>
          </UTable>
        </div>

        <!-- Mobile card list -->
        <ul class="divide-y divide-(--ui-border) md:hidden">
          <li
            v-for="item in filteredApplications"
            :key="item.id"
            class="flex items-start justify-between gap-3 p-4"
          >
            <div class="min-w-0 space-y-1">
              <p class="truncate text-sm font-medium text-highlighted">
                {{ item.company }}
              </p>
              <p class="truncate text-xs text-muted">{{ item.position }}</p>
              <div class="flex items-center gap-2 pt-1">
                <UBadge
                  :color="statusColor[item.status]"
                  variant="subtle"
                  size="xs"
                >
                  {{ item.status }}
                </UBadge>
                <span class="tabular font-mono text-[11px] text-dimmed">
                  {{ formatDate(item.appliedDate) }}
                </span>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-1">
              <UButton
                icon="i-lucide-pencil"
                color="neutral"
                variant="ghost"
                size="xs"
                aria-label="Edit application"
                :disabled="isTableLoading"
                @click="onEdit(item)"
              />
              <UButton
                icon="i-lucide-trash-2"
                color="error"
                variant="ghost"
                size="xs"
                aria-label="Delete application"
                :loading="deletingId === item.id"
                :disabled="isTableLoading"
                @click="onDelete(item)"
              />
            </div>
          </li>
        </ul>
      </template>
    </div>

    <!-- Add / Edit modal -->
    <UModal
      v-model:open="isOpen"
      :dismissible="!isSubmitting"
      :title="selectedId !== null ? 'Edit application' : 'Add application'"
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

    <!-- Delete confirmation modal -->
    <UModal
      v-model:open="isDeleteOpen"
      title="Delete application"
      description="This action cannot be undone."
      :dismissible="deletingId === null"
      :close="deletingId === null"
    >
      <template #body>
        <p class="text-sm text-toned">
          Are you sure you want to remove
          <strong class="text-highlighted">{{
            applicationToDelete?.company
          }}</strong>
          ({{ applicationToDelete?.position }})?
        </p>
      </template>

      <template #footer>
        <div class="flex w-full justify-end gap-2">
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
            Delete
          </UButton>
        </div>
      </template>
    </UModal>
  </div>
</template>
