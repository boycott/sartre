<template>
  <div class="min-h-screen flex flex-col bg-gray-50 dark:bg-gray-900">
    <header class="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
      <UContainer class="flex items-center justify-between h-16">
        <div class="flex items-center gap-4">
          <NuxtLink to="/" class="text-xl font-bold text-gray-900 dark:text-white">
            Recipe for Life
          </NuxtLink>
        </div>
        <div class="flex items-center gap-4">
          <ClientOnly>
            <UButton
              :icon="isDark ? 'i-heroicons-moon-20-solid' : 'i-heroicons-sun-20-solid'"
              color="neutral"
              variant="ghost"
              aria-label="Theme"
              @click="isDark = !isDark"
            />
            <template #fallback>
              <div class="w-8 h-8" />
            </template>
          </ClientOnly>
        </div>
      </UContainer>
    </header>
    <main class="flex-grow">
      <slot />
    </main>
    <footer class="border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 mt-auto">
      <UContainer class="py-6 flex justify-between space-x-6">
        <span class="text-sm text-gray-500">&copy; {{ new Date().getFullYear() }} Recipe for life. All rights reserved.</span>
        <div class="flex gap-4">
          <NuxtLink to="/terms" class="text-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">
            Terms and Conditions
          </NuxtLink>
          <NuxtLink to="/privacy" class="text-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">
            Privacy Policy
          </NuxtLink>
        </div>
      </UContainer>
    </footer>
  </div>
</template>

<script setup lang="ts">
const colorMode = useColorMode()

const isDark = computed({
  get () {
    return colorMode.value === 'dark'
  },
  set () {
    colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
  }
})
</script>
