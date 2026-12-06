param(
  [string]$SourceRepository,
  [string]$StudioRoot,
  [string]$RoleRepository
)
$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($SourceRepository)) { $SourceRepository = Join-Path $PSScriptRoot '..' }
$source = (Resolve-Path -LiteralPath $SourceRepository).Path
if ([string]::IsNullOrWhiteSpace($RoleRepository)) { $RoleRepository = $source }
$roles = (Resolve-Path -LiteralPath $RoleRepository).Path
if ([string]::IsNullOrWhiteSpace($StudioRoot)) { $StudioRoot = Join-Path $source 'studio' }
$homeDirectory = [IO.Path]::GetFullPath($StudioRoot)
$runtimeDirectory = Join-Path $homeDirectory 'runtime'
New-Item -ItemType Directory -Force -Path $runtimeDirectory | Out-Null
$processRecord = Join-Path $runtimeDirectory 'process.json'
if (Test-Path -LiteralPath $processRecord) {
  $record = Get-Content -LiteralPath $processRecord -Raw | ConvertFrom-Json
  $activeProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$($record.pid)" -ErrorAction SilentlyContinue
  if ($activeProcess -and $activeProcess.CommandLine -like "*$runtimeDirectory*") { throw 'Studio vor der Bereitstellung kontrolliert anhalten.' }
}
$staging = [IO.Path]::GetFullPath((Join-Path $runtimeDirectory ('preparing-' + [guid]::NewGuid().ToString('N'))))
if ([IO.Path]::GetDirectoryName($staging) -ne [IO.Path]::GetFullPath($runtimeDirectory)) { throw 'Ungültiges Bereitstellungsziel' }
$app = Join-Path $staging 'studio/app'
New-Item -ItemType Directory -Force -Path $app | Out-Null
try {
  foreach ($name in @('package.json','package-lock.json','src','web','scripts')) {
    Copy-Item -LiteralPath (Join-Path $source "studio/app/$name") -Destination $app -Recurse -ErrorAction Stop
  }
  foreach ($role in Get-ChildItem -LiteralPath (Join-Path $roles '.codex/agents') -Filter 'netgrid-set-*.toml' -File) {
    $target = Join-Path $staging '.codex/agents'
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Copy-Item -LiteralPath $role.FullName -Destination $target
  }
  foreach ($skill in Get-ChildItem -LiteralPath (Join-Path $roles '.agents/skills') -Filter 'netgrid-set-*' -Directory) {
    $target = Join-Path $staging '.agents/skills'
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Copy-Item -LiteralPath $skill.FullName -Destination $target -Recurse
  }
  & npm --prefix $app ci --ignore-scripts --workspaces=false --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { throw 'Gebundene Studioabhängigkeiten konnten nicht bereitgestellt werden.' }
  $entries = @(Get-ChildItem -LiteralPath $staging -File -Recurse | Where-Object { $_.FullName -notmatch '[\\/]node_modules[\\/]' } | Sort-Object FullName | ForEach-Object {
    @{ path=[IO.Path]::GetRelativePath($staging,$_.FullName).Replace([char]92,[char]47); sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant() }
  })
  $sourceCommit = & git -C $source rev-parse HEAD
  if ($LASTEXITCODE -ne 0) { throw 'Quellrevision der Studiofassung fehlt.' }
  @{ schemaVersion=1; createdAt=[DateTimeOffset]::Now.ToString('o'); sourceRepository=$source; sourceCommit=$sourceCommit; roleRepository=$roles; files=$entries } | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $staging 'studio-runtime.json') -Encoding utf8
  $active = Join-Path $runtimeDirectory 'active'
  if (Test-Path -LiteralPath $active) {
    $previous = Join-Path $runtimeDirectory ('previous-' + [guid]::NewGuid().ToString('N'))
    Move-Item -LiteralPath $active -Destination $previous
    Write-Output "Vorherige Programmfassung bis zur Startprüfung erhalten: $previous"
  }
  Move-Item -LiteralPath $staging -Destination $active
  Write-Output "Studiofassung bereitgestellt: $active"
} catch {
  if (Test-Path -LiteralPath $staging) { Write-Output "Nicht aktivierte Bereitstellung zur Diagnose erhalten: $staging" }
  throw
}
