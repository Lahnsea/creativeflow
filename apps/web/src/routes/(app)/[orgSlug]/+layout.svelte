<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { authApi, tenantApi } from '#lib/api/v1';
	import { tenantState } from '#lib/stores/org.svelte';
	import { themeState } from '#lib/stores/theme.svelte';

	let { children } = $props();
	let notifications = $state<any[]>([]);
	let showNotifications = $state(false);
	let mobileMenuOpen = $state(false);
	let showProfileModal = $state(false);
	let profileName = $state('');
	let profileImage = $state<string | null>(null);
	let savingProfile = $state(false);
	let profileError = $state('');

	function openProfileModal() {
		profileName = tenantState.user?.name ?? '';
		profileImage = tenantState.user?.image ?? null;
		profileError = '';
		showProfileModal = true;
	}

	function handleAvatarFile(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			const img = new Image();
			img.onload = () => {
				const max = 256;
				const scale = Math.min(max / img.width, max / img.height, 1);
				const canvas = document.createElement('canvas');
				canvas.width = Math.round(img.width * scale);
				canvas.height = Math.round(img.height * scale);
				const ctx = canvas.getContext('2d');
				if (ctx) {
					ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
					profileImage = canvas.toDataURL('image/jpeg', 0.85);
				}
			};
			if (typeof reader.result === 'string') {
				img.src = reader.result;
			}
		};
		reader.readAsDataURL(file);
	}

	async function saveProfile(e: Event) {
		e.preventDefault();
		savingProfile = true;
		profileError = '';
		try {
			const updated = await authApi.updateProfile({
				name: profileName,
				image: profileImage
			});
			tenantState.user = { ...tenantState.user, ...updated };
			showProfileModal = false;
		} catch (err: any) {
			profileError = err.message ?? 'Gagal menyimpan profil';
		} finally {
			savingProfile = false;
		}
	}

	const orgSlug = $derived(page.params.orgSlug ?? '');

	$effect(() => {
		const slug = orgSlug;
		if (!slug) return;
		(async () => {
			try {
				const me = await authApi.getMe();
				tenantState.user = me.user;
				const org = await tenantState.syncForSlug(slug);
				if (!org) {
					goto('/onboarding');
					return;
				}
				if (org.slug !== slug) {
					goto(`/${org.slug}/dashboard`);
					return;
				}
				notifications = await tenantApi.listNotifications(org.id);
			} catch {
				goto('/login');
			}
		})();
	});

	async function handleLogout() {
		await authApi.signOut();
		goto('/login');
	}

	function switchOrg(slug: string) {
		goto(`/${slug}/dashboard`);
	}

	async function markRead(id: string) {
		const orgId = tenantState.activeOrg?.id;
		if (!orgId) return;
		await tenantApi.markNotificationRead(orgId, id);
		notifications = notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
	}

	function getInitials(name: string | undefined) {
		if (!name) return 'CF';
		return name
			.split(' ')
			.map((p) => p[0])
			.slice(0, 2)
			.join('')
			.toUpperCase();
	}

	const navGroups = $derived([
		{
			title: 'Utama',
			items: [
				{
					label: 'Dashboard',
					href: `/${orgSlug}/dashboard`,
					icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6'
				}
			]
		},
		{
			title: '1. Perencanaan',
			items: [
				{
					label: 'Projects',
					href: `/${orgSlug}/projects`,
					icon: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z'
				},
				{
					label: 'Content Planner',
					href: `/${orgSlug}/planner`,
					icon: 'M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z'
				},
				{
					label: 'Content & Briefs',
					href: `/${orgSlug}/content`,
					icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z'
				},
				{
					label: 'Tasks',
					href: `/${orgSlug}/tasks`,
					icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4'
				}
			]
		},
		{
			title: '2. Produksi & Review',
			items: [
				{
					label: 'Production Kanban',
					href: `/${orgSlug}/production`,
					icon: 'M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2'
				},
				{
					label: 'Media & Versions',
					href: `/${orgSlug}/media`,
					icon: 'M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z'
				},
				{
					label: 'Reviews',
					href: `/${orgSlug}/reviews`,
					icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z'
				}
			]
		},
		{
			title: '3. Publikasi & Tim',
			items: [
				{
					label: 'Content Calendar',
					href: `/${orgSlug}/calendar`,
					icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z'
				},
				{
					label: 'Settings',
					href: `/${orgSlug}/settings`,
					icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z'
				}
			]
		}
	]);

	const navItems = $derived(navGroups.flatMap((g) => g.items));

	const unreadCount = $derived(notifications.filter((n) => !n.isRead).length);
	const currentSection = $derived(
		navItems.find((n) => n.href === page.url.pathname)?.label ?? page.url.pathname.split('/').pop()
	);
