<script lang="ts">
  import { tenantApi } from '#lib/api/v1'
  import { tenantState } from '#lib/stores/org.svelte'

  let projects = $state<any[]>([])
  let search = $state('')
  let statusFilter = $state('all')
  let pageNum = $state(1)
  let total = $state(0)
  let showModal = $state(false)

  let name = $state('')
  let description = $state('')
  let deadline = $state('')
  let submitting = $state(false)

  async function loadProjects() {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    const qs = `?search=${encodeURIComponent(search)}&status=${statusFilter}&page=${pageNum}&limit=10`
    const res = await tenantApi.listProjects(orgId, qs)
    projects = res.items
    total = res.pagination.total
  }

  $effect(() => {
    if (tenantState.activeOrg?.id) {
      loadProjects()
    }
  })

  async function createProject(e: Event) {
    e.preventDefault()
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    submitting = true
    try {
      await tenantApi.createProject(orgId, {
        name,
        description,
        deadline: deadline || null,
        workspaceId: tenantState.activeWorkspaceId,
      })
      name = ''
      description = ''
      deadline = ''
      showModal = false
      await loadProjects()
    } finally {
      submitting = false
    }
  }

  async function archiveProject(id: string) {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    await tenantApi.updateProject(orgId, id, { status: 'archived' })
    await loadProjects()
  }
</script>

<div class="space-y-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h1 class="text-2xl font-bold tracking-tight text-slate-900">Manajemen Proyek</h1>
      <p class="mt-1 text-sm text-slate-600">Kelola kampanye dan proyek produksi konten organisasi.</p>
    </div>
    <button
      type="button"
      onclick={() => (showModal = true)}
      class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
    >
      + Proyek Baru
    </button>
  </div>

  <div class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
    <input
      type="text"
      bind:value={search}
      oninput={() => { pageNum = 1; loadProjects() }}
      placeholder="Cari nama proyek..."
      class="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm sm:w-72 focus:border-blue-600 focus:outline-none"
    />
    <div class="flex gap-1 rounded-lg bg-slate-100 p-1">
      {#each ['all', 'active', 'completed', 'archived'] as st}
        <button
          type="button"
          onclick={() => { statusFilter = st; pageNum = 1; loadProjects() }}
          class="rounded-md px-3 py-1.5 text-xs font-medium capitalize {statusFilter === st
            ? 'bg-white text-slate-900 shadow-2xs'
            : 'text-slate-600'}"
        >
          {st}
        </button>
      {/each}
    </div>
  </div>

  <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
    <table class="w-full text-left text-sm">
      <thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        <tr>
          <th class="px-5 py-3.5">Nama Proyek</th>
          <th class="px-5 py-3.5">Status</th>
          <th class="px-5 py-3.5">Deadline</th>
          <th class="px-5 py-3.5 text-right">Aksi</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-100">
        {#if projects.length === 0}
          <tr>
            <td colspan="4" class="px-5 py-10 text-center text-slate-400">Belum ada proyek.</td>
          </tr>
        {:else}
          {#each projects as proj}
            <tr class="hover:bg-slate-50">
              <td class="px-5 py-3.5">
                <p class="font-semibold text-slate-900">{proj.name}</p>
                <p class="text-xs text-slate-500">{proj.description ?? '-'}</p>
              </td>
              <td class="px-5 py-3.5">
                <span class="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium capitalize text-blue-700">
                  {proj.status}
                </span>
              </td>
              <td class="px-5 py-3.5 text-xs text-slate-600">
                {proj.deadline ? new Date(proj.deadline).toLocaleDateString('id-ID') : '-'}
              </td>
              <td class="px-5 py-3.5 text-right">
                {#if proj.status !== 'archived'}
                  <button
                    onclick={() => archiveProject(proj.id)}
                    class="text-xs font-medium text-amber-600 hover:underline"
                  >
                    Arsipkan
                  </button>
                {/if}
              </td>
            </tr>
          {/each}
        {/if}
      </tbody>
    </table>
    <div class="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
      <span>Total: {total} proyek</span>
      <div class="flex gap-2">
        <button
          disabled={pageNum <= 1}
          onclick={() => { pageNum -= 1; loadProjects() }}
          class="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40"
        >
          Prev
        </button>
        <button
          disabled={pageNum * 10 >= total}
          onclick={() => { pageNum += 1; loadProjects() }}
          class="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  </div>
</div>

{#if showModal}
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
    <div class="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
      <h2 class="mb-4 text-lg font-semibold text-slate-900">Buat Proyek Baru</h2>
      <form onsubmit={createProject} class="space-y-4">
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700" for="p-name">Nama Proyek</label>
          <input id="p-name" type="text" bind:value={name} required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700" for="p-desc">Deskripsi</label>
          <textarea id="p-desc" rows="3" bind:value={description} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></textarea>
        </div>
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700" for="p-dl">Deadline</label>
          <input id="p-dl" type="date" bind:value={deadline} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick={() => (showModal = false)} class="rounded-lg border border-slate-200 px-4 py-2 text-sm">Batal</button>
          <button type="submit" disabled={submitting} class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Simpan</button>
        </div>
      </form>
    </div>
  </div>
{/if}
