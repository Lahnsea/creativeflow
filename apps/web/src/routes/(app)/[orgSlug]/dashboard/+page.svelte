<script lang="ts">
	import { page } from '$app/state';
	import { PLATFORMS, WORKFLOW_STAGES } from '@creativeflow/shared';
	import { tenantApi } from '#lib/api/v1';
	import { tenantState } from '#lib/stores/org.svelte';

	let overview = $state<any>(null);
	let contents = $state<any[]>([]);
	let error = $state('');

	const orgSlug = $derived(page.params.orgSlug ?? '');

	$effect(() => {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		(async () => {
			try {
				const [ov, ct] = await Promise.all([
					tenantApi.dashboard(orgId),
					tenantApi.listContent(orgId)
				]);
				overview = ov;
				contents = ct;
			} catch (err: any) {
				error = err.message;
			}
		})();
	});

	const stageCounts = $derived(
		WORKFLOW_STAGES.map((stage) => ({
			stage,
			count: contents.filter((c) => c.stage === stage).length
		})).filter((s) => s.count > 0)
	);

	const platformCounts = $derived(
		PLATFORMS.map((platform) => {
			const count = contents.filter((c) => c.platform === platform).length;
			const pct = contents.length > 0 ? Math.round((count / contents.length) * 100) : 0;
			return { platform, count, pct };
		})
	);

	function stageColor(stage: string) {
		if (stage === 'PUBLISHED' || stage === 'APPROVED') return 'bg-emerald-500';
		if (stage === 'REVISION') return 'bg-rose-500';
		if (stage === 'IN_REVIEW' || stage === 'SCHEDULED') return 'bg-amber-500';
		return 'bg-blue-500';
	}
</script>

