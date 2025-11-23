<template>
  <UContainer class="py-8">
    <div class="flex items-center justify-between mb-6">
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
      <UButton
        color="neutral"
        variant="ghost"
        icon="i-heroicons-arrow-right-on-rectangle"
        @click="handleLogout"
      >
        Logout
      </UButton>
    </div>

    <UCard>
      <template #header>
        <h2 class="text-lg font-medium leading-6 text-gray-900 dark:text-white">Sessions</h2>
      </template>

      <div v-if="pending" class="flex items-center justify-center py-8">
        <UIcon name="i-heroicons-arrow-path" class="w-8 h-8 animate-spin text-gray-400" />
      </div>
      
      <UAlert
        v-else-if="error"
        color="error"
        variant="subtle"
        icon="i-heroicons-exclamation-circle"
        :title="`Error loading sessions: ${error.message}`"
      />
      
      <div v-else-if="sessions && sessions.length === 0" class="text-center py-8 text-gray-500 dark:text-gray-400">
        No sessions found.
      </div>
      
      <UTable v-else :data="sessions || []" :columns="columns" />
    </UCard>
  </UContainer>
</template>

<script setup lang="ts">
import type { ColumnDef } from '@tanstack/vue-table';
import { h, resolveComponent } from 'vue';

const supabase = useSupabaseClient();
const user = useSupabaseUser();
const toast = useToast();

export type Session = {
  id: string;
  user_id: string;
  participant_id: string;
  start_time: string;
  end_time: string;
  cost: number;
  paid: boolean;
  attendance: string;
};

const handlePay = async (session: Session) => {
  try {
    const { data } = await useFetch<{ url: string, id: string }>('/api/create-payment-link', {
      method: 'POST',
      body: {
        amount: session.cost,
        currency: 'GBP',
        description: session.id
      }
    })

    if (data.value?.url) {
      window.location.href = data.value.url
    } else {
      throw new Error('No payment URL returned')
    }
  } catch (err: any) {
    toast.add({
      title: 'Error',
      description: err.message || 'Failed to create payment link',
      color: 'error'
    })
  }
}

const columns: ColumnDef<Session>[] = [
  {
    accessorKey: 'start_time',
    header: 'Start Time',
    cell: ({ row }) => {
      return new Date(row.getValue('start_time')).toLocaleString('en-GB')
    }
  },
  {
    accessorKey: 'end_time',
    header: 'End Time',
    cell: ({ row }) => {
      return new Date(row.getValue('end_time')).toLocaleString('en-GB')
    }
  },
  {
    accessorKey: 'cost',
    header: 'Cost',
    cell: ({ row }) => {
      return `£${(row.getValue('cost') as number).toFixed(2)}`;
    }
  },
  {
    accessorKey: 'paid',
    header: 'Paid',
    cell: ({ row }) => {
      const paid = row.getValue('paid');
      if (paid) {
        return h('span', { class: 'text-green-600 font-medium' }, 'Yes');
      }
      
      return h(resolveComponent('UButton'), {
        size: 'xs',
        color: 'primary',
        variant: 'solid',
        label: 'Pay',
        onClick: () => handlePay(row.original)
      });
    }
  },
  {
    accessorKey: 'attendance',
    header: 'Attendance'
  }
]

const { data: sessions, pending, error } = await useAsyncData<Session[]>('sessions', async () => {
  if (!user.value?.sub) return []

  const { data } = await supabase
    .from('Session')
    .select()
    .eq('user_id', user.value.sub)
    .order('start_time');
    
  return data as Session[]
});

const handleLogout = async () => {
  await supabase.auth.signOut()
  navigateTo('/')
}
</script>
