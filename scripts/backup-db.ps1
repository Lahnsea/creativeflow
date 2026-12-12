param(
  [string]$OutputDir = "backups"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $OutputDir)) {
  New-Item -ItemType Directory -Path $OutputDir | Out-Null
}

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupFile = Join-Path $OutputDir "creativeflow-$timestamp.sql"

Write-Host "Membuat backup database PostgreSQL ke $backupFile ..."
docker exec creativeflow-db pg_dump -U creativeflow -d creativeflow --clean --if-exists > $backupFile

if ($LASTEXITCODE -ne 0) {
  throw "Backup database gagal dengan exit code $LASTEXITCODE"
}

Write-Host "Backup selesai: $backupFile"