<div class="space-y-6">
	<!-- Header Banner -->
	<div
		class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-gradient-to-r from-white via-white to-blue-50/70 p-6 shadow-xs"
	>
		<div>
			<span
				class="inline-block rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-blue-700 uppercase"
			>
				{tenantState.activeOrg?.role ?? 'workspace'}
			</span>
			<h1 class="mt-2 text-2xl font-bold tracking-tight text-slate-900">
				{tenantState.activeOrg?.name ?? 'Dashboard'}
			</h1>
			<p class="mt-0.5 text-sm text-slate-500">
				Ringkasan operasional, pipeline produksi, dan distribusi platform.
			</p>
		</div>

		<div class="flex items-center gap-2">
			<a
				href="/{orgSlug}/planner"
				class="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50"
			>
				Content Planner
			</a>
			<a
				href="/{orgSlug}/production"
				class="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50"
			>
				Kanban
			</a>
			<a
				href="/{orgSlug}/projects"
				class="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-blue-700"
			>
				+ Proyek Baru
			</a>
		</div>
	</div>

	<!-- Minimalist Workflow Strip -->
	<div
		class="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-500"
	>
		<span class="font-semibold text-slate-700">Alur:</span>
		<a href="/{orgSlug}/projects" class="hover:text-blue-600">1. Proyek</a>
		<span>→</span>
		<a href="/{orgSlug}/content" class="hover:text-blue-600">2. Brief</a>
		<span>→</span>
		<a href="/{orgSlug}/tasks" class="hover:text-blue-600">3. Tugas</a>
		<span>→</span>
		<a href="/{orgSlug}/production" class="hover:text-blue-600">4. Kanban</a>
		<span>→</span>
		<a href="/{orgSlug}/media" class="hover:text-blue-600">5. Media</a>
		<span>→</span>
		<a href="/{orgSlug}/reviews" class="hover:text-blue-600">6. Review</a>
		<span>→</span>
		<a href="/{orgSlug}/calendar" class="hover:text-blue-600">7. Publish</a>
	</div>

	{#if error}
		<div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
			{error}
		</div>
	{:else if !overview}
		<div class="grid grid-cols-2 gap-4 lg:grid-cols-5">
			{#each Array(5) as _}
				<div class="h-24 animate-pulse rounded-xl border border-slate-200 bg-white"></div>
			{/each}
		</div>
	{:else}
		<!-- Clean KPI Cards -->
		<div class="grid grid-cols-2 gap-4 lg:grid-cols-5">
			<div class="rounded-xl border border-slate-200 bg-white p-4">
				<p class="text-xs font-medium text-slate-500">Proyek Aktif</p>
				<p class="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
					{overview.metrics.activeProjects}
				</p>
			</div>
			<div class="rounded-xl border border-slate-200 bg-white p-4">
				<p class="text-xs font-medium text-slate-500">Total Konten</p>
				<p class="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
					{overview.metrics.totalContent}
				</p>
			</div>
			<div class="rounded-xl border border-slate-200 bg-white p-4">
				<p class="text-xs font-medium text-slate-500">Dalam Produksi</p>
				<p class="mt-2 text-2xl font-semibold text-blue-600 tabular-nums">
					{overview.metrics.inProductionContent}
				</p>
			</div>
			<div class="rounded-xl border border-slate-200 bg-white p-4">
				<p class="text-xs font-medium text-slate-500">Tugas Aktif</p>
				<p class="mt-2 text-2xl font-semibold text-amber-600 tabular-nums">
					{overview.metrics.incompleteTasks}
				</p>
			</div>
			<div class="rounded-xl border border-slate-200 bg-white p-4">
				<p class="text-xs font-medium text-slate-500">Menunggu Review</p>
				<p class="mt-2 text-2xl font-semibold text-rose-600 tabular-nums">
					{overview.metrics.pendingReviews}
				</p>
			</div>
		</div>

		<!-- Analytics Row: Pipeline Distribution & Platform Mix -->
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
			<div class="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
				<div class="flex items-center justify-between">
					<div>
						<h2 class="text-sm font-semibold text-slate-900">Distribusi Pipeline Produksi</h2>
						<p class="text-xs text-slate-500">Sebaran konten pada setiap tahap workflow</p>
					</div>
					<span class="font-mono text-xs text-slate-500">{contents.length} item</span>
				</div>

				{#if contents.length === 0}
					<p class="py-8 text-center text-xs text-slate-400">Belum ada konten dalam pipeline.</p>
				{:else}
					<div class="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
						{#each stageCounts as item}
							<div
								class="{stageColor(item.stage)} transition-all"
								style="width: {(item.count / contents.length) * 100}%"
								title="{item.stage}: {item.count}"
							></div>
						{/each}
					</div>

					<div class="mt-4 flex flex-wrap gap-3">
						{#each stageCounts as item}
							<div
								class="flex items-center gap-1.5 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1 text-xs"
							>
								<span class="h-2 w-2 rounded-full {stageColor(item.stage)}"></span>
								<span class="font-mono font-medium text-slate-700">{item.stage}</span>
								<span class="font-semibold text-slate-900 tabular-nums">{item.count}</span>
							</div>
						{/each}
					</div>
				{/if}
			</div>

			<div class="rounded-xl border border-slate-200 bg-white p-5">
				<h2 class="text-sm font-semibold text-slate-900">Distribusi Platform</h2>
				<p class="text-xs text-slate-500">Proporsi konten per kanal publikasi</p>

				<div class="mt-4 space-y-3">
					{#each platformCounts as p}
						<div>
							<div class="mb-1 flex items-center justify-between text-xs">
								<span class="font-medium text-slate-700 uppercase">{p.platform}</span>
								<span class="text-slate-500 tabular-nums">{p.count} ({p.pct}%)</span>
							</div>
							<div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
								<div
									class="h-full rounded-full bg-blue-600 transition-all"
									style="width: {p.pct}%"
								></div>
							</div>
						</div>
					{/each}
				</div>
			</div>
		</div>

		<!-- Bottom 2 Columns -->
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
			<div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
				<div class="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
					<h2 class="text-sm font-semibold text-slate-900">Deadline Terdekat</h2>
					<a href="/{orgSlug}/content" class="text-xs font-medium text-blue-600 hover:underline">
						Semua →
					</a>
				</div>
				<div class="divide-y divide-slate-100">
					{#if overview.upcomingDeadlines.length === 0}
						<p class="px-5 py-8 text-center text-xs text-slate-400">
							Belum ada konten dengan deadline.
						</p>
					{:else}
						{#each overview.upcomingDeadlines as item}
							<div class="flex items-center justify-between px-5 py-3 text-sm hover:bg-slate-50">
								<div class="min-w-0">
									<p class="truncate font-medium text-slate-900">{item.title}</p>
									<p class="text-xs text-slate-400 uppercase">{item.platform} • {item.stage}</p>
								</div>
								<span class="shrink-0 font-mono text-xs text-slate-500">
									{item.deadline ? new Date(item.deadline).toLocaleDateString('id-ID') : '-'}
								</span>
							</div>
						{/each}
					{/if}
				</div>
			</div>

			<div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
				<div class="border-b border-slate-200 px-5 py-3.5">
					<h2 class="text-sm font-semibold text-slate-900">Aktivitas Terbaru</h2>
				</div>
				<div class="divide-y divide-slate-100">
					{#if overview.recentActivities.length === 0}
						<p class="px-5 py-8 text-center text-xs text-slate-400">
							Belum ada aktivitas tercatat.
						</p>
					{:else}
						{#each overview.recentActivities as act}
							<div class="flex items-center justify-between px-5 py-3 text-sm hover:bg-slate-50">
								<span class="font-mono text-xs text-slate-700">{act.action}</span>
								<span class="text-xs text-slate-400">
									{new Date(act.createdAt).toLocaleString('id-ID')}
								</span>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</div>
	{/if}
</div>
