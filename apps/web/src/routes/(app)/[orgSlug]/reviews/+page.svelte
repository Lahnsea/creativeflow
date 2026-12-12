<script lang="ts">
  import { tenantApi } from '#lib/api/v1'
  import { tenantState } from '#lib/stores/org.svelte'

  let reviews = $state<any[]>([])
  let commentDrafts = $state<Record<string, string>>({})

  async function loadReviews() {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    reviews = await tenantApi.listReviews(orgId)
  }

  $effect(() => {
    if (tenantState.activeOrg?.id) loadReviews()
  })

  async function decide(id: string, decision: 'approved' | 'revision_requested') {
    const orgId = tenantState.activeOrg?.id
    if (!orgId) return
    await tenantApi.decideReview(orgId, id, decision)
    await loadReviews()
  }

  async function addComment(id: string) {
    const orgId = tenantState.activeOrg?.id
    const text = commentDrafts[id]?.trim()
    if (!orgId || !text) return
    await tenantApi.addReviewComment(orgId, id, text)
    commentDrafts[id] = ''
    await loadReviews()
  }
</script>

<div class="space-y-6">
  <div>
    <h1 class="text-2xl font-bold tracking-tight text-slate-900">Review & Approval</h1>
    <p class="mt-1 text-sm text-slate-600">
      Setiap persetujuan atau permintaan revisi mengacu pada versi media spesifik yang diperiksa.
    </p>
  </div>

  <div class="space-y-4">
    {#if reviews.length === 0}
      <div class="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
        Belum ada antrean review. Ajukan review dari halaman Media & Versions.
      </div>
    {:else}
      {#each reviews as rev}
        <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div class="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 class="font-semibold text-slate-900">{rev.contentTitle ?? 'Konten'}</h2>
              <p class="mt-0.5 text-xs text-slate-500">
                Versi Media: <span class="font-mono font-semibold text-blue-700">v{rev.versionNumber}</span> ({rev.fileName})
              </p>
            </div>

            <div class="flex items-center gap-2">
              <span class="rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize {rev.decision === 'approved'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : rev.decision === 'revision_requested'
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'}">
                {rev.decision.replace('_', ' ')}
              </span>

              {#if rev.decision === 'pending'}
                <button
                  type="button"
                  onclick={() => decide(rev.id, 'revision_requested')}
                  class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  Minta Revisi
                </button>
                <button
                  type="button"
                  onclick={() => decide(rev.id, 'approved')}
                  class="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Approve
                </button>
              {/if}
            </div>
          </div>

          <!-- Komentar Review -->
          <div class="mt-4 space-y-2">
            {#each rev.comments ?? [] as cm}
              <div class="rounded-lg bg-slate-50 px-3 py-2 text-xs">
                <span class="font-semibold text-slate-900">{cm.authorName ?? 'User'}:</span>
                <span class="ml-1 text-slate-700">{cm.comment}</span>
              </div>
            {/each}

            <div class="flex gap-2 pt-2">
              <input
                type="text"
                bind:value={commentDrafts[rev.id]}
                placeholder="Tulis catatan review atau revisi..."
                class="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onclick={() => addComment(rev.id)}
                class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Kirim Komentar
              </button>
            </div>
          </div>
        </div>
      {/each}
    {/if}
  </div>
</div>
