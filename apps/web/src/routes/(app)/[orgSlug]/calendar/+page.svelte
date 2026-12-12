<script lang="ts">
  import { PLATFORMS } from '@creativeflow/shared'
  import { tenantApi } from '#lib/api/v1'
  import { tenantState } from '#lib/stores/org.svelte'

  let items = $state<any[]>([])
  let platformFilter = $state('all')

  async function loadCalendar() {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    items = await tenantApi.listCalendar(orgId, platformFilter)
  }

  $effect(() => {
    if (tenantState.activeOrg?.id) loadCalendar()
  })

  async function scheduleItem(contentId: string, dateVal: string) {
    const orgId = tenantState.activeOrg?.id
    if (!orgId || !dateVal) return
    await tenantApi.scheduleContent(orgId, contentId, {
      scheduledAt: new Date(dateVal).toISOString(),
      publicationStatus: 'scheduled',
    })
    await loadCalendar()
  }

  const scheduledCount = $derived(items.filter((i) => i.publicationStatus === 'scheduled').length)
  const publishedCount = $derived(items.filter((i) => i.publicationStatus === 'published').length)
  const totalViews = $derived(items.reduce((sum, i) => sum + (i.manualViews ?? 0), 0))
  const totalEngagement = $derived(items.reduce((sum, i) => sum + (i.manualEngagement ?? 0), 0))
</script>

<div class="space-y-6">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h1 class="text-2xl font-bold tracking-tight text-slate-900">Content Calendar & Reporting</h1>
      <p class="mt-1 text-sm text-slate-600">Atur jadwal publikasi per platform dan ekspor laporan produksi.</p>
    </div>

    {#if tenantState.activeOrg}
      <a
        href={tenantApi.exportCalendarUrl(tenantState.activeOrg.id)}
        target="_blank"
        class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
      >
        Export CSV Report
      </a>
    {/if}
  </div>

  <!-- Reporting Summary Cards -->
  <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">Terjadwal</p>
      <p class="mt-1 text-2xl font-bold text-blue-600 tabular-nums">{scheduledCount}</p>
    </div>
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">Sudah Publish</p>
      <p class="mt-1 text-2xl font-bold text-emerald-600 tabular-nums">{publishedCount}</p>
    </div>
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Views (Manual)</p>
      <p class="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{totalViews.toLocaleString('id-ID')}</p>
    </div>
    <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Engagement</p>
      <p class="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{totalEngagement.toLocaleString('id-ID')}</p>
    </div>
  </div>

  <div class="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 w-fit">
    <button
      type="button"
      onclick={() => { platformFilter = 'all'; loadCalendar() }}
      class="rounded-md px-3 py-1.5 text-xs font-medium {platformFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}"
    >
      Semua
    </button>
    {#each PLATFORMS as pl}
      <button
        type="button"
        onclick={() => { platformFilter = pl; loadCalendar() }}
        class="rounded-md px-3 py-1.5 text-xs font-medium uppercase {platformFilter === pl ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}"
      >
        {pl}
      </button>
    {/each}
  </div>

  <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
    <div class="overflow-x-auto">
      <table class="w-full text-left text-sm">
        <thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th class="px-5 py-3.5">Konten</th>
            <th class="px-5 py-3.5">Platform</th>
            <th class="px-5 py-3.5">Stage</th>
            <th class="px-5 py-3.5">Status Publikasi</th>
            <th class="px-5 py-3.5">Jadwal Publikasi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          {#if items.length === 0}
            <tr><td colspan="5" class="px-5 py-10 text-center text-slate-400">Belum ada konten terjadwal.</td></tr>
          {:else}
            {#each items as item}
              <tr class="transition hover:bg-slate-50">
                <td class="px-5 py-3.5 font-semibold text-slate-900">{item.title}</td>
                <td class="px-5 py-3.5 uppercase text-xs font-semibold text-slate-700">{item.platform}</td>
                <td class="px-5 py-3.5 font-mono text-xs text-blue-700">{item.stage}</td>
                <td class="px-5 py-3.5">
                  <span class="rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize {item.publicationStatus === 'published'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : item.publicationStatus === 'scheduled'
                      ? 'border-blue-200 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600'}">
                    {item.publicationStatus}
                  </span>
                </td>
                <td class="px-5 py-3.5">
                  <input
                    type="date"
                    value={item.scheduledAt ? new Date(item.scheduledAt).toISOString().slice(0, 10) : ''}
                    onchange={(e) => scheduleItem(item.id, e.currentTarget.value)}
                    class="rounded-lg border border-slate-300 px-2.5 py-1 text-xs focus:border-blue-600 focus:outline-none"
                  />
                </td>
              </tr>
            {/each}
          {/if}
        </tbody>
      </table>
    </div>
  </div>
</div>
