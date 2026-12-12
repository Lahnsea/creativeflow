<script lang="ts">
	import { tenantApi } from '#lib/api/v1';
	import { tenantState } from '#lib/stores/org.svelte';

	let mediaList = $state<any[]>([]);
	let contents = $state<any[]>([]);
	let showModal = $state(false);

	let contentItemId = $state('');
	let mediaAssetId = $state('');
	let title = $state('');
	let mediaType = $state<'video' | 'image'>('video');
	let fileName = $state('');
	let externalUrl = $state('');
	let mimeType = $state('video/mp4');
	let fileSizeBytes = $state(0);
	let selectedFile = $state<File | null>(null);
	let uploading = $state(false);
	let uploadNotice = $state('');
	let notes = $state('');

	async function loadAll() {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		const [mRes, cRes] = await Promise.all([
			tenantApi.listMedia(orgId),
			tenantApi.listContent(orgId)
		]);
		mediaList = mRes;
		contents = cRes;
		if (!contentItemId && contents[0]) contentItemId = contents[0].id;
	}

	$effect(() => {
		if (tenantState.activeOrg?.id) loadAll();
	});

	function handleFilePick(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
		selectedFile = file;
		if (file) {
			fileName = file.name;
			mimeType = file.type || 'application/octet-stream';
			fileSizeBytes = file.size;
		}
	}

	async function uploadVersion(e: Event) {
		e.preventDefault();
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		uploading = true;
		uploadNotice = '';
		try {
			const signed = await tenantApi.getUploadUrl(orgId, {
				contentItemId,
				fileName,
				mimeType
			});
			if (selectedFile) {
				try {
					await fetch(signed.uploadUrl, {
						method: 'PUT',
						body: selectedFile,
						headers: { 'Content-Type': mimeType }
					});
				} catch {
					uploadNotice = 'S3/MinIO belum aktif di lokal; metadata versi & link tetap disimpan.';
				}
			}
			await tenantApi.createMediaVersion(orgId, {
				mediaAssetId: mediaAssetId || undefined,
				contentItemId,
				title,
				mediaType,
				storageKey: signed.storageKey,
				externalUrl: externalUrl.trim() || null,
				fileName,
				mimeType,
				fileSizeBytes,
				notes: notes || null
			});
			fileName = '';
			externalUrl = '';
			selectedFile = null;
			fileSizeBytes = 0;
			notes = '';
			mediaAssetId = '';
			showModal = false;
			await loadAll();
		} finally {
			uploading = false;
		}
	}

	async function openSignedDownload(versionId: string) {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		const res = await tenantApi.getMediaDownloadUrl(orgId, versionId);
		window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
	}

	async function submitToReview(contentId: string, versionId: string) {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		await tenantApi.submitReview(orgId, {
			contentItemId: contentId,
			mediaVersionId: versionId,
			summary: 'Diajukan untuk review tim'
		});
		alert('Versi media berhasil diajukan ke antrean Review!');
	}

	async function removeMediaAsset(assetId: string) {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		await tenantApi.deleteMediaAsset(orgId, assetId);
		await loadAll();
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-2xl font-bold tracking-tight text-slate-900">Media & Versioning</h1>
			<p class="mt-1 text-sm text-slate-600">
				Setiap unggahan tersimpan sebagai versi terpisah tanpa menimpa file versi lama.
			</p>
		</div>
		<button
			type="button"
			onclick={() => (showModal = true)}
			class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
		>
			+ Upload Versi Media
		</button>
	</div>

	{#if uploadNotice}
		<div class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
			{uploadNotice}
		</div>
	{/if}

	<div class="space-y-4">
		{#if mediaList.length === 0}
			<div
				class="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400"
			>
				Belum ada aset media yang diunggah.
			</div>
		{:else}
			{#each mediaList as asset}
				<div class="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
					<div class="flex items-center justify-between border-b border-slate-100 pb-3">
						<div>
							<h2 class="font-semibold text-slate-900">{asset.title}</h2>
							<p class="text-xs text-slate-500">
								Konten: {asset.contentTitle ?? '-'} • Tipe: {asset.mediaType}
							</p>
						</div>
						<div class="flex items-center gap-2">
							<button
								type="button"
								onclick={() => {
									mediaAssetId = asset.id;
									contentItemId = asset.contentItemId;
									title = asset.title;
									showModal = true;
								}}
								class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
							>
								+ Tambah Versi Baru
							</button>
							<button
								type="button"
								onclick={() => removeMediaAsset(asset.id)}
								class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
							>
								Hapus Aset
							</button>
						</div>
					</div>

					<div class="mt-3 divide-y divide-slate-100">
						{#each asset.versions as v}
							<div class="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
								<div>
									<span
										class="rounded bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700"
									>
										v{v.versionNumber}
									</span>
									<span class="ml-2 font-medium text-slate-900">{v.fileName}</span>
									{#if v.externalUrl}
										<a
											href={v.externalUrl}
											target="_blank"
											rel="noopener noreferrer"
											class="ml-2 inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 hover:underline"
										>
											Buka Video (Drive) ↗
										</a>
									{/if}
									{#if v.notes}
										<p class="mt-0.5 text-xs text-slate-500">Catatan: {v.notes}</p>
									{/if}
								</div>
								<div class="flex items-center gap-2">
									<button
										type="button"
										onclick={() => openSignedDownload(v.id)}
										class="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
									>
										Signed URL
									</button>
									<button
										type="button"
										onclick={() => submitToReview(asset.contentItemId, v.id)}
										class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
									>
										Ajukan Review
									</button>
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/each}
		{/if}
	</div>
</div>

{#if showModal}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
	>
		<div class="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
			<h2 class="mb-4 text-lg font-semibold text-slate-900">Upload Versi Media Baru</h2>
			<form onsubmit={uploadVersion} class="space-y-4">
				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="m-content">
						Konten
					</label>
					<select
						id="m-content"
						bind:value={contentItemId}
						required
						class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
					>
						{#each contents as c}
							<option value={c.id}>{c.title}</option>
						{/each}
					</select>
				</div>
				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="m-title">
						Judul Aset Media
					</label>
					<input
						id="m-title"
						type="text"
						bind:value={title}
						required
						placeholder="Video Final Cut"
						class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
					/>
				</div>
				<div class="grid grid-cols-2 gap-3">
					<div>
						<label class="mb-1 block text-xs font-semibold text-slate-700" for="m-type">Tipe</label>
						<select
							id="m-type"
							bind:value={mediaType}
							class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
						>
							<option value="video">Video</option>
							<option value="image">Image</option>
						</select>
					</div>
					<div>
						<label class="mb-1 block text-xs font-semibold text-slate-700" for="m-file">
							Nama File
						</label>
						<input
							id="m-file"
							type="text"
							bind:value={fileName}
							required
							placeholder="promo-v1.mp4"
							class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
						/>
					</div>
				</div>
				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="m-file-bin">
						File Fisik ke S3 / MinIO (Opsional)
					</label>
					<input
						id="m-file-bin"
						type="file"
						accept="video/*,image/*"
						onchange={handleFilePick}
						class="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600 file:mr-2 file:rounded file:border-0 file:bg-blue-50 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-blue-700"
					/>
				</div>
				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="m-url">
						Link Google Drive / Video QC
					</label>
					<input
						id="m-url"
						type="url"
						bind:value={externalUrl}
						placeholder="https://drive.google.com/file/d/..."
						class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
					/>
				</div>
				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="m-notes">
						Catatan Versi
					</label>
					<textarea
						id="m-notes"
						rows="2"
						bind:value={notes}
						class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></textarea>
				</div>
				<div class="flex justify-end gap-2 pt-2">
					<button
						type="button"
						onclick={() => (showModal = false)}
						class="rounded-lg border border-slate-200 px-4 py-2 text-sm"
					>
						Batal
					</button>
					<button
						type="submit"
						disabled={uploading}
						class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
					>
						{uploading ? 'Mengunggah...' : 'Simpan Versi'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
