<script lang="ts">
	import { ROLES } from '@creativeflow/shared';
	import { orgApi, tenantApi } from '#lib/api/v1';
	import { tenantState } from '#lib/stores/org.svelte';

	let projects = $state<any[]>([]);
	let orgMembers = $state<any[]>([]);
	let search = $state('');
	let statusFilter = $state('all');
	let pageNum = $state(1);
	let total = $state(0);
	let showModal = $state(false);

	// Project Members modal
	let selectedProject = $state<any>(null);
	let projectMembers = $state<any[]>([]);
	let newMemberUserId = $state('');
	let newMemberRole = $state('creator');
	let memberError = $state('');

	let name = $state('');
	let description = $state('');
	let deadline = $state('');
	let submitting = $state(false);

	async function loadProjects() {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		const qs = `?search=${encodeURIComponent(search)}&status=${statusFilter}&page=${pageNum}&limit=10`;
		const [res, members] = await Promise.all([
			tenantApi.listProjects(orgId, qs),
			orgApi.listMembers(orgId)
		]);
		projects = res.items;
		total = res.pagination.total;
		orgMembers = members;
		if (!newMemberUserId && members[0]) newMemberUserId = members[0].userId;
	}

	$effect(() => {
		if (tenantState.activeOrg?.id) {
			loadProjects();
		}
	});

	async function createProject(e: Event) {
		e.preventDefault();
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		submitting = true;
		try {
			await tenantApi.createProject(orgId, {
				name,
				description,
				deadline: deadline || null,
				workspaceId: tenantState.activeWorkspaceId
			});
			name = '';
			description = '';
			deadline = '';
			showModal = false;
			await loadProjects();
		} finally {
			submitting = false;
		}
	}

	async function archiveProject(id: string) {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		await tenantApi.updateProject(orgId, id, { status: 'archived' });
		await loadProjects();
	}

	async function openMembersModal(proj: any) {
		selectedProject = proj;
		memberError = '';
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		projectMembers = await tenantApi.listProjectMembers(orgId, proj.id);
	}

	async function addMemberToProject(e: Event) {
		e.preventDefault();
		const orgId = tenantState.activeOrg?.id;
		if (!orgId || !selectedProject || !newMemberUserId) return;
		memberError = '';
		try {
			await tenantApi.addProjectMember(orgId, selectedProject.id, newMemberUserId, newMemberRole);
			projectMembers = await tenantApi.listProjectMembers(orgId, selectedProject.id);
		} catch (err: any) {
			memberError = err.message ?? 'Gagal menambahkan anggota proyek';
		}
	}

	async function removeMemberFromProject(memberId: string) {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId || !selectedProject) return;
		await tenantApi.removeProjectMember(orgId, selectedProject.id, memberId);
		projectMembers = await tenantApi.listProjectMembers(orgId, selectedProject.id);
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-xl font-semibold tracking-tight text-slate-900">Manajemen Proyek</h1>
			<p class="mt-0.5 text-sm text-slate-500">
				Kelola kampanye, akses anggota per proyek, dan deadline produksi.
			</p>
		</div>
		<button
			type="button"
			onclick={() => (showModal = true)}
			class="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
		>
			+ Proyek Baru
		</button>
	</div>

	<div
		class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
	>
		<input
			type="text"
			bind:value={search}
			oninput={() => {
				pageNum = 1;
				loadProjects();
			}}
			placeholder="Cari nama proyek..."
			class="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none sm:w-72"
		/>
		<div class="flex gap-1 rounded-lg bg-slate-100 p-1">
			{#each ['all', 'active', 'completed', 'archived'] as st}
				<button
					type="button"
					onclick={() => {
						statusFilter = st;
						pageNum = 1;
						loadProjects();
					}}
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
			<thead
				class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase"
			>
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
								<span
									class="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 capitalize"
								>
									{proj.status}
								</span>
							</td>
							<td class="px-5 py-3.5 text-xs text-slate-600">
								{proj.deadline ? new Date(proj.deadline).toLocaleDateString('id-ID') : '-'}
							</td>
							<td class="px-5 py-3.5 text-right">
								<div class="flex items-center justify-end gap-3">
									<button
										type="button"
										onclick={() => openMembersModal(proj)}
										class="text-xs font-semibold text-blue-600 hover:underline"
									>
										Anggota
									</button>
									{#if proj.status !== 'archived'}
										<button
											type="button"
											onclick={() => archiveProject(proj.id)}
											class="text-xs font-medium text-amber-600 hover:underline"
										>
											Arsipkan
										</button>
									{/if}
								</div>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
		<div
			class="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-500"
		>
			<span>Total: {total} proyek</span>
			<div class="flex gap-2">
				<button
					disabled={pageNum <= 1}
					onclick={() => {
						pageNum -= 1;
						loadProjects();
					}}
					class="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40"
				>
					Prev
				</button>
				<button
					disabled={pageNum * 10 >= total}
					onclick={() => {
						pageNum += 1;
						loadProjects();
					}}
					class="rounded border border-slate-200 px-2.5 py-1 disabled:opacity-40"
				>
					Next
				</button>
			</div>
		</div>
	</div>
</div>

<!-- Modal Buat Proyek -->
{#if showModal}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
	>
		<div class="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
			<h2 class="mb-4 text-lg font-semibold text-slate-900">Buat Proyek Baru</h2>
			<form onsubmit={createProject} class="space-y-4">
				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="p-name">
						Nama Proyek
					</label>
					<input
						id="p-name"
						type="text"
						bind:value={name}
						required
						class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
					/>
				</div>
				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="p-desc">
						Deskripsi
					</label>
					<textarea
						id="p-desc"
						rows="3"
						bind:value={description}
						class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"></textarea>
				</div>
				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="p-dl">Deadline</label>
					<input
						id="p-dl"
						type="date"
						bind:value={deadline}
						class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
					/>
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
						disabled={submitting}
						class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
					>
						Simpan
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<!-- Modal Anggota Proyek -->
{#if selectedProject}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
	>
		<div class="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
			<div class="mb-4 flex items-center justify-between">
				<div>
					<h2 class="text-base font-semibold text-slate-900">
						Anggota Proyek: {selectedProject.name}
					</h2>
					<p class="text-xs text-slate-500">Kontrol akses user pada proyek ini.</p>
				</div>
				<button
					type="button"
					onclick={() => (selectedProject = null)}
					class="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
				>
					✕
				</button>
			</div>

			{#if memberError}
				<div class="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
					{memberError}
				</div>
			{/if}

			<form onsubmit={addMemberToProject} class="mb-4 flex flex-wrap gap-2">
				<select
					bind:value={newMemberUserId}
					class="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
				>
					{#each orgMembers as m}
						<option value={m.userId}>{m.name} ({m.email})</option>
					{/each}
				</select>
				<select
					bind:value={newMemberRole}
					class="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs capitalize"
				>
					{#each ROLES.filter((r) => r !== 'owner') as r}
						<option value={r}>{r}</option>
					{/each}
				</select>
				<button
					type="submit"
					class="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
				>
					+ Tambah
				</button>
			</form>

			<div
				class="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200"
			>
				{#if projectMembers.length === 0}
					<p class="px-4 py-6 text-center text-xs text-slate-400">
						Belum ada anggota proyek khusus.
					</p>
				{:else}
					{#each projectMembers as pm}
						<div class="flex items-center justify-between px-4 py-2.5 text-xs">
							<div>
								<p class="font-semibold text-slate-900">{pm.name}</p>
								<p class="text-slate-500">{pm.email}</p>
							</div>
							<div class="flex items-center gap-2">
								<span
									class="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 uppercase"
								>
									{pm.role}
								</span>
								<button
									type="button"
									onclick={() => removeMemberFromProject(pm.id)}
									class="font-semibold text-rose-600 hover:underline"
								>
									Hapus
								</button>
							</div>
						</div>
					{/each}
				{/if}
			</div>
		</div>
	</div>
{/if}
