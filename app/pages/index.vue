<template>
  <UContainer class="flex flex-col items-center justify-center min-h-[calc(100vh-4rem)]">
    <UCard class="w-full max-w-md">
      <template #header>
        <h2 class="text-2xl font-bold text-center text-gray-900 dark:text-white">
          Login
        </h2>
      </template>
      
      <UForm :schema="schema" :state="state" class="space-y-4" @submit="handleLogin">
        <UFormField label="Email" name="email" required>
          <UInput
            v-model="state.email"
            type="email"
            placeholder="you@example.com"
            icon="i-heroicons-envelope"
          />
        </UFormField>

        <UFormField label="Password" name="password" required class="mb-8">
          <UInput
            v-model="state.password"
            type="password"
            placeholder="********"
            icon="i-heroicons-lock-closed"
          />
        </UFormField>

        <UButton
          type="submit"
          block
          :loading="loading"
        >
          Sign In
        </UButton>

        <UAlert
          v-if="errorMsg"
          color="error"
          variant="subtle"
          icon="i-heroicons-exclamation-triangle"
          :title="errorMsg"
        />
      </UForm>
    </UCard>
  </UContainer>
</template>

<script setup lang="ts">
import { z } from 'zod'
import type { FormSubmitEvent } from '#ui/types'

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const loading = ref(false)
const errorMsg = ref('')

const schema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Password must be at least 8 characters')
})

type Schema = z.output<typeof schema>

const state = reactive({
  email: '',
  password: ''
})

watchEffect(() => {
  if (user.value) {
    navigateTo('/dashboard')
  }
})

const handleLogin = async (event: FormSubmitEvent<Schema>) => {
  try {
    loading.value = true
    errorMsg.value = ''
    const { error } = await supabase.auth.signInWithPassword({
      email: event.data.email,
      password: event.data.password,
    })
    if (error) throw error
  } catch (error: any) {
    errorMsg.value = error.message
  } finally {
    loading.value = false
  }
}
</script>
