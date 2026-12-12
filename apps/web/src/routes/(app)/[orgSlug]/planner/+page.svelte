<script lang="ts">
	import * as XLSX from 'xlsx';
	import { CONTENT_TYPES, PLATFORMS } from '@creativeflow/shared';
	import { tenantApi } from '#lib/api/v1';
	import { tenantState } from '#lib/stores/org.svelte';

	let contents = $state<any[]>([]);
	let projects = $state<any[]>([]);
	let selectedProjectId = $state('');
	let previewRows = $state<any[]>([]);
	let importing = $state(false);
	let feedback = $state('');
	let errorMsg = $state('');

	async function loadAll() {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		const [cRes, pRes] = await Promise.all([
			tenantApi.listContent(orgId),
			tenantApi.listProjects(orgId, '?limit=50')
		]);
		contents = cRes;
		projects = pRes.items;
		if (!selectedProjectId && projects[0]) selectedProjectId = projects[0].id;
	}

	$effect(() => {
		if (tenantState.activeOrg?.id) loadAll();
	});

	function downloadTemplate() {
		const sample = [
			{
				title: 'Hook 3 Detik Produk Skincare',
				platform: 'tiktok',
				contentType: 'product_promotion',
				productName: 'Serum Glow X',
				targetAudience: 'Wanita 18-30 tahun',
				script: 'Opening: Jangan beli serum sebelum nonton ini...',
				cta: 'Klik keranjang kuning sekarang!',
				videoDurationSec: 30,
				scheduledAt: '2026-12-20'
			},
			{
				title: 'Unboxing & Review Jujur',
				platform: 'instagram',
				contentType: 'ugc_content',
				productName: 'Serum Glow X',
				targetAudience: 'Skincare enthusiast',
				script: 'Tunjukkan tekstur dan hasil pemakaian 7 hari...',
				cta: 'Link di bio!',
				videoDurationSec: 45,
				scheduledAt: '2026-12-22'
			}
		];
		const ws = XLSX.utils.json_to_sheet(sample);
		const wb = XLSX.utils.book_new();
		XLSX.utils.book_append_sheet(wb, ws, 'ContentPlanner');
		XLSX.writeFile(wb, 'creativeflow-planner-template.xlsx');
	}

	async function handleFileChange(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		errorMsg = '';
		feedback = '';
		try {
			const buf = await file.arrayBuffer();
			const wb = XLSX.read(buf, { type: 'array' });
			const sheetName = wb.SheetNames[0];
			if (!sheetName) throw new Error('Sheet Excel kosong.');
			const raw = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[sheetName]);
			previewRows = raw
				.filter((r) => r.title || r.Title || r.Judul)
				.map((r) => {
					const rawPlat = String(r.platform ?? r.Platform ?? 'tiktok')
						.toLowerCase()
						.trim();
					const platform = PLATFORMS.includes(rawPlat as any) ? rawPlat : 'other';
					const rawType = String(r.contentType ?? r.ContentType ?? 'product_promotion')
						.toLowerCase()
						.trim();
					const contentType = CONTENT_TYPES.includes(rawType as any)
						? rawType
						: 'product_promotion';
					const sched = r.scheduledAt ?? r.ScheduledAt ?? r.Jadwal;
					return {
						title: String(r.title ?? r.Title ?? r.Judul).trim(),
						platform,
						contentType,
						productName: r.productName ?? r.ProductName ?? r.Produk ?? null,
						targetAudience: r.targetAudience ?? r.TargetAudience ?? null,
						script: r.script ?? r.Script ?? null,
						cta: r.cta ?? r.CTA ?? null,
						videoDurationSec: r.videoDurationSec ? Number(r.videoDurationSec) : null,
						scheduledAt: sched ? new Date(sched).toISOString() : null
					};
				});
			if (previewRows.length === 0) {
				errorMsg = 'Tidak ada baris valid ditemukan. Pastikan ada kolom "title" atau "Judul".';
			}
		} catch (err: any) {
			errorMsg = err.message ?? 'Gagal membaca file Excel.';
		}
	}

	async function submitImport() {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId || !selectedProjectId || previewRows.length === 0) return;
		importing = true;
		errorMsg = '';
		feedback = '';
		try {
			const res = await tenantApi.bulkCreateContent(orgId, selectedProjectId, previewRows);
			feedback = `Berhasil mengimpor ${res.importedCount} rencana konten dari Excel!`;
			previewRows = [];
			await loadAll();
		} catch (err: any) {
			errorMsg = err.message ?? 'Gagal mengimpor data ke server.';
		} finally {
			importing = false;
		}
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-xl font-semibold tracking-tight text-slate-900">
				Content Planner & Excel Import
			</h1>
			<p class="mt-0.5 text-sm text-slate-500">
				Rencanakan daftar konten secara massal atau impor langsung dari file Excel (.xlsx / .csv).
			</p>
		</div>

		<button
			type="button"
			onclick={downloadTemplate}
			class="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
		>
			Download Template Excel (.xlsx)
		</button>
	</div>

	{#if errorMsg}
		<div class="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700">
			{errorMsg}
		</div>
	{/if}
	{#if feedback}
		<div
			class="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-700"
		>
			{feedback}
		</div>
	{/if}

	<!-- Import Excel Card -->
	<div class="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<div>
				<label class="mb-1.5 block text-xs font-semibold text-slate-700" for="pl-proj">
					Target Proyek
				</label>
				<select
					id="pl-proj"
					bind:value={selectedProjectId}
					class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
				>
					{#if projects.length === 0}
						<option value="">Buat proyek terlebih dahulu di menu Projects</option>
					{:else}
						{#each projects as p}
							<option value={p.id}>{p.name}</option>
						{/each}
					{/if}
				</select>
			</div>

			<div>
				<label class="mb-1.5 block text-xs font-semibold text-slate-700" for="pl-file">
					Upload File Excel / CSV
				</label>
				<input
					id="pl-file"
					type="file"
					accept=".xlsx,.xls,.csv"
					onchange={handleFileChange}
					class="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-blue-700"
				/>
			</div>
		</div>

		{#if previewRows.length > 0}
			<div class="space-y-3 border-t border-slate-100 pt-4">
				<div class="flex items-center justify-between">
					<p class="text-xs font-semibold text-slate-700">
						Preview Import ({previewRows.length} baris siap disimpan)
					</p>
					<div class="flex gap-2">
						<button
							type="button"
							onclick={() => (previewRows = [])}
							class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600"
						>
							Batal
						</button>
						<button
							type="button"
							disabled={importing || !selectedProjectId}
							onclick={submitImport}
							class="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
						>
							{importing ? 'Mengimpor...' : 'Import ke Database'}
						</button>
					</div>
				</div>

				<div class="max-h-60 overflow-auto rounded-lg border border-slate-200">
					<table class="w-full text-left text-xs">
						<thead
							class="border-b border-slate-200 bg-slate-50 text-[10px] text-slate-500 uppercase"
						>
							<tr>
								<th class="px-3 py-2">Judul</th>
								<th class="px-3 py-2">Platform</th>
								<th class="px-3 py-2">Tipe</th>
								<th class="px-3 py-2">Produk</th>
								<th class="px-3 py-2">CTA</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-slate-100">
							{#each previewRows as r}
								<tr>
									<td class="px-3 py-2 font-medium text-slate-900">{r.title}</td>
									<td class="px-3 py-2 uppercase">{r.platform}</td>
									<td class="px-3 py-2">{r.contentType}</td>
									<td class="px-3 py-2">{r.productName ?? '-'}</td>
									<td class="px-3 py-2">{r.cta ?? '-'}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		{/if}
	</div>

	<!-- Daftar Rencana Konten -->
	<div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
		<div class="border-b border-slate-200 px-5 py-3.5">
			<h2 class="text-sm font-semibold text-slate-900">
				Daftar Rencana Konten ({contents.length})
			</h2>
		</div>
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead
					class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase"
				>
					<tr>
						<th class="px-5 py-3">Judul Konten</th>
						<th class="px-5 py-3">Proyek</th>
						<th class="px-5 py-3">Platform</th>
						<th class="px-5 py-3">Jadwal</th>
						<th class="px-5 py-3">Stage</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-100">
					{#if contents.length === 0}
						<tr>
							<td colspan="5" class="px-5 py-8 text-center text-xs text-slate-400">
								Belum ada rencana konten.
							</td>
						</tr>
					{:else}
						{#each contents as item}
							<tr class="hover:bg-slate-50">
								<td class="px-5 py-3 font-medium text-slate-900">{item.title}</td>
								<td class="px-5 py-3 text-slate-600">{item.projectName ?? '-'}</td>
								<td class="px-5 py-3 text-xs font-semibold text-slate-700 uppercase">
									{item.platform}
								</td>
								<td class="px-5 py-3 font-mono text-xs text-slate-500">
									{item.scheduledAt ? new Date(item.scheduledAt).toLocaleDateString('id-ID') : '-'}
								</td>
								<td class="px-5 py-3 font-mono text-xs text-blue-700">{item.stage}</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>
	</div>
</div>
