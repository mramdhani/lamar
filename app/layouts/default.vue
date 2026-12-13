<template>
  <div>
    <UHeader title="Lamar">
      <template #right>
        <UserMenu />
      </template>
    </UHeader>

    <UContainer>
      <slot />
    </UContainer>
  </div>
</template>
