<script lang="ts">
  import { WORKFLOW_STAGES } from '@creativeflow/shared'
  import { tenantApi } from '#lib/api/v1'
  import { tenantState } from '#lib/stores/org.svelte'

  let contents = $state<any[]>([])
  let errorMsg = $state('')

  async function loadContent() {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    contents = await tenantApi.listContent(orgId)
  }

  $effect(() => {
    if (tenantState.activeOrg?.id) loadContent()
  })

  async function moveStage(id: string, targetStage: string) {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    errorMsg = ''
    try {
      await tenantApi.transitionStage(orgId, id, targetStage)
      await loadContent()
    } catch (err: any) {
      errorMsg = err.message
    }
  }

  function stageDot(stage: string) {
    if (stage === 'PUBLISHED' || stage === 'APPROVED') return 'bg-emerald-500'
    if (stage === 'REVISION') return 'bg-rose-500'
    if (stage === 'IN_REVIEW' || stage === 'SCHEDULED') return 'bg-amber-500'
    return 'bg-blue-500'
  }
</script>

<div class="space-y-6">
  <div>
    <h1 class="text-2xl font-bold tracking-tight text-slate-900">Production Workflow (Kanban)</h1>
    <p class="mt-1 text-sm text-slate-600">
      Pantau alur produksi dari BRIEF hingga PUBLISHED sesuai aturan transisi workflow.
    </p>
  </div>

  {#if errorMsg}
    <div class="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{errorMsg}</div>
  {/if}

  <div class="flex gap-4 overflow-x-auto pb-4">
    {#each WORKFLOW_STAGES as stage}
      {@const items = contents.filter((c) => c.stage === stage)}
      <div class="w-72 shrink-0 rounded-xl border border-slate-200 bg-slate-100/80 p-3">
        <div class="mb-3 flex items-center justify-between px-1">
          <div class="flex items-center gap-2">
            <span class="h-2 w-2 rounded-full {stageDot(stage)}"></span>
            <span class="font-mono text-xs font-bold text-slate-700">{stage}</span>
          </div>
          <span class="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-2xs tabular-nums">
            {items.length}
          </span>
        </div>

        <div class="space-y-3">
          {#if items.length === 0}
            <p class="rounded-lg border border-dashed border-slate-200 bg-white/60 py-6 text-center text-xs text-slate-400">
              Kosong
            </p>
          {:else}
            {#each items as item}
              <div class="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs transition hover:border-blue-300">
                <div class="flex items-center justify-between gap-2">
                  <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                    {item.platform}
                  </span>
                  {#if item.deadline}
                    <span class="font-mono text-[10px] text-slate-400">
                      {new Date(item.deadline).toLocaleDateString('id-ID')}
                    </span>
                  {/if}
                </div>
                <p class="mt-2 text-sm font-semibold text-slate-900">{item.title}</p>
                <p class="mt-0.5 text-xs text-slate-500">{item.projectName ?? '-'}</p>
                <div class="mt-3">
                  <select
                    value={item.stage}
                    onchange={(e) => moveStage(item.id, e.currentTarget.value)}
                    class="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-[11px] font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
                  >
                    {#each WORKFLOW_STAGES as s}
                      <option value={s}>{s}</option>
                    {/each}
                  </select>
                </div>
              </div>
            {/each}
          {/if}
        </div>
      </div>
    {/each}
  </div>
</div>
