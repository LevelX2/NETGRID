param(
  [int]$Port = 4891,
  [string]$SourceRepository,
  [string]$StudioRoot,
  [string]$WorkspaceRoot,
  [switch]$Development,
  [switch]$Lan,
  [string]$LanAddress,
  [switch]$Background,
  [switch]$OpenBrowser
)
$ErrorActionPreference = 'Stop'
$studioProject = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if ([string]::IsNullOrWhiteSpace($StudioRoot)) {
  $StudioRoot = if ($Development) { Join-Path $studioProject 'studio/cache/development' } else { Join-Path $studioProject 'studio' }
}
$studioHome = [IO.Path]::GetFullPath($StudioRoot)
$studioRepository = if ($Development) { $studioProject } else { Join-Path $studioHome 'runtime/active' }
if ($Development -and $Port -eq 4891) { throw 'Studioentwicklung verwendet einen eigenen Testport, beispielsweise 4893.' }
if (-not $Development -and -not (Test-Path -LiteralPath (Join-Path $studioRepository 'studio-runtime.json'))) { throw 'Geprüfte Studiofassung fehlt. Zuerst scripts/deploy-set-design-studio.ps1 ausführen.' }
$defaultWorkspace = [string]::IsNullOrWhiteSpace($WorkspaceRoot)
if ($defaultWorkspace) {
  $WorkspaceRoot = if ($Development) { Join-Path $studioHome 'worktrees' } else { Join-Path $HOME '.codex/worktrees' }
}
$studioWorkspaces = [IO.Path]::GetFullPath($WorkspaceRoot)
if ([string]::IsNullOrWhiteSpace($SourceRepository)) {
  $SourceRepository = if ($Development) { $studioProject } elseif ($defaultWorkspace) { Join-Path $studioWorkspaces 'studio-production/NETGRID' } else { Join-Path $studioWorkspaces 'studio-production' }
}
if (-not (Test-Path -LiteralPath $SourceRepository -PathType Container)) {
  throw "Gemeinsamer Produktionsworktree fehlt: $SourceRepository"
}
$studioSource = (Resolve-Path -LiteralPath $SourceRepository).Path
if ($Port -lt 1024 -or $Port -gt 65535 -or $Port -in @(3100,8787)) { throw 'Freier Studioport erforderlich; 3100 und 8787 bleiben NETGRID vorbehalten.' }
$studioListener = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue
if ($studioListener) { throw "Port $Port ist bereits belegt. Vorhandene Prozesse werden nicht beendet." }
$studioPackage = Join-Path $studioRepository 'studio/app'
if (-not (Test-Path -LiteralPath (Join-Path $studioPackage 'node_modules/@openai/codex-sdk'))) { throw "Abhängigkeiten fehlen. Im Verzeichnis $studioPackage zuerst npm ci --ignore-scripts --workspaces=false ausführen." }
$studioRuntime = Join-Path $studioHome 'data'
New-Item -ItemType Directory -Force -Path $studioRuntime | Out-Null
$studioLogs = Join-Path $studioHome 'logs'
New-Item -ItemType Directory -Force -Path $studioLogs | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $studioHome 'runtime') | Out-Null
$studioDatabase = Join-Path $studioRuntime 'studio.sqlite'
$studioEntry = Join-Path $studioPackage 'src/cli.ts'
$studioNode = (Get-Command node -ErrorAction Stop).Source
$studioArgs = @($studioEntry,'serve','--source-repository',$studioSource,'--studio-root',$studioHome,'--database',$studioDatabase,'--workspace-root',$studioWorkspaces,'--port',"$Port")
$studioLanEnabled = $Lan -or -not [string]::IsNullOrWhiteSpace($LanAddress)
$studioLanUrl = $null
if ($studioLanEnabled) {
  $studioPrivateInterfaces = @(Get-NetConnectionProfile | Where-Object { $_.NetworkCategory.ToString() -eq 'Private' } | Select-Object -ExpandProperty InterfaceIndex)
  $studioCandidates = @(Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
    $_.AddressState -eq 'Preferred' -and $_.InterfaceIndex -in $studioPrivateInterfaces -and
    ($_.IPAddress -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)') -and
    ($_.PrefixLength -ge 8 -and $_.PrefixLength -le 30) -and
    ([string]::IsNullOrWhiteSpace($LanAddress) -or $_.IPAddress -eq $LanAddress)
  })
  if ($studioCandidates.Count -ne 1) { throw 'Genau eine aktive private LAN-Adresse erforderlich. Bei mehreren Adaptern -LanAddress mit der gewünschten tatsächlichen Adresse angeben.' }
  $studioLanAddress = $studioCandidates[0].IPAddress
  $studioLanPrefix = $studioCandidates[0].PrefixLength
  $studioArgs += @('--lan-address',$studioLanAddress,'--lan-prefix-length',"$studioLanPrefix")
  $studioLanUrl = "http://${studioLanAddress}:$Port"
}
$studioBrowserUrl = if ($studioLanEnabled) { $studioLanUrl } else { "http://localhost:$Port" }
if ($Background) {
  $studioQuotedArgs = $studioArgs | ForEach-Object { '"' + $_ + '"' }
  $studioProcess = Start-Process -FilePath $studioNode -ArgumentList $studioQuotedArgs -WorkingDirectory $studioRepository -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $studioLogs 'controller.log') -RedirectStandardError (Join-Path $studioLogs 'controller-error.log')
  $studioRecord = @{ pid=$studioProcess.Id; repository=$studioRepository; studioRoot=$studioHome; sourceRepository=$studioSource; workspaceRoot=$studioWorkspaces; port=$Port; database=$studioDatabase; startedAt=[DateTimeOffset]::Now.ToString('o'); lanAddress=$studioLanAddress; lanPrefixLength=$studioLanPrefix; lanUrl=$studioLanUrl }
  $studioRecord | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $studioHome 'runtime/process.json') -Encoding utf8
  $studioReady=$false
  for($studioAttempt=0;$studioAttempt -lt 40;$studioAttempt++) {
    if($studioProcess.HasExited){throw "Studiostart fehlgeschlagen. Diagnose: $(Join-Path $studioLogs 'controller-error.log')"}
    try { $studioResponse=Invoke-WebRequest -Uri "http://localhost:$Port/" -UseBasicParsing; if($studioResponse.StatusCode -eq 200){$studioReady=$true;break} } catch [System.Net.Http.HttpRequestException] { Start-Sleep -Milliseconds 250 }
  }
  if(-not $studioReady){throw 'Der eigene Studioprozess hat noch keine erfolgreiche Bereitschaftsmeldung geliefert. Prozessstand und Diagnose prüfen.'}
  Write-Output "NETGRID Designstudio: http://localhost:$Port (PID $($studioProcess.Id))"
  if ($studioLanEnabled) { Write-Output "Im privaten Heimnetz: $studioLanUrl" }
  if($OpenBrowser){Start-Process -FilePath 'firefox.exe' -ArgumentList $studioBrowserUrl}
} else {
  Write-Output "NETGRID Designstudio: http://localhost:$Port"
  if ($studioLanEnabled) { Write-Output "Im privaten Heimnetz: $studioLanUrl" }
  & $studioNode @studioArgs
  if($LASTEXITCODE -ne 0){throw "Studio beendet mit Exitcode $LASTEXITCODE."}
}
