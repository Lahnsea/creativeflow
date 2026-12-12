<script lang="ts">
	import { goto } from '$app/navigation';
	import { authApi, orgApi } from '#lib/api/v1';
	import { themeState } from '#lib/stores/theme.svelte';

	let email = $state('');
	let password = $state('');
	let loading = $state(false);
	let errorMsg = $state('');

	async function handleLogin(e: Event) {
		e.preventDefault();
		loading = true;
		errorMsg = '';
		try {
			await authApi.signIn(email, password);
			const orgs = await orgApi.list();
			if (orgs.length > 0) {
				goto(`/${orgs[0].slug}/dashboard`);
			} else {
				goto('/onboarding');
			}
		} catch (err: any) {
			errorMsg = err.message ?? 'Login gagal';
		} finally {
			loading = false;
		}
	}
</script>

<div class="relative grid min-h-screen bg-slate-50 text-slate-900 lg:grid-cols-2">
	<!-- Theme Toggle -->
	<button
		type="button"
		onclick={() => themeState.toggle()}
		class="fixed top-4 right-4 z-20 rounded-lg border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs backdrop-blur-xs transition hover:bg-slate-50"
	>
		{themeState.current === 'dark' ? '☀️ Terang' : '🌙 Gelap'}
	</button>

	<!-- Left Editorial Brand Panel (Desktop) -->
	<div
		class="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-12 text-white lg:flex"
	>
		<div
			class="pointer-events-none absolute inset-0 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:24px_24px] opacity-15"
		></div>

		<div class="relative z-10">
			<span
				class="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-200"
			>
				<span class="h-1.5 w-1.5 rounded-full bg-blue-400"></span>
				Creative Production Platform
			</span>
			<h2 class="mt-6 text-3xl leading-tight font-bold tracking-tight">
				Satu workspace terstruktur dari ide hingga konten tayang.
			</h2>
			<p class="mt-3 max-w-md text-sm leading-relaxed text-slate-300">
				Rencanakan kampanye, impor content planner dari Excel, pantau progres Kanban, dan lakukan QC
				video tim dalam satu platform multi-tenant.
			</p>
		</div>

		<!-- Subtle Pipeline Preview Card -->
		<div class="relative z-10 space-y-4">
			<div class="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md">
				<div class="flex items-center justify-between text-xs text-slate-300">
					<span class="font-semibold text-white">Alur Produksi Terintegrasi</span>
					<span class="font-mono text-blue-300">9 Stages</span>
				</div>
				<div class="mt-3 flex flex-wrap gap-2">
					{#each ['BRIEF', 'SCRIPTING', 'PRODUCTION', 'EDITING', 'IN_REVIEW', 'APPROVED', 'PUBLISHED'] as st}
						<span
							class="rounded-md border border-white/10 bg-white/10 px-2 py-1 font-mono text-[10px] font-semibold text-blue-100"
						>
							{st}
						</span>
					{/each}
				</div>
			</div>

			<div class="grid grid-cols-3 gap-3 text-xs text-slate-300">
				<div class="rounded-xl border border-white/10 bg-white/5 p-3">
					<p class="font-semibold text-white">Content Planner</p>
					<p class="mt-0.5 text-[11px] text-slate-400">Impor langsung dari Excel</p>
				</div>
				<div class="rounded-xl border border-white/10 bg-white/5 p-3">
					<p class="font-semibold text-white">Media & QC</p>
					<p class="mt-0.5 text-[11px] text-slate-400">Versi & link Google Drive</p>
				</div>
				<div class="rounded-xl border border-white/10 bg-white/5 p-3">
					<p class="font-semibold text-white">Multi-Company</p>
					<p class="mt-0.5 text-[11px] text-slate-400">Isolasi data & approval</p>
				</div>
			</div>
		</div>
	</div>

	<!-- Right Login Form Panel -->
	<div
		class="flex items-center justify-center bg-slate-50 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:22px_22px] px-4 py-12"
	>
		<div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
			<div class="mb-6">
				<img
					src="/logo.svg"
					alt="CreativeFlow"
					class="h-10 w-auto rounded-lg object-contain dark:bg-white dark:px-2"
				/>
				<h1 class="mt-4 text-xl font-bold tracking-tight text-slate-900">Masuk ke Workspace</h1>
				<p class="mt-1 text-xs text-slate-500">
					Gunakan akun Anda untuk mengakses dashboard produksi tim.
				</p>
			</div>

			{#if errorMsg}
				<div class="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
					{errorMsg}
				</div>
			{/if}

			<form onsubmit={handleLogin} class="space-y-4">
				<div>
					<label class="mb-1.5 block text-xs font-semibold text-slate-700" for="email">Email</label>
					<input
						id="email"
						type="email"
						bind:value={email}
						required
						placeholder="nama@perusahaan.co.id"
						class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
					/>
				</div>

				<div>
					<label class="mb-1.5 block text-xs font-semibold text-slate-700" for="password">
						Password
					</label>
					<input
						id="password"
						type="password"
						bind:value={password}
						required
						placeholder="••••••••"
						class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
					/>
				</div>

				<button
					type="submit"
					disabled={loading}
					class="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
				>
					{loading ? 'Memproses...' : 'Masuk ke Workspace'}
				</button>
			</form>

			<p class="mt-6 text-center text-xs text-slate-500">
				Belum punya akun?
				<a href="/register" class="font-semibold text-blue-600 hover:text-blue-700">
					Daftar gratis
				</a>
			</p>
		</div>
	</div>
</div>
