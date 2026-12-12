<script lang="ts">
	import { ROLES } from '@creativeflow/shared';
	import { orgApi, tenantApi } from '#lib/api/v1';
	import { tenantState } from '#lib/stores/org.svelte';

	let members = $state<any[]>([]);
	let joinRequests = $state<any[]>([]);
	let auditLogs = $state<any[]>([]);
	let customStages = $state<any[]>([]);
	let roleOverrides = $state<Record<string, string>>({});
	let brandName = $state('');
	let brandColor = $state('#2563EB');
	let stageName = $state('');
	let stageSlug = $state('');
	let stageColor = $state('#2563EB');
	let inviteEmail = $state('');
	let inviteRole = $state('creator');
	let wsName = $state('');
	let wsSlug = $state('');
	let feedback = $state('');

	const isOwner = $derived(tenantState.activeOrg?.role === 'owner');
	const canManageTeam = $derived(
		tenantState.activeOrg?.role === 'owner' || tenantState.activeOrg?.role === 'admin'
	);

	async function loadAll() {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		brandName = tenantState.activeOrg?.name ?? '';
		members = await orgApi.listMembers(orgId);
		if (canManageTeam) {
			const [jrList, logs, stages] = await Promise.all([
				orgApi.listOrgJoinRequests(orgId),
				orgApi.listAuditLogs(orgId),
				tenantApi.listWorkflowStages(orgId)
			]);
			joinRequests = jrList;
			auditLogs = logs;
			customStages = stages;
			for (const jr of joinRequests) {
				if (!roleOverrides[jr.id]) roleOverrides[jr.id] = jr.requestedRole;
			}
		} else {
			joinRequests = [];
			auditLogs = [];
		}
	}

	async function saveBranding(e: Event) {
		e.preventDefault();
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		feedback = '';
		try {
			await orgApi.updateBranding(orgId, { name: brandName, brandColor });
			await tenantState.syncForSlug(tenantState.activeOrg!.slug);
			feedback = 'Branding perusahaan berhasil diperbarui.';
		} catch (err: any) {
			feedback = err.message;
		}
	}

	async function addCustomStage(e: Event) {
		e.preventDefault();
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		feedback = '';
		try {
			await tenantApi.createWorkflowStage(orgId, {
				name: stageName,
				slug: stageSlug.toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
				position: customStages.length + 1,
				color: stageColor
			});
			stageName = '';
			stageSlug = '';
			customStages = await tenantApi.listWorkflowStages(orgId);
			feedback = 'Custom workflow stage berhasil ditambahkan.';
		} catch (err: any) {
			feedback = err.message;
		}
	}

	$effect(() => {
		if (tenantState.activeOrg?.id) loadAll();
	});

	async function decideJoin(requestId: string, decision: 'approved' | 'rejected') {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		feedback = '';
		await orgApi.decideJoinRequest(orgId, requestId, decision, roleOverrides[requestId]);
		feedback =
			decision === 'approved'
				? 'Karyawan berhasil disetujui dan ditambahkan ke perusahaan.'
				: 'Pengajuan bergabung ditolak.';
		await loadAll();
	}

	async function sendInvite(e: Event) {
		e.preventDefault();
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		feedback = '';
		try {
			const inv = await orgApi.inviteMember(orgId, inviteEmail, inviteRole);
			feedback = `Undangan dikirim ke ${inviteEmail} (ID: ${inv.id})`;
			inviteEmail = '';
		} catch (err: any) {
			feedback = err.message;
		}
	}

	async function changeRole(memberId: string, role: string) {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		await orgApi.updateMemberRole(orgId, memberId, role);
		await loadAll();
	}

	async function addWorkspace(e: Event) {
		e.preventDefault();
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		await orgApi.createWorkspace(orgId, { name: wsName, slug: wsSlug });
		wsName = '';
		wsSlug = '';
		await tenantState.syncForSlug(tenantState.activeOrg!.slug);
	}

	async function removeCustomStage(stageId: string) {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		await tenantApi.deleteWorkflowStage(orgId, stageId);
		customStages = customStages.filter((s) => s.id !== stageId);
	}

	async function removeWorkspace(workspaceId: string) {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		feedback = '';
		try {
			await orgApi.deleteWorkspace(orgId, workspaceId);
			await tenantState.syncForSlug(tenantState.activeOrg!.slug);
		} catch (err: any) {
			feedback = err.message ?? 'Gagal menghapus workspace';
		}
	}

	function roleBadge(role: string) {
		if (role === 'owner') return 'border-blue-300 bg-blue-600 text-white';
		if (role === 'admin') return 'border-indigo-200 bg-indigo-50 text-indigo-700';
		if (role === 'manager') return 'border-amber-200 bg-amber-50 text-amber-700';
		return 'border-slate-200 bg-slate-100 text-slate-700';
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-2xl font-bold tracking-tight text-slate-900">Pengaturan Perusahaan & Tim</h1>
			<p class="mt-1 text-sm text-slate-600">
				Peran Anda saat ini:
				<span
					class="ml-1 inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase {roleBadge(
						tenantState.activeOrg?.role ?? ''
					)}"
				>
					{tenantState.activeOrg?.role}
				</span>
			</p>
		</div>
	</div>

	{#if feedback}
		<div
			class="rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs font-medium text-blue-800"
		>
			{feedback}
		</div>
	{/if}

	{#if canManageTeam}
		<!-- Pendaftaran Karyawan Masuk (Join Requests) -->
		<div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
			<div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
				<div>
					<h2 class="text-sm font-semibold text-slate-900">Pendaftaran User Masuk</h2>
					<p class="text-xs text-slate-500">
						User yang mengajukan diri untuk bergabung ke perusahaan ini.
					</p>
				</div>
				<span
					class="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700"
				>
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
									<p class="mt-1 text-xs text-slate-600 italic">"{jr.note}"</p>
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
			<form
				onsubmit={sendInvite}
				class="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
			>
				<h2 class="text-sm font-semibold text-slate-900">Undang Anggota via Email</h2>
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
					<input
						type="email"
						bind:value={inviteEmail}
						required
						placeholder="email@tim.com"
						class="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
					/>
					<select
						bind:value={inviteRole}
						class="rounded-lg border border-slate-300 px-3 py-2 text-sm capitalize"
					>
						{#each ROLES.filter((r) => r !== 'owner') as r}
							<option value={r}>{r}</option>
						{/each}
					</select>
				</div>
				<button
					type="submit"
					class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
				>
					Kirim Undangan
				</button>
			</form>

			<!-- Tambah Workspace -->
			<form
				onsubmit={addWorkspace}
				class="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
			>
				<h2 class="text-sm font-semibold text-slate-900">Tambah Workspace</h2>
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<input
						type="text"
						bind:value={wsName}
						required
						placeholder="Nama Workspace"
						class="rounded-lg border border-slate-300 px-3 py-2 text-sm"
					/>
					<input
						type="text"
						bind:value={wsSlug}
						required
						pattern="[a-z0-9-]+"
						placeholder="slug-workspace"
						class="rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
					/>
				</div>
				<button
					type="submit"
					class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
				>
					+ Buat Workspace
				</button>
				{#if tenantState.workspaces.length > 0}
					<div class="space-y-1.5 border-t border-slate-100 pt-3">
						{#each tenantState.workspaces as ws}
							<div class="flex items-center justify-between text-xs">
								<span class="font-medium text-slate-700">
									{ws.name} <span class="font-mono text-slate-400">({ws.slug})</span>
								</span>
								{#if tenantState.workspaces.length > 1}
									<button
										type="button"
										onclick={() => removeWorkspace(ws.id)}
										class="font-semibold text-rose-600 hover:underline"
									>
										Hapus
									</button>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</form>
		</div>
	{:else}
		<div class="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-xs">
			Anda tergabung sebagai <span class="font-semibold text-slate-900 uppercase">
				{tenantState.activeOrg?.role}
			</span>. Pengelolaan pendaftaran karyawan, undangan, dan workspace hanya dapat dilakukan oleh
			<span class="font-semibold text-blue-700">Owner</span>
			atau <span class="font-semibold">Admin</span>.
		</div>
	{/if}

	<!-- Daftar Anggota -->
	<div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
		<div class="border-b border-slate-200 px-6 py-4">
			<h2 class="text-sm font-semibold text-slate-900">Daftar User Perusahaan</h2>
		</div>
		<table class="w-full text-left text-sm">
			<thead
				class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase"
			>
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
								<span
									class="inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase {roleBadge(
										m.role
									)}"
								>
									{m.role}
								</span>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	{#if isOwner}
		<!-- Organization Branding -->
		<form
			onsubmit={saveBranding}
			class="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
		>
			<div>
				<h2 class="text-sm font-semibold text-slate-900">Branding Perusahaan (Khusus Owner)</h2>
				<p class="text-xs text-slate-500">Sesuaikan nama tampilan dan warna aksen perusahaan.</p>
			</div>
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
				<div class="sm:col-span-2">
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="b-name">
						Nama Perusahaan
					</label>
					<input
						id="b-name"
						type="text"
						bind:value={brandName}
						required
						class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
					/>
				</div>
				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="b-color">
						Warna Brand
					</label>
					<input
						id="b-color"
						type="color"
						bind:value={brandColor}
						class="h-10 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
					/>
				</div>
			</div>
			<button
				type="submit"
				class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
			>
				Simpan Branding
			</button>
		</form>
	{/if}

	{#if canManageTeam}
		<!-- Custom Workflow Stages -->
		<div class="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
			<div>
				<h2 class="text-sm font-semibold text-slate-900">Custom Workflow Stages</h2>
				<p class="text-xs text-slate-500">Tambahkan tahap produksi khusus untuk organisasi ini.</p>
			</div>

			<form onsubmit={addCustomStage} class="grid grid-cols-1 gap-3 sm:grid-cols-4">
				<input
					type="text"
					bind:value={stageName}
					required
					placeholder="Nama Stage (cth: Legal Check)"
					class="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
				/>
				<input
					type="text"
					bind:value={stageSlug}
					required
					placeholder="LEGAL_CHECK"
					class="rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
				/>
				<button
					type="submit"
					class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
				>
					+ Tambah Stage
				</button>
			</form>

			{#if customStages.length > 0}
				<div class="flex flex-wrap gap-2">
					{#each customStages as st}
						<span
							class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-semibold text-slate-700"
						>
							{st.slug} ({st.name})
							<button
								type="button"
								onclick={() => removeCustomStage(st.id)}
								class="ml-1 text-rose-600 hover:text-rose-800"
								title="Hapus stage"
							>
								×
							</button>
						</span>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Audit Logs -->
		<div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
			<div class="border-b border-slate-200 px-6 py-4">
				<h2 class="text-sm font-semibold text-slate-900">Audit Log Perusahaan</h2>
				<p class="text-xs text-slate-500">Rekam jejak aktivitas penting di organisasi ini.</p>
			</div>
			<div class="max-h-72 divide-y divide-slate-100 overflow-y-auto">
				{#if auditLogs.length === 0}
					<p class="px-6 py-8 text-center text-xs text-slate-400">Belum ada audit log.</p>
				{:else}
					{#each auditLogs as log}
						<div class="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-xs">
							<div>
								<span class="font-mono font-semibold text-blue-700">{log.action}</span>
								<span class="ml-2 text-slate-600">oleh {log.actorName ?? 'Sistem'}</span>
							</div>
							<span class="text-slate-400">{new Date(log.createdAt).toLocaleString('id-ID')}</span>
						</div>
					{/each}
				{/if}
			</div>
		</div>
	{/if}
</div>
