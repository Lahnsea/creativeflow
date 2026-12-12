<script lang="ts">
	import { orgApi, tenantApi } from '#lib/api/v1';
	import { tenantState } from '#lib/stores/org.svelte';

	let tasks = $state<any[]>([]);
	let contents = $state<any[]>([]);
	let members = $state<any[]>([]);
	let search = $state('');
	let statusFilter = $state('all');
	let priorityFilter = $state('all');
	let showModal = $state(false);

	let contentItemId = $state('');
	let title = $state('');
	let description = $state('');
	let priority = $state('medium');
	let deadline = $state('');
	let selectedAssignees = $state<string[]>([]);

	const filteredTasks = $derived(
		tasks.filter((t) => {
			const matchSearch =
				t.title.toLowerCase().includes(search.toLowerCase()) ||
				(t.contentTitle ?? '').toLowerCase().includes(search.toLowerCase());
			const matchStatus = statusFilter === 'all' || t.status === statusFilter;
			const matchPrio = priorityFilter === 'all' || t.priority === priorityFilter;
			return matchSearch && matchStatus && matchPrio;
		})
	);

	async function loadAll() {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		const [tRes, cRes, mRes] = await Promise.all([
			tenantApi.listTasks(orgId),
			tenantApi.listContent(orgId),
			orgApi.listMembers(orgId)
		]);
		tasks = tRes;
		contents = cRes;
		members = mRes;
		if (!contentItemId && contents[0]) contentItemId = contents[0].id;
	}

	$effect(() => {
		if (tenantState.activeOrg?.id) loadAll();
	});

	async function createTask(e: Event) {
		e.preventDefault();
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		await tenantApi.createTask(orgId, {
			contentItemId,
			title,
			description: description || null,
			priority,
			deadline: deadline || null,
			assigneeIds: selectedAssignees
		});
		title = '';
		description = '';
		selectedAssignees = [];
		showModal = false;
		await loadAll();
	}

	async function updateStatus(id: string, status: string) {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		await tenantApi.updateTask(orgId, id, { status });
		await loadAll();
	}

	function toggleAssignee(userId: string) {
		if (selectedAssignees.includes(userId)) {
			selectedAssignees = selectedAssignees.filter((id) => id !== userId);
		} else {
			selectedAssignees = [...selectedAssignees, userId];
		}
	}

	function priorityBadge(p: string) {
		if (p === 'urgent' || p === 'high') return 'bg-rose-50 text-rose-700 border-rose-200';
		if (p === 'medium') return 'bg-amber-50 text-amber-700 border-amber-200';
		return 'bg-slate-100 text-slate-600 border-slate-200';
	}
</script>

<div class="space-y-6">
	<div class="flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-xl font-semibold tracking-tight text-slate-900">Manajemen Tugas</h1>
			<p class="mt-0.5 text-sm text-slate-500">
				Delegasikan tugas produksi kepada Creator dan Editor dengan prioritas & deadline.
			</p>
		</div>
		<button
			type="button"
			onclick={() => (showModal = true)}
			class="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
		>
			+ Tugas Baru
		</button>
	</div>

	<!-- Filter Toolbar -->
	<div
		class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
	>
		<input
			type="text"
			bind:value={search}
			placeholder="Cari tugas atau konten..."
			class="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none sm:w-64"
		/>

		<div class="flex flex-wrap items-center gap-3">
			<select
				bind:value={priorityFilter}
				class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
			>
				<option value="all">Semua Prioritas</option>
				<option value="urgent">Urgent</option>
				<option value="high">High</option>
				<option value="medium">Medium</option>
				<option value="low">Low</option>
			</select>

			<div class="flex gap-1 rounded-lg bg-slate-100 p-1">
				{#each [{ key: 'all', label: 'Semua' }, { key: 'todo', label: 'To Do' }, { key: 'in_progress', label: 'Proses' }, { key: 'done', label: 'Selesai' }] as tab}
					<button
						type="button"
						onclick={() => (statusFilter = tab.key)}
						class="rounded-md px-2.5 py-1 text-xs font-medium {statusFilter === tab.key
							? 'bg-white text-slate-900 shadow-2xs'
							: 'text-slate-600'}"
					>
						{tab.label}
					</button>
				{/each}
			</div>
		</div>
	</div>

	<div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead
					class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase"
				>
					<tr>
						<th class="px-5 py-3.5">Tugas</th>
						<th class="px-5 py-3.5">Konten</th>
						<th class="px-5 py-3.5">Assignees</th>
						<th class="px-5 py-3.5">Prioritas</th>
						<th class="px-5 py-3.5">Deadline</th>
						<th class="px-5 py-3.5">Status</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-100">
					{#if filteredTasks.length === 0}
						<tr>
							<td colspan="6" class="px-5 py-10 text-center text-slate-400">
								Tidak ada tugas yang sesuai.
							</td>
						</tr>
					{:else}
						{#each filteredTasks as task}
							<tr class="hover:bg-slate-50">
								<td class="px-5 py-3.5">
									<p class="font-semibold text-slate-900">{task.title}</p>
									<p class="text-xs text-slate-500">{task.description ?? '-'}</p>
								</td>
								<td class="px-5 py-3.5 text-slate-600">{task.contentTitle ?? '-'}</td>
								<td class="px-5 py-3.5">
									<div class="flex flex-wrap gap-1">
										{#each task.assignees ?? [] as a}
											<span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
												{a.name}
											</span>
										{/each}
									</div>
								</td>
								<td class="px-5 py-3.5">
									<span
										class="inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize {priorityBadge(
											task.priority
										)}"
									>
										{task.priority}
									</span>
								</td>
								<td class="px-5 py-3.5 font-mono text-xs text-slate-500">
									{task.deadline ? new Date(task.deadline).toLocaleDateString('id-ID') : '-'}
								</td>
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
</div>

{#if showModal}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
	>
		<div class="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
			<h2 class="mb-4 text-lg font-semibold text-slate-900">Buat Tugas Baru</h2>
			<form onsubmit={createTask} class="space-y-4">
				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="t-content">
						Konten Terkait
					</label>
					<select
						id="t-content"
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
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="t-title">
						Judul Tugas
					</label>
					<input
						id="t-title"
						type="text"
						bind:value={title}
						required
						class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
					/>
				</div>
				<div class="grid grid-cols-2 gap-3">
					<div>
						<label class="mb-1 block text-xs font-semibold text-slate-700" for="t-prio">
							Prioritas
						</label>
						<select
							id="t-prio"
							bind:value={priority}
							class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
						>
							<option value="low">Low</option>
							<option value="medium">Medium</option>
							<option value="high">High</option>
							<option value="urgent">Urgent</option>
						</select>
					</div>
					<div>
						<label class="mb-1 block text-xs font-semibold text-slate-700" for="t-dl">
							Deadline
						</label>
						<input
							id="t-dl"
							type="date"
							bind:value={deadline}
							class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
						/>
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
									? 'border-blue-600 bg-blue-50 font-semibold text-blue-700'
									: 'border-slate-200 bg-slate-50 text-slate-600'}"
							>
								{m.name} ({m.role})
							</button>
						{/each}
					</div>
				</div>
				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="t-desc">
						Deskripsi
					</label>
					<textarea
						id="t-desc"
						rows="2"
						bind:value={description}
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
						class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
					>
						Simpan Tugas
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
