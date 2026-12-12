<script lang="ts">
  import { goto } from '$app/navigation'
  import { authApi } from '#lib/api/v1'

  let name = $state('')
  let email = $state('')
  let password = $state('')
  let loading = $state(false)
  let errorMsg = $state('')

  async function handleRegister(e: Event) {
    e.preventDefault()
    loading = true
    errorMsg = ''
    try {
      await authApi.signUp(name, email, password)
      goto('/onboarding')
    } catch (err: any) {
      errorMsg = err.message ?? 'Pendaftaran gagal'
    } finally {
      loading = false
    }
  }
</script>

<div class="flex min-h-screen items-center justify-center bg-slate-50 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:20px_20px] px-4 text-slate-900">
  <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
    <div class="mb-6">
      <h1 class="text-xl font-bold tracking-tight text-slate-900">Buat Akun CreativeFlow</h1>
      <p class="mt-1 text-xs text-slate-500">Mulai kelola produksi konten digital tim atau agensi Anda.</p>
    </div>

    {#if errorMsg}
      <div class="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
        {errorMsg}
      </div>
    {/if}

    <form onsubmit={handleRegister} class="space-y-4">
      <div>
        <label class="mb-1.5 block text-xs font-semibold text-slate-700" for="reg-name">Nama Lengkap</label>
        <input
          id="reg-name"
          type="text"
          bind:value={name}
          required
          placeholder="Fadlan"
          class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
        />
      </div>

      <div>
        <label class="mb-1.5 block text-xs font-semibold text-slate-700" for="reg-email">Email</label>
        <input
          id="reg-email"
          type="email"
          bind:value={email}
          required
          placeholder="fadlan@agensi.com"
          class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
        />
      </div>

      <div>
        <label class="mb-1.5 block text-xs font-semibold text-slate-700" for="reg-password">Password</label>
        <input
          id="reg-password"
          type="password"
          bind:value={password}
          minlength="8"
          required
          placeholder="Minimal 8 karakter"
          class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        class="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? 'Mendaftarkan...' : 'Daftar Sekarang'}
      </button>
    </form>

    <p class="mt-6 text-center text-xs text-slate-500">
      Sudah punya akun?
      <a href="/login" class="font-semibold text-blue-600 hover:text-blue-700">Masuk</a>
    </p>
  </div>
</div>
