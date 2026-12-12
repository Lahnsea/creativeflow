# CreativeFlow

**CreativeFlow** adalah platform **Multi-Tenant Creative Production SaaS** untuk mengelola seluruh alur produksi konten digital bagi agensi, production house, maupun tim marketing internal.

---

## Fitur Utama

- **Multi-Tenant & Autentikasi (Better Auth):**
  - Registrasi, login, session management, dan rate limiting pada `/api/auth/*`.
  - Onboarding dua jalur: **Buat Perusahaan Baru (Owner)** atau **Ajukan Gabung ke Perusahaan (User)** dengan persetujuan Owner/Admin di menu Settings.
  - Organization & Workspace Switcher serta RBAC granular 6 role (`owner`, `admin`, `manager`, `reviewer`, `creator`, `editor`), **Branding Perusahaan**, **Custom Workflow Stages**, dan **Audit Log**.
- **Dashboard Analitik:** Ringkasan metrik real-time dari database, distribusi pipeline produksi, proporsi platform, deadline terdekat, dan aktivitas terbaru.
- **Projects & Content Planner (Import Excel):**
  - Manajemen proyek (pencarian, filter status, arsip, pagination, serta **Anggota Proyek**).
  - **Content Planner** dengan template Excel (`.xlsx`) dan import massal dari `.xlsx` / `.xls` / `.csv`.
- **Content & Briefs:** Pengelolaan brief kreatif (buat, edit, hapus, platform, tipe konten, target audience, script, storyboard, durasi, CTA) lengkap dengan *Slide-Over Inspector* dan riwayat perpindahan stage.
- **Tasks & Production Kanban (9 Tahap):**
  - Penugasan multi-assignee, prioritas, deadline, **Subtasks**, dan **Task Dependencies**.
  - Alur produksi terkontrol: `BRIEF` → `SCRIPTING` → `PRODUCTION` → `EDITING` → `IN_REVIEW` → `REVISION` → `APPROVED` → `SCHEDULED` → `PUBLISHED`.
- **Media Versioning & QC Reviews:**
  - Setiap unggahan tersimpan sebagai versi terpisah (`v1`, `v2`, dst.) dengan dukungan **S3 SigV4 Presigned URL** (`PUT`/`GET`) maupun **Link Google Drive QC**.
  - Review & approval mengacu pada versi media spesifik disertai komentar.
- **Content Calendar & Reporting:** Penjadwalan publikasi per platform, ringkasan statistik, dan export laporan CSV.
- **Personalisasi:** Edit profil (foto & nama) serta dukungan **Light / Dark Mode**.

---

## Tech Stack

- **Frontend:** SvelteKit, TypeScript, Tailwind CSS, SheetJS (`xlsx`)
- **Backend:** Hono, Bun Runtime, Zod Validation, Better Auth
- **Database:** PostgreSQL, Drizzle ORM, Drizzle Kit
- **Testing:** Vitest, Playwright
- **Infrastructure:** Docker Compose (PostgreSQL, MinIO S3, API & Web)

---

## Struktur Monorepo

```text
creativeflow/
├── apps/
│   ├── api/            # Hono REST API (/api/v1 & /api/auth)
│   └── web/            # SvelteKit frontend
├── docker/             # Dockerfile untuk API & Web
├── packages/
│   ├── config/         # Typed app configuration
│   ├── database/       # Drizzle ORM schema, client & migrations
│   └── shared/         # Shared constants & TypeScript types
├── docs/
│   └── ERD.md          # Mermaid Entity Relationship Diagram
├── scripts/            # Backup & restore database PostgreSQL
├── tests/              # Vitest unit/API tests & Playwright E2E
├── docker-compose.yml
└── .env.example
```

---

## Cara Menjalankan di Lokal

1. **Salin file environment:**
   ```powershell
   Copy-Item .env.example .env
   ```

2. **Install dependencies:**
   ```powershell
   bun install
   ```

3. **Jalankan PostgreSQL & MinIO S3 (via Docker):**
   ```powershell
   docker compose up -d
   ```
   *(Opsional untuk menjalankan seluruh stack termasuk container API & Web: `docker compose --profile full up -d --build`)*

4. **Terapkan migrasi database:**
   ```powershell
   bun run db:migrate
   ```

5. **Jalankan Backend API & Frontend Web (di dua terminal terpisah):**
   ```powershell
   bun run dev:api
   bun run dev:web
   ```
   - Web App: `http://localhost:5173`
   - API Health: `http://localhost:3000/api/v1/health`
   - MinIO Console: `http://localhost:9001` (`minioadmin` / `minioadmin`)

---

## Backup, Restore & Row-Level Security (RLS)

```powershell
# Terapkan policy PostgreSQL Row-Level Security (RLS)
.\scripts\apply-rls.ps1

# Backup PostgreSQL ke folder backups/
.\scripts\backup-db.ps1

# Restore PostgreSQL dari file backup
.\scripts\restore-db.ps1 -BackupFile backups\creativeflow-YYYYMMDD-HHMMSS.sql
```

---

## Testing & Verifikasi

```powershell
# Unit & API security tests (Vitest)
bun run test

# End-to-end tests (Playwright, pastikan web server berjalan)
bun run test:e2e

# Typecheck & lint
bun --cwd apps/api typecheck
npm --prefix apps/web run check
npm --prefix apps/web run lint
```
