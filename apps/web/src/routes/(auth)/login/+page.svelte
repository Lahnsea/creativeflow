<script lang="ts">
  import { goto } from '$app/navigation'
  import { authApi, orgApi } from '#lib/api/v1'
  import { themeState } from '#lib/stores/theme.svelte'

  let email = $state('')
  let password = $state('')
  let loading = $state(false)
  let errorMsg = $state('')

  async function handleLogin(e: Event) {
    e.preventDefault()
    loading = true
    errorMsg = ''
    try {
      await authApi.signIn(email, password)
      const orgs = await orgApi.list()
      if (orgs.length > 0) {
        goto(`/${orgs[0].slug}/dashboard`)
      } else {
        goto('/onboarding')
      }
    } catch (err: any) {
      errorMsg = err.message ?? 'Login gagal'
    } finally {
      loading = false
    }
  }
</script>

<div class="relative flex min-h-screen items-center justify-center bg-slate-50 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:20px_20px] px-4 text-slate-900">
  <button
    type="button"
    onclick={() => themeState.toggle()}
    class="fixed top-4 right-4 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50"
  >
    {themeState.current === 'dark' ? '☀️ Terang' : '🌙 Gelap'}
  </button>
  <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
    <div class="mb-6 flex items-center gap-3">
      <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
        <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      </div>
      <div>
        <h1 class="text-xl font-bold tracking-tight text-slate-900">CreativeFlow</h1>
        <p class="text-xs text-slate-500">Multi-Tenant Creative Production SaaS</p>
      </div>
    </div>

    {#if errorMsg}
      <div class="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
        {errorMsg}
      </div>
    {/if}

    <form onsubmit={handleLogin} class="space-y-4">
      <div>
        <label class="mb-1.5 block text-xs font-semibold text-slate-700" for="email">Email</label>
        <input
          id="email"
          type="email"
          bind:value={email}
          required
          placeholder="nama@agensi.com"
          class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
        />
      </div>

      <div>
        <label class="mb-1.5 block text-xs font-semibold text-slate-700" for="password">Password</label>
        <input
          id="password"
          type="password"
          bind:value={password}
          required
          class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        class="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? 'Memproses...' : 'Masuk ke Workspace'}
      </button>
    </form>

    <p class="mt-6 text-center text-xs text-slate-500">
      Belum punya akun?
      <a href="/register" class="font-semibold text-blue-600 hover:text-blue-700">Daftar gratis</a>
    </p>
  </div>
</div>
