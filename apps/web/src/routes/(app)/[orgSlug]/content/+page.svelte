<script lang="ts">
  import { CONTENT_TYPES, PLATFORMS } from '@creativeflow/shared'
  import { tenantApi } from '#lib/api/v1'
  import { tenantState } from '#lib/stores/org.svelte'

  let contents = $state<any[]>([])
  let projects = $state<any[]>([])
  let search = $state('')
  let platformFilter = $state('all')
  let showModal = $state(false)
  let selectedBrief = $state<any>(null)

  let projectId = $state('')
  let title = $state('')
  let productName = $state('')
  let platform = $state('tiktok')
  let contentType = $state('product_promotion')
  let targetAudience = $state('')
  let objective = $state('')
  let script = $state('')
  let storyboard = $state('')
  let cta = $state('')
  let videoDurationSec = $state<number | null>(30)

  const filteredContents = $derived(
    contents.filter((c) => {
      const matchSearch =
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        (c.productName ?? '').toLowerCase().includes(search.toLowerCase())
      const matchPlat = platformFilter === 'all' || c.platform === platformFilter
      return matchSearch && matchPlat
    })
  )

  async function loadAll() {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    const [cRes, pRes] = await Promise.all([
      tenantApi.listContent(orgId),
      tenantApi.listProjects(orgId, '?limit=50'),
    ])
    contents = cRes
    projects = pRes.items
    if (!projectId && projects[0]) projectId = projects[0].id
  }

  $effect(() => {
    if (tenantState.activeOrg?.id) loadAll()
  })

  async function createContent(e: Event) {
    e.preventDefault()
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    await tenantApi.createContent(orgId, {
      projectId,
      title,
      productName: productName || null,
      platform,
      contentType,
      targetAudience: targetAudience || null,
      objective: objective || null,
      script: script || null,
      storyboard: storyboard || null,
      cta: cta || null,
      videoDurationSec,
    })
    title = ''
    script = ''
    storyboard = ''
    showModal = false
    await loadAll()
  }
</script>

