<script lang="ts">
  import { onMount } from 'svelte'
  import { goto } from '$app/navigation'
  import { orgApi } from '#lib/api/v1'
  import { themeState } from '#lib/stores/theme.svelte'

  let mode = $state<'join' | 'create'>('join')

  // Create company state (Owner)
  let name = $state('')
  let slug = $state('')
  let creating = $state(false)

  // Join company state (Member/Karyawan)
  let search = $state('')
  let companies = $state<{ id: string; name: string; slug: string }[]>([])
  let selectedOrgId = $state('')
  let requestedRole = $state('creator')
  let note = $state('')
  let requesting = $state(false)

  // Invites & my requests
  let pendingInvites = $state<any[]>([])
  let myJoinRequests = $state<any[]>([])
  let acceptingId = $state<string | null>(null)
  let errorMsg = $state('')
  let successMsg = $state('')

  async function loadInitial() {
    try {
      const [dirs, invites, mine] = await Promise.all([
        orgApi.directory(''),
        orgApi.listMyInvitations(),
        orgApi.listMyJoinRequests(),
      ])
      companies = dirs
      pendingInvites = invites
      myJoinRequests = mine
      if (!selectedOrgId && dirs[0]) selectedOrgId = dirs[0].id
    } catch {
      // ignore if unauthenticated
    }
  }

  onMount(loadInitial)

  async function searchCompanies() {
    companies = await orgApi.directory(search)
    if (companies[0]) selectedOrgId = companies[0].id
  }

  function handleNameInput(val: string) {
    name = val
    slug = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  }

  async function createOrganization(e: Event) {
    e.preventDefault()
    creating = true
    errorMsg = ''
    try {
      const org = await orgApi.create(name, slug)
      goto(`/${org.slug}/dashboard`)
    } catch (err: any) {
      errorMsg = err.message ?? 'Gagal membuat perusahaan'
    } finally {
      creating = false
    }
  }

  async function submitJoinRequest(e: Event) {
    e.preventDefault()
    if (!selectedOrgId) return
    requesting = true
    errorMsg = ''
    successMsg = ''
    try {
      await orgApi.requestJoin(selectedOrgId, requestedRole, note || undefined)
      note = ''
      successMsg = 'Pengajuan bergabung berhasil dikirim! Menunggu persetujuan Owner perusahaan.'
      myJoinRequests = await orgApi.listMyJoinRequests()
    } catch (err: any) {
      errorMsg = err.message ?? 'Gagal mengirim pengajuan'
    } finally {
      requesting = false
    }
  }

  async function acceptInvite(inv: any) {
    acceptingId = inv.id
    errorMsg = ''
    try {
      await orgApi.acceptInvitation(inv.id)
      goto(`/${inv.orgSlug}/dashboard`)
    } catch (err: any) {
      errorMsg = err.message ?? 'Gagal menerima undangan'
    } finally {
      acceptingId = null
    }
  }
</script>

