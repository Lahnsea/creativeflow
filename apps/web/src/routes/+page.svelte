<script lang="ts">
  import { onMount } from 'svelte'
  import { goto } from '$app/navigation'
  import { authApi, orgApi } from '#lib/api/v1'

  onMount(async () => {
    try {
      await authApi.getMe()
      const orgs = await orgApi.list()
      if (orgs.length > 0) {
        goto(`/${orgs[0].slug}/dashboard`)
      } else {
        goto('/onboarding')
      }
    } catch {
      goto('/login')
    }
  })
</script>

<div class="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
  Memuat CreativeFlow...
</div>
