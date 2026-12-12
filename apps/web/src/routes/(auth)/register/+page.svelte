<script lang="ts">
	import { goto } from '$app/navigation';
	import { authApi } from '#lib/api/v1';
	import { themeState } from '#lib/stores/theme.svelte';

	let name = $state('');
	let email = $state('');
	let password = $state('');
	let loading = $state(false);
	let errorMsg = $state('');

	async function handleRegister(e: Event) {
		e.preventDefault();
		loading = true;
		errorMsg = '';
		try {
			await authApi.signUp(name, email, password);
			goto('/onboarding');
		} catch (err: any) {
			errorMsg = err.message ?? 'Pendaftaran gagal';
		} finally {
			loading = false;
		}
	}
</script>

<div class="relative grid min-h-screen bg-slate-50 text-slate-900 lg:grid-cols-2">
	<button
		type="button"
		onclick={() => themeState.toggle()}
		class="fixed top-4 right-4 z-20 rounded-lg border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs backdrop-blur-xs transition hover:bg-slate-50"
	>
		{themeState.current === 'dark' ? '☀️ Terang' : '🌙 Gelap'}
	</button>

	<!-- Left Editorial Brand Panel -->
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
				Mulai dalam 1 Menit
			</span>
			<h2 class="mt-6 text-3xl leading-tight font-bold tracking-tight">
				Bangun tim produksi konten yang rapi dan terukur.
			</h2>
			<p class="mt-3 max-w-md text-sm leading-relaxed text-slate-300">
				Setelah mendaftar, Anda dapat memilih untuk bergabung ke perusahaan yang sudah ada sebagai
				User atau membuat workspace perusahaan baru sebagai Owner.
			</p>
		</div>

		<div
			class="relative z-10 rounded-2xl border border-white/10 bg-white/5 p-5 text-xs text-slate-300 backdrop-blur-md"
		>
			<p class="font-semibold text-white">2 Pilihan Masuk Setelah Daftar:</p>
			<div class="mt-3 grid grid-cols-2 gap-3">
				<div class="rounded-xl border border-white/10 bg-white/5 p-3">
					<p class="font-semibold text-blue-200">Gabung Perusahaan</p>
					<p class="mt-1 text-[11px] text-slate-400">
						Ajukan diri sebagai User & tunggu persetujuan Owner.
					</p>
				</div>
				<div class="rounded-xl border border-white/10 bg-white/5 p-3">
					<p class="font-semibold text-emerald-200">Buat Perusahaan Baru</p>
					<p class="mt-1 text-[11px] text-slate-400">
						Kelola agensi, proyek, dan tim sebagai Owner.
					</p>
				</div>
			</div>
		</div>
	</div>

	<!-- Right Form Panel -->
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
				<h1 class="mt-4 text-xl font-bold tracking-tight text-slate-900">Buat Akun CreativeFlow</h1>
				<p class="mt-1 text-xs text-slate-500">
					Mulai kelola produksi konten digital tim atau agensi Anda.
				</p>
			</div>

			{#if errorMsg}
				<div class="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
					{errorMsg}
				</div>
			{/if}

			<form onsubmit={handleRegister} class="space-y-4">
				<div>
					<label class="mb-1.5 block text-xs font-semibold text-slate-700" for="reg-name">
						Nama Lengkap
					</label>
					<input
						id="reg-name"
						type="text"
						bind:value={name}
						required
						placeholder="Nama Lengkap"
						class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
					/>
				</div>

				<div>
					<label class="mb-1.5 block text-xs font-semibold text-slate-700" for="reg-email">
						Email
					</label>
					<input
						id="reg-email"
						type="email"
						bind:value={email}
						required
						placeholder="nama@perusahaan.co.id"
						class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
					/>
				</div>

				<div>
					<label class="mb-1.5 block text-xs font-semibold text-slate-700" for="reg-password">
						Password
					</label>
					<input
						id="reg-password"
						type="password"
						bind:value={password}
						minlength="8"
						required
						placeholder="Minimal 8 karakter"
						class="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
					/>
				</div>

				<button
					type="submit"
					disabled={loading}
					class="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
				>
					{loading ? 'Mendaftarkan...' : 'Daftar Sekarang'}
				</button>
			</form>

			<p class="mt-6 text-center text-xs text-slate-500">
				Sudah punya akun?
				<a href="/login" class="font-semibold text-blue-600 hover:text-blue-700">Masuk</a>
			</p>
		</div>
	</div>
</div>