<div class="relative flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 text-slate-900">
  <button
    type="button"
    onclick={() => themeState.toggle()}
    class="fixed top-4 right-4 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50"
  >
    {themeState.current === 'dark' ? '☀️ Terang' : '🌙 Gelap'}
  </button>
  <div class="w-full max-w-xl space-y-5">
    <div class="text-center">
      <h1 class="text-2xl font-bold tracking-tight text-slate-900">Pilih Cara Masuk ke Perusahaan</h1>
      <p class="mt-1 text-sm text-slate-500">
        Gabung sebagai <span class="font-semibold text-slate-700">User</span> atau buat perusahaan baru sebagai <span class="font-semibold text-blue-700">Owner</span>.
      </p>
    </div>

    <!-- Undangan Masuk -->
    {#if pendingInvites.length > 0}
      <div class="rounded-2xl border border-blue-200 bg-white p-5 shadow-xs">
        <h2 class="text-sm font-bold text-slate-900">Undangan Langsung Masuk</h2>
        <div class="mt-3 space-y-2.5">
          {#each pendingInvites as inv}
            <div class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div>
                <p class="text-sm font-semibold text-slate-900">{inv.orgName}</p>
                <p class="text-xs text-slate-500">Role: <span class="font-semibold uppercase text-blue-700">{inv.role}</span></p>
              </div>
              <button
                type="button"
                disabled={acceptingId === inv.id}
                onclick={() => acceptInvite(inv)}
                class="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {acceptingId === inv.id ? 'Memproses...' : 'Terima & Gabung'}
              </button>
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Mode Switcher -->
    <div class="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100 p-1.5">
      <button
        type="button"
        onclick={() => { mode = 'join'; errorMsg = ''; successMsg = '' }}
        class="rounded-lg py-2.5 text-sm font-semibold transition {mode === 'join'
          ? 'bg-white text-slate-900 shadow-xs'
          : 'text-slate-600 hover:text-slate-900'}"
      >
        Masuk ke Perusahaan (User)
      </button>
      <button
        type="button"
        onclick={() => { mode = 'create'; errorMsg = ''; successMsg = '' }}
        class="rounded-lg py-2.5 text-sm font-semibold transition {mode === 'create'
          ? 'bg-white text-blue-700 shadow-xs'
          : 'text-slate-600 hover:text-slate-900'}"
      >
        Buat Perusahaan Baru (Owner)
      </button>
    </div>

    {#if errorMsg}
      <div class="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{errorMsg}</div>
    {/if}
    {#if successMsg}
      <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{successMsg}</div>
    {/if}

    {#if mode === 'join'}
      <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div>
          <h2 class="text-base font-bold text-slate-900">Ajukan Gabung ke Perusahaan</h2>
          <p class="mt-1 text-xs text-slate-500">
            Alur: <span class="font-semibold text-slate-700">1. Pilih perusahaan</span> → <span class="font-semibold text-slate-700">2. Kirim pengajuan</span> → <span class="font-semibold text-slate-700">3. Owner menyetujui di menu Settings</span>.
          </p>
        </div>

        <div class="flex gap-2">
          <input
            type="text"
            bind:value={search}
            placeholder="Cari nama perusahaan..."
            class="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
          <button
            type="button"
            onclick={searchCompanies}
            class="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Cari
          </button>
        </div>

        <form onsubmit={submitJoinRequest} class="space-y-4">
          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-700" for="join-org">Pilih Perusahaan</label>
            <select
              id="join-org"
              bind:value={selectedOrgId}
              required
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              {#if companies.length === 0}
                <option value="">Belum ada perusahaan terdaftar</option>
              {:else}
                {#each companies as comp}
                  <option value={comp.id}>{comp.name} ({comp.slug})</option>
                {/each}
              {/if}
            </select>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-700" for="join-role">Posisi / Role yang Diajukan</label>
            <select
              id="join-role"
              bind:value={requestedRole}
              class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
            >
              <option value="creator">Creator (Konsep & Script)</option>
              <option value="editor">Editor (Video Editing & Upload)</option>
              <option value="manager">Manager (Workflow & Review)</option>
            </select>
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-700" for="join-note">Catatan untuk Owner (Opsional)</label>
            <input
              id="join-note"
              type="text"
              bind:value={note}
              placeholder="cth: Saya Editor video tim TikTok"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={requesting || !selectedOrgId}
            class="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
          >
            {requesting ? 'Mengirim Pengajuan...' : 'Ajukan Gabung ke Perusahaan Ini'}
          </button>
        </form>

        {#if myJoinRequests.length > 0}
          <div class="border-t border-slate-100 pt-4">
            <p class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Status Pengajuan Saya</p>
            <div class="space-y-2">
              {#each myJoinRequests as req}
                <div class="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                  <div>
                    <span class="font-semibold text-slate-900">{req.orgName}</span>
                    <span class="ml-1.5 text-slate-500">({req.requestedRole})</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="rounded-full px-2 py-0.5 font-semibold capitalize {req.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : req.status === 'rejected'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'}">
                      {req.status === 'pending' ? 'Menunggu Owner' : req.status}
                    </span>
                    {#if req.status === 'approved'}
                      <a href="/{req.orgSlug}/dashboard" class="font-semibold text-blue-600 hover:underline">
                        Masuk →
                      </a>
                    {/if}
                  </div>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    {:else}
      <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 class="text-base font-bold text-slate-900">Buat Perusahaan Baru (Anda menjadi Owner)</h2>
        <p class="mt-0.5 text-xs text-slate-500">
          Sebagai Owner, Anda memiliki akses penuh dan dapat menyetujui karyawan yang mendaftar.
        </p>

        <form onsubmit={createOrganization} class="mt-4 space-y-4">
          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-700" for="org-name">Nama Perusahaan / Agensi</label>
            <input
              id="org-name"
              type="text"
              value={name}
              oninput={(e) => handleNameInput(e.currentTarget.value)}
              required
              placeholder="cth: Studio Kreasi Nusantara"
              class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-semibold text-slate-700" for="org-slug">Slug URL Perusahaan</label>
            <input
              id="org-slug"
              type="text"
              bind:value={slug}
              pattern="[a-z0-9-]+"
              required
              placeholder="studio-kreasi"
              class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={creating}
            class="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
          >
            {creating ? 'Membuat Perusahaan...' : 'Buat Perusahaan & Masuk sebagai Owner'}
          </button>
        </form>
      </div>
    {/if}
  </div>
</div>
