$ErrorActionPreference = "Stop"

Write-Host "Menerapkan PostgreSQL Row-Level Security (RLS) policies..."
Get-Content -Raw "packages/database/rls.sql" | docker exec -i creativeflow-db psql -U creativeflow -d creativeflow

if ($LASTEXITCODE -ne 0) {
  throw "Gagal menerapkan RLS policies (exit code $LASTEXITCODE)"
}

Write-Host "RLS policies berhasil diterapkan."
