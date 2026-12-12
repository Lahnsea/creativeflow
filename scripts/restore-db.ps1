param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
  throw "File backup tidak ditemukan: $BackupFile"
}

Write-Host "Merestore database PostgreSQL dari $BackupFile ..."
Get-Content -Raw $BackupFile | docker exec -i creativeflow-db psql -U creativeflow -d creativeflow

if ($LASTEXITCODE -ne 0) {
  throw "Restore database gagal dengan exit code $LASTEXITCODE"
}

Write-Host "Restore database selesai."
