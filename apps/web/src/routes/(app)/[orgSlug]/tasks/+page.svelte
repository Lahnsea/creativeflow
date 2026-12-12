<script lang="ts">
  import { orgApi, tenantApi } from '#lib/api/v1'
  import { tenantState } from '#lib/stores/org.svelte'

  let tasks = $state<any[]>([])
  let contents = $state<any[]>([])
  let members = $state<any[]>([])
  let showModal = $state(false)

  let contentItemId = $state('')
  let title = $state('')
  let description = $state('')
  let priority = $state('medium')
  let deadline = $state('')
  let selectedAssignees = $state<string[]>([])

  async function loadAll() {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    const [tRes, cRes, mRes] = await Promise.all([
      tenantApi.listTasks(orgId),
      tenantApi.listContent(orgId),
      orgApi.listMembers(orgId),
    ])
    tasks = tRes
    contents = cRes
    members = mRes
    if (!contentItemId && contents[0]) contentItemId = contents[0].id
  }

  $effect(() => {
    if (tenantState.activeOrg?.id) loadAll()
  })

  async function createTask(e: Event) {
    e.preventDefault()
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    await tenantApi.createTask(orgId, {
      contentItemId,
      title,
      description: description || null,
      priority,
      deadline: deadline || null,
      assigneeIds: selectedAssignees,
    })
    title = ''
    description = ''
    selectedAssignees = []
    showModal = false
    await loadAll()
  }

  async function updateStatus(id: string, status: string) {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    await tenantApi.updateTask(orgId, id, { status })
    await loadAll()
  }

  function toggleAssignee(userId: string) {
    if (selectedAssignees.includes(userId)) {
      selectedAssignees = selectedAssignees.filter((id) => id !== userId)
    } else {
      selectedAssignees = [...selectedAssignees, userId]
    }
  }
</script>

<div class="space-y-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h1 class="text-2xl font-bold tracking-tight text-slate-900">Manajemen Tugas</h1>
      <p class="mt-1 text-sm text-slate-600">Delegasikan tugas produksi kepada Creator dan Editor dengan prioritas & deadline.</p>
    </div>
    <button
      type="button"
      onclick={() => (showModal = true)}
      class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
    >
      + Tugas Baru
    </button>
  </div>

  <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
    <table class="w-full text-left text-sm">
      <thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        <tr>
          <th class="px-5 py-3.5">Tugas</th>
          <th class="px-5 py-3.5">Konten</th>
          <th class="px-5 py-3.5">Assignees</th>
          <th class="px-5 py-3.5">Prioritas</th>
          <th class="px-5 py-3.5">Status</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-100">
        {#if tasks.length === 0}
          <tr><td colspan="5" class="px-5 py-10 text-center text-slate-400">Belum ada tugas.</td></tr>
        {:else}
          {#each tasks as task}
            <tr class="hover:bg-slate-50">
              <td class="px-5 py-3.5">
                <p class="font-semibold text-slate-900">{task.title}</p>
                <p class="text-xs text-slate-500">{task.description ?? '-'}</p>
              </td>
              <td class="px-5 py-3.5 text-slate-600">{task.contentTitle ?? '-'}</td>
              <td class="px-5 py-3.5">
                <div class="flex flex-wrap gap-1">
                  {#each task.assignees ?? [] as a}
                    <span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{a.name}</span>
                  {/each}
                </div>
              </td>
              <td class="px-5 py-3.5 capitalize text-xs font-semibold text-slate-700">{task.priority}</td>
              <td class="px-5 py-3.5">
                <select
                  value={task.status}
                  onchange={(e) => updateStatus(task.id, e.currentTarget.value)}
                  class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </td>
            </tr>
          {/each}
        {/if}
      </tbody>
    </table>
  </div>
</div>

{#if showModal}
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
    <div class="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
      <h2 class="mb-4 text-lg font-semibold text-slate-900">Buat Tugas Baru</h2>
      <form onsubmit={createTask} class="space-y-4">
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700" for="t-content">Konten Terkait</label>
          <select id="t-content" bind:value={contentItemId} required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            {#each contents as c}
              <option value={c.id}>{c.title}</option>
            {/each}
          </select>
        </div>
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700" for="t-title">Judul Tugas</label>
          <input id="t-title" type="text" bind:value={title} required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700" for="t-prio">Prioritas</label>
            <select id="t-prio" bind:value={priority} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700" for="t-dl">Deadline</label>
            <input id="t-dl" type="date" bind:value={deadline} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <p class="mb-1 block text-xs font-semibold text-slate-700">Assignees (Multi-select)</p>
          <div class="flex flex-wrap gap-2">
            {#each members as m}
              <button
                type="button"
                onclick={() => toggleAssignee(m.userId)}
                class="rounded-full border px-3 py-1 text-xs {selectedAssignees.includes(m.userId)
                  ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                  : 'border-slate-200 bg-slate-50 text-slate-600'}"
              >
                {m.name} ({m.role})
              </button>
            {/each}
          </div>
        </div>
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700" for="t-desc">Deskripsi</label>
          <textarea id="t-desc" rows="2" bind:value={description} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></textarea>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick={() => (showModal = false)} class="rounded-lg border border-slate-200 px-4 py-2 text-sm">Batal</button>
          <button type="submit" class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Simpan Tugas</button>
        </div>
      </form>
    </div>
  </div>
{/if}