<div class="space-y-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h1 class="text-2xl font-bold tracking-tight text-slate-900">Content & Brief Management</h1>
      <p class="mt-1 text-sm text-slate-600">Kelola item konten, brief kreatif, script, storyboard, dan target audiens.</p>
    </div>
    <button
      type="button"
      onclick={() => (showModal = true)}
      class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
    >
      + Buat Konten & Brief
    </button>
  </div>

  <!-- Filter Toolbar -->
  <div class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
    <input
      type="text"
      bind:value={search}
      placeholder="Cari judul konten atau produk..."
      class="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm sm:w-72 focus:border-blue-600 focus:outline-none"
    />
    <div class="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
      <button
        type="button"
        onclick={() => (platformFilter = 'all')}
        class="rounded-md px-3 py-1.5 text-xs font-medium {platformFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}"
      >
        Semua
      </button>
      {#each PLATFORMS as pl}
        <button
          type="button"
          onclick={() => (platformFilter = pl)}
          class="rounded-md px-3 py-1.5 text-xs font-medium uppercase {platformFilter === pl ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}"
        >
          {pl}
        </button>
      {/each}
    </div>
  </div>

  <!-- Table -->
  <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
    <div class="overflow-x-auto">
      <table class="w-full text-left text-sm">
        <thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th class="px-5 py-3.5">Judul Konten</th>
            <th class="px-5 py-3.5">Proyek</th>
            <th class="px-5 py-3.5">Platform</th>
            <th class="px-5 py-3.5">Tipe</th>
            <th class="px-5 py-3.5">Stage</th>
            <th class="px-5 py-3.5 text-right">Brief</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          {#if filteredContents.length === 0}
            <tr><td colspan="6" class="px-5 py-10 text-center text-slate-400">Belum ada item konten.</td></tr>
          {:else}
            {#each filteredContents as item}
              <tr class="transition hover:bg-slate-50">
                <td class="px-5 py-3.5">
                  <p class="font-semibold text-slate-900">{item.title}</p>
                  <p class="text-xs text-slate-500">{item.productName ?? 'Umum'} • CTA: {item.cta ?? '-'}</p>
                </td>
                <td class="px-5 py-3.5 text-slate-600">{item.projectName ?? '-'}</td>
                <td class="px-5 py-3.5">
                  <span class="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                    {item.platform}
                  </span>
                </td>
                <td class="px-5 py-3.5 text-xs capitalize text-slate-600">{item.contentType.replace('_', ' ')}</td>
                <td class="px-5 py-3.5">
                  <span class="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-blue-700">
                    {item.stage}
                  </span>
                </td>
                <td class="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onclick={() => (selectedBrief = item)}
                    class="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                  >
                    Lihat Brief
                  </button>
                </td>
              </tr>
            {/each}
          {/if}
        </tbody>
      </table>
    </div>
  </div>
</div>

<!-- Modal Detail Brief -->
{#if selectedBrief}
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
    <div class="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
      <div class="flex items-start justify-between border-b border-slate-100 pb-4">
        <div>
          <span class="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-blue-700">
            {selectedBrief.stage}
          </span>
          <h2 class="mt-2 text-lg font-bold text-slate-900">{selectedBrief.title}</h2>
          <p class="text-xs text-slate-500">
            {selectedBrief.projectName ?? '-'} • {selectedBrief.platform.toUpperCase()} • {selectedBrief.videoDurationSec ?? '-'} detik
          </p>
        </div>
        <button
          type="button"
          onclick={() => (selectedBrief = null)}
          class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          ✕
        </button>
      </div>

      <div class="mt-4 space-y-4 text-sm">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div class="rounded-lg bg-slate-50 p-3">
            <p class="text-[11px] font-semibold uppercase text-slate-400">Target Audience</p>
            <p class="mt-1 text-slate-800">{selectedBrief.targetAudience ?? '-'}</p>
          </div>
          <div class="rounded-lg bg-slate-50 p-3">
            <p class="text-[11px] font-semibold uppercase text-slate-400">Call to Action (CTA)</p>
            <p class="mt-1 text-slate-800">{selectedBrief.cta ?? '-'}</p>
          </div>
        </div>
        <div class="rounded-lg bg-slate-50 p-3">
          <p class="text-[11px] font-semibold uppercase text-slate-400">Script / Konsep</p>
          <p class="mt-1 whitespace-pre-wrap text-slate-800">{selectedBrief.script ?? 'Belum ada script.'}</p>
        </div>
        {#if selectedBrief.storyboard}
          <div class="rounded-lg bg-slate-50 p-3">
            <p class="text-[11px] font-semibold uppercase text-slate-400">Storyboard</p>
            <p class="mt-1 whitespace-pre-wrap text-slate-800">{selectedBrief.storyboard}</p>
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<!-- Modal Buat Konten -->
{#if showModal}
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
    <div class="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
      <h2 class="mb-4 text-lg font-semibold text-slate-900">Buat Konten & Brief Baru</h2>
      <form onsubmit={createContent} class="space-y-4">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700" for="c-proj">Proyek</label>
            <select id="c-proj" bind:value={projectId} required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {#each projects as p}
                <option value={p.id}>{p.name}</option>
              {/each}
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700" for="c-title">Judul Konten</label>
            <input id="c-title" type="text" bind:value={title} required class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700" for="c-plat">Platform</label>
            <select id="c-plat" bind:value={platform} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase">
              {#each PLATFORMS as pl}
                <option value={pl}>{pl}</option>
              {/each}
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700" for="c-type">Tipe Konten</label>
            <select id="c-type" bind:value={contentType} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {#each CONTENT_TYPES as ct}
                <option value={ct}>{ct.replace('_', ' ')}</option>
              {/each}
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700" for="c-prod">Nama Produk</label>
            <input id="c-prod" type="text" bind:value={productName} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-semibold text-slate-700" for="c-dur">Durasi Video (detik)</label>
            <input id="c-dur" type="number" bind:value={videoDurationSec} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700" for="c-aud">Target Audience & Objective</label>
          <input id="c-aud" type="text" bind:value={targetAudience} placeholder="Gen Z, meningkatkan konversi keranjang kuning" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700" for="c-script">Script / Konsep</label>
          <textarea id="c-script" rows="4" bind:value={script} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></textarea>
        </div>
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700" for="c-story">Storyboard (Opsional)</label>
          <textarea id="c-story" rows="2" bind:value={storyboard} class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></textarea>
        </div>
        <div>
          <label class="mb-1 block text-xs font-semibold text-slate-700" for="c-cta">Call To Action (CTA)</label>
          <input id="c-cta" type="text" bind:value={cta} placeholder="Klik keranjang kuning sekarang!" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick={() => (showModal = false)} class="rounded-lg border border-slate-200 px-4 py-2 text-sm">Batal</button>
          <button type="submit" class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Simpan Konten</button>
        </div>
      </form>
    </div>
  </div>
{/if}
