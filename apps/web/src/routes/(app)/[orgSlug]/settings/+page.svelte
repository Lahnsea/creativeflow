<script lang="ts">
  import { ROLES } from '@creativeflow/shared'
  import { orgApi } from '#lib/api/v1'
  import { tenantState } from '#lib/stores/org.svelte'

  let members = $state<any[]>([])
  let joinRequests = $state<any[]>([])
  let roleOverrides = $state<Record<string, string>>({})
  let inviteEmail = $state('')
  let inviteRole = $state('creator')
  let wsName = $state('')
  let wsSlug = $state('')
  let feedback = $state('')

  const canManageTeam = $derived(
    tenantState.activeOrg?.role === 'owner' || tenantState.activeOrg?.role === 'admin'
  )

  async function loadAll() {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    members = await orgApi.listMembers(orgId)
    if (canManageTeam) {
      joinRequests = await orgApi.listOrgJoinRequests(orgId)
      for (const jr of joinRequests) {
        if (!roleOverrides[jr.id]) roleOverrides[jr.id] = jr.requestedRole
      }
    } else {
      joinRequests = []
    }
  }

  $effect(() => {
    if (tenantState.activeOrg?.id) loadAll()
  })

  async function decideJoin(requestId: string, decision: 'approved' | 'rejected') {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    feedback = ''
    await orgApi.decideJoinRequest(orgId, requestId, decision, roleOverrides[requestId])
    feedback =
      decision === 'approved'
        ? 'Karyawan berhasil disetujui dan ditambahkan ke perusahaan.'
        : 'Pengajuan bergabung ditolak.'
    await loadAll()
  }

  async function sendInvite(e: Event) {
    e.preventDefault()
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    feedback = ''
    try {
      const inv = await orgApi.inviteMember(orgId, inviteEmail, inviteRole)
      feedback = `Undangan dikirim ke ${inviteEmail} (ID: ${inv.id})`
      inviteEmail = ''
    } catch (err: any) {
      feedback = err.message
    }
  }

  async function changeRole(memberId: string, role: string) {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    await orgApi.updateMemberRole(orgId, memberId, role)
    await loadAll()
  }

  async function addWorkspace(e: Event) {
    e.preventDefault()
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    await orgApi.createWorkspace(orgId, { name: wsName, slug: wsSlug })
    wsName = ''
    wsSlug = ''
    await tenantState.syncForSlug(tenantState.activeOrg!.slug)
  }

  function roleBadge(role: string) {
    if (role === 'owner') return 'border-blue-300 bg-blue-600 text-white'
    if (role === 'admin') return 'border-indigo-200 bg-indigo-50 text-indigo-700'
    if (role === 'manager') return 'border-amber-200 bg-amber-50 text-amber-700'
    return 'border-slate-200 bg-slate-100 text-slate-700'
  }
</script>

<div class="space-y-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h1 class="text-2xl font-bold tracking-tight text-slate-900">Pengaturan Perusahaan & Tim</h1>
      <p class="mt-1 text-sm text-slate-600">
        Peran Anda saat ini:
        <span class="ml-1 inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase {roleBadge(tenantState.activeOrg?.role ?? '')}">
          {tenantState.activeOrg?.role}
        </span>
      </p>
    </div>
  </div>

  {#if feedback}
    <div class="rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs font-medium text-blue-800">
      {feedback}
    </div>
  {/if}

  {#if canManageTeam}
    <!-- Pendaftaran Karyawan Masuk (Join Requests) -->
    <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <div>
          <h2 class="text-sm font-semibold text-slate-900">Pendaftaran User Masuk</h2>
          <p class="text-xs text-slate-500">User yang mengajukan diri untuk bergabung ke perusahaan ini.</p>
        </div>
        <span class="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 border border-amber-200">
          {joinRequests.length} Menunggu
        </span>
      </div>

      {#if joinRequests.length === 0}
        <p class="px-6 py-8 text-center text-sm text-slate-400">
          Belum ada pendaftaran karyawan yang menunggu persetujuan.
        </p>
      {:else}
        <div class="divide-y divide-slate-100">
          {#each joinRequests as jr}
            <div class="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
              <div>
                <p class="text-sm font-semibold text-slate-900">{jr.name}</p>
                <p class="text-xs text-slate-500">{jr.email}</p>
                {#if jr.note}
                  <p class="mt-1 text-xs italic text-slate-600">"{jr.note}"</p>
                {/if}
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <select
                  bind:value={roleOverrides[jr.id]}
                  class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs capitalize"
                >
                  {#each ROLES.filter((r) => r !== 'owner') as r}
                    <option value={r}>{r}</option>
                  {/each}
                </select>
                <button
                  type="button"
                  onclick={() => decideJoin(jr.id, 'rejected')}
                  class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Tolak
                </button>
                <button
                  type="button"
                  onclick={() => decideJoin(jr.id, 'approved')}
                  class="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Setujui
                </button>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <!-- Undang Anggota -->
      <form onsubmit={sendInvite} class="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 class="text-sm font-semibold text-slate-900">Undang Anggota via Email</h2>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="email"
            bind:value={inviteEmail}
            required
            placeholder="email@tim.com"
            class="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select bind:value={inviteRole} class="rounded-lg border border-slate-300 px-3 py-2 text-sm capitalize">
            {#each ROLES.filter((r) => r !== 'owner') as r}
              <option value={r}>{r}</option>
            {/each}
          </select>
        </div>
        <button type="submit" class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
          Kirim Undangan
        </button>
      </form>

      <!-- Tambah Workspace -->
      <form onsubmit={addWorkspace} class="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 class="text-sm font-semibold text-slate-900">Tambah Workspace</h2>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input type="text" bind:value={wsName} required placeholder="Nama Workspace" class="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <input type="text" bind:value={wsSlug} required pattern="[a-z0-9-]+" placeholder="slug-workspace" class="rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
        </div>
        <button type="submit" class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          + Buat Workspace
        </button>
      </form>
    </div>
  {:else}
    <div class="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-xs">
      Anda tergabung sebagai <span class="font-semibold uppercase text-slate-900">{tenantState.activeOrg?.role}</span>. Pengelolaan pendaftaran karyawan, undangan, dan workspace hanya dapat dilakukan oleh <span class="font-semibold text-blue-700">Owner</span> atau <span class="font-semibold">Admin</span>.
    </div>
  {/if}

  <!-- Daftar Anggota -->
  <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
    <div class="border-b border-slate-200 px-6 py-4">
      <h2 class="text-sm font-semibold text-slate-900">Daftar User Perusahaan</h2>
    </div>
    <table class="w-full text-left text-sm">
      <thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        <tr>
          <th class="px-5 py-3.5">Nama</th>
          <th class="px-5 py-3.5">Email</th>
          <th class="px-5 py-3.5">Role</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-100">
        {#each members as m}
          <tr class="hover:bg-slate-50">
            <td class="px-5 py-3.5 font-medium text-slate-900">{m.name}</td>
            <td class="px-5 py-3.5 text-slate-600">{m.email}</td>
            <td class="px-5 py-3.5">
              {#if canManageTeam && m.role !== 'owner'}
                <select
                  value={m.role}
                  onchange={(e) => changeRole(m.id, e.currentTarget.value)}
                  class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs capitalize"
                >
                  {#each ROLES as r}
                    <option value={r}>{r}</option>
                  {/each}
                </select>
              {:else}
                <span class="inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase {roleBadge(m.role)}">
                  {m.role}
                </span>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>