</script>

<div class="flex min-h-screen bg-slate-50 text-slate-900">
	<!-- Mobile Drawer Overlay -->
	{#if mobileMenuOpen}
		<button
			type="button"
			aria-label="Tutup menu"
			onclick={() => (mobileMenuOpen = false)}
			class="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
		></button>
	{/if}

	<!-- Sidebar -->
	<aside
		class="fixed inset-y-0 left-0 z-50 flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 {mobileMenuOpen
			? 'translate-x-0'
			: '-translate-x-full'}"
	>
		<!-- Brand -->
		<div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
			<div class="flex items-center gap-3">
				<div
					class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs"
				>
					<svg
						class="h-5 w-5"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-width="2"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
						/>
					</svg>
				</div>
				<div class="min-w-0">
					<span class="block text-sm font-bold tracking-tight text-slate-900">CreativeFlow</span>
					<p class="truncate text-[11px] text-slate-500">Production SaaS</p>
				</div>
			</div>
		</div>

		<!-- Organization & Workspace Switcher -->
		<div class="space-y-2.5 border-b border-slate-200 p-3">
			<div>
				<label
					class="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase"
					for="org-switch"
				>
					Organisasi
				</label>
				<select
					id="org-switch"
					value={orgSlug}
					onchange={(e) => switchOrg(e.currentTarget.value)}
					class="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-600 focus:outline-none"
				>
					{#each tenantState.organizations as org}
						<option value={org.slug}>{org.name} ({org.role})</option>
					{/each}
				</select>
			</div>

			{#if tenantState.workspaces.length > 0}
				<div>
					<label
						class="mb-1 block text-[10px] font-semibold tracking-wider text-slate-400 uppercase"
						for="ws-switch"
					>
						Workspace
					</label>
					<select
						id="ws-switch"
						bind:value={tenantState.activeWorkspaceId}
						class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
					>
						{#each tenantState.workspaces as ws}
							<option value={ws.id}>{ws.name}</option>
						{/each}
					</select>
				</div>
			{/if}
		</div>

		<!-- Navigation -->
		<nav class="flex-1 space-y-4 overflow-y-auto px-3 py-4">
			{#each navGroups as group}
				<div>
					<p class="mb-1.5 px-3 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
						{group.title}
					</p>
					<div class="space-y-1">
						{#each group.items as item}
							{@const active = page.url.pathname === item.href}
							<a
								href={item.href}
								onclick={() => (mobileMenuOpen = false)}
								class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition {active
									? 'bg-blue-50 font-semibold text-blue-700'
									: 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'}"
							>
								<svg
									class="h-4 w-4 shrink-0 {active ? 'text-blue-600' : 'text-slate-400'}"
									fill="none"
									viewBox="0 0 24 24"
									stroke="currentColor"
									stroke-width="2"
								>
									<path stroke-linecap="round" stroke-linejoin="round" d={item.icon} />
								</svg>
								{item.label}
							</a>
						{/each}
					</div>
				</div>
			{/each}
		</nav>

		<!-- User Card -->
		{#if tenantState.user}
			<div class="border-t border-slate-200 p-3">
				<div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
					<div class="flex items-center gap-2.5">
						{#if tenantState.user.image}
							<img
								src={tenantState.user.image}
								alt={tenantState.user.name}
								class="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover"
							/>
						{:else}
							<div
								class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700"
							>
								{getInitials(tenantState.user.name)}
							</div>
						{/if}
						<div class="min-w-0 flex-1">
							<p class="truncate text-sm font-semibold text-slate-900">{tenantState.user.name}</p>
							<p class="truncate text-[11px] text-slate-500">{tenantState.user.email}</p>
						</div>
					</div>
					{#if tenantState.activeOrg}
						<div class="mt-2.5 flex items-center justify-between gap-2">
							<span
								class="inline-block rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-blue-700 uppercase"
							>
								{tenantState.activeOrg.role}
							</span>
							<div class="flex items-center gap-2.5">
								<button
									type="button"
									onclick={openProfileModal}
									class="text-xs font-medium text-blue-600 transition hover:underline"
								>
									Edit
								</button>
								<button
									type="button"
									onclick={handleLogout}
									class="text-xs font-medium text-slate-500 transition hover:text-rose-600"
								>
									Keluar
								</button>
							</div>
						</div>
					{/if}
				</div>
			</div>
		{/if}
	</aside>

	<!-- Main Content -->
	<div class="flex min-w-0 flex-1 flex-col">
		<header
			class="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md lg:px-8"
		>
			<div class="flex items-center gap-3 text-sm">
				<button
					type="button"
					onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
					class="rounded-lg border border-slate-200 p-1.5 text-slate-600 lg:hidden"
					aria-label="Menu"
				>
					<svg
						class="h-5 w-5"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-width="2"
					>
						<path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
					</svg>
				</button>
				<div class="flex items-center gap-2">
					<span class="hidden text-slate-400 sm:inline">
						{tenantState.activeOrg?.name ?? orgSlug}
					</span>
					<span class="hidden text-slate-300 sm:inline">/</span>
					<span class="font-semibold text-slate-900">{currentSection}</span>
				</div>
			</div>

			<div class="relative flex items-center gap-2.5">
				<button
					type="button"
					onclick={() => themeState.toggle()}
					class="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
					aria-label="Ganti tema gelap/terang"
					title={themeState.current === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
				>
					{#if themeState.current === 'dark'}
						<svg
							class="h-4 w-4 text-amber-400"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
							stroke-width="2"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
							/>
						</svg>
					{:else}
						<svg
							class="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
							stroke-width="2"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
							/>
						</svg>
					{/if}
				</button>

				<a
					href="/onboarding"
					class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
				>
					+ Organisasi
				</a>

				<button
					type="button"
					onclick={() => (showNotifications = !showNotifications)}
					class="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 shadow-2xs transition hover:bg-slate-50"
					aria-label="Notifikasi"
				>
					<svg
						class="h-4 w-4"
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-width="2"
					>
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
						/>
					</svg>
					{#if unreadCount > 0}
						<span
							class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white"
						>
							{unreadCount}
						</span>
					{/if}
				</button>

				{#if showNotifications}
					<div
						class="absolute top-12 right-0 z-30 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
					>
						<div class="mb-2 flex items-center justify-between">
							<p class="text-xs font-semibold tracking-wider text-slate-500 uppercase">
								Notifikasi
							</p>
							<span class="text-[11px] text-slate-400">{unreadCount} belum dibaca</span>
						</div>
						{#if notifications.length === 0}
							<p class="py-6 text-center text-xs text-slate-400">Belum ada notifikasi.</p>
						{:else}
							<div class="max-h-64 space-y-2 overflow-y-auto">
								{#each notifications as notif}
									<div
										class="rounded-lg border p-2.5 text-xs {notif.isRead
											? 'border-slate-100 bg-white'
											: 'border-blue-100 bg-blue-50/50'}"
									>
										<div class="flex items-start justify-between gap-2">
											<p class="font-semibold text-slate-900">{notif.title}</p>
											{#if !notif.isRead}
												<button
													type="button"
													onclick={() => markRead(notif.id)}
													class="shrink-0 text-[10px] font-semibold text-blue-600 hover:underline"
												>
													Tandai baca
												</button>
											{/if}
										</div>
										<p class="mt-0.5 text-slate-600">{notif.message}</p>
									</div>
								{/each}
							</div>
						{/if}
					</div>
				{/if}
			</div>
		</header>

		<main class="flex-1 overflow-y-auto p-5 lg:p-8">
			<div class="mx-auto max-w-6xl">
				{@render children()}
			</div>
		</main>
	</div>
</div>

<!-- Modal Edit Profil -->
{#if showProfileModal}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
	>
		<div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
			<div class="mb-4 flex items-center justify-between">
				<h2 class="text-lg font-semibold text-slate-900">Edit Profil</h2>
				<button
					type="button"
					onclick={() => (showProfileModal = false)}
					class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
				>
					✕
				</button>
			</div>

			{#if profileError}
				<div class="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
					{profileError}
				</div>
			{/if}

			<form onsubmit={saveProfile} class="space-y-4">
				<div class="flex items-center gap-4">
					{#if profileImage}
						<img
							src={profileImage}
							alt="Preview Avatar"
							class="h-16 w-16 shrink-0 rounded-full border border-slate-200 object-cover"
						/>
					{:else}
						<div
							class="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-blue-100 text-base font-bold text-blue-700"
						>
							{getInitials(profileName)}
						</div>
					{/if}
					<div class="flex-1 space-y-1.5">
						<label class="block text-xs font-semibold text-slate-700" for="prof-file">
							Foto Profil
						</label>
						<input
							id="prof-file"
							type="file"
							accept="image/*"
							onchange={handleAvatarFile}
							class="w-full text-xs text-slate-500 file:mr-2 file:rounded-md file:border-0 file:bg-blue-50 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-blue-700"
						/>
						{#if profileImage}
							<button
								type="button"
								onclick={() => (profileImage = null)}
								class="text-[11px] font-medium text-rose-600 hover:underline"
							>
								Hapus Foto
							</button>
						{/if}
					</div>
				</div>

				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="prof-name">
						Nama Lengkap
					</label>
					<input
						id="prof-name"
						type="text"
						bind:value={profileName}
						minlength="2"
						required
						class="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
					/>
				</div>

				<div class="flex justify-end gap-2 border-t border-slate-100 pt-4">
					<button
						type="button"
						onclick={() => (showProfileModal = false)}
						class="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600"
					>
						Batal
					</button>
					<button
						type="submit"
						disabled={savingProfile}
						class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
					>
						{savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<!-- Modal Edit Profil -->
{#if showProfileModal}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
	>
		<div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
			<div class="mb-4 flex items-center justify-between">
				<h2 class="text-lg font-semibold text-slate-900">Edit Profil</h2>
				<button
					type="button"
					onclick={() => (showProfileModal = false)}
					class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
				>
					✕
				</button>
			</div>

			{#if profileError}
				<div class="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
					{profileError}
				</div>
			{/if}

			<form onsubmit={saveProfile} class="space-y-4">
				<div class="flex items-center gap-4">
					{#if profileImage}
						<img
							src={profileImage}
							alt="Preview Avatar"
							class="h-16 w-16 shrink-0 rounded-full border border-slate-200 object-cover"
						/>
					{:else}
						<div
							class="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-blue-100 text-base font-bold text-blue-700"
						>
							{getInitials(profileName)}
						</div>
					{/if}
					<div class="flex-1 space-y-1.5">
						<label class="block text-xs font-semibold text-slate-700" for="prof-file">
							Foto Profil
						</label>
						<input
							id="prof-file"
							type="file"
							accept="image/*"
							onchange={handleAvatarFile}
							class="w-full text-xs text-slate-500 file:mr-2 file:rounded-md file:border-0 file:bg-blue-50 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-blue-700"
						/>
						{#if profileImage}
							<button
								type="button"
								onclick={() => (profileImage = null)}
								class="text-[11px] font-medium text-rose-600 hover:underline"
							>
								Hapus Foto
							</button>
						{/if}
					</div>
				</div>

				<div>
					<label class="mb-1 block text-xs font-semibold text-slate-700" for="prof-name">
						Nama Lengkap
					</label>
					<input
						id="prof-name"
						type="text"
						bind:value={profileName}
						minlength="2"
						required
						class="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
					/>
				</div>

				<div class="flex justify-end gap-2 border-t border-slate-100 pt-4">
					<button
						type="button"
						onclick={() => (showProfileModal = false)}
						class="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600"
					>
						Batal
					</button>
					<button
						type="submit"
						disabled={savingProfile}
						class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
					>
						{savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
