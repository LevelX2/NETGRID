param(
  [int]$Port = 4891,
  [string]$SourceRepository,
  [switch]$Lan,
  [string]$LanAddress,
  [switch]$Background,
  [switch]$OpenBrowser
)
$ErrorActionPreference = 'Stop'
$studioRepository = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if ([string]::IsNullOrWhiteSpace($SourceRepository)) { $SourceRepository = $studioRepository }
$studioSource = (Resolve-Path -LiteralPath $SourceRepository).Path
if ($Port -lt 1024 -or $Port -gt 65535 -or $Port -in @(3100,8787)) { throw 'Freier Studioport erforderlich; 3100 und 8787 bleiben NETGRID vorbehalten.' }
$studioListener = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue
if ($studioListener) { throw "Port $Port ist bereits belegt. Vorhandene Prozesse werden nicht beendet." }
$studioPackage = Join-Path $studioRepository 'tools/set-design-studio'
if (-not (Test-Path -LiteralPath (Join-Path $studioPackage 'node_modules/@openai/codex-sdk'))) { throw "Abhängigkeiten fehlen. Im Verzeichnis $studioPackage zuerst npm ci --ignore-scripts --workspaces=false ausführen." }
$studioRuntime = Join-Path $studioRepository 'data/local/set-design-studio'
New-Item -ItemType Directory -Force -Path $studioRuntime | Out-Null
$studioDatabase = Join-Path $studioRuntime 'studio.sqlite'
$studioEntry = Join-Path $studioPackage 'src/cli.ts'
$studioNode = (Get-Command node -ErrorAction Stop).Source
$studioArgs = @($studioEntry,'serve','--source-repository',$studioSource,'--database',$studioDatabase,'--port',"$Port")
$studioLanEnabled = $Lan -or -not [string]::IsNullOrWhiteSpace($LanAddress)
$studioLanUrl = $null
$studioPairUrl = $null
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
  $studioKeyFile = Join-Path $studioRuntime 'lan-access.key'
  if (-not (Test-Path -LiteralPath $studioKeyFile)) {
    $studioKeyBytes = New-Object byte[] 32
    $studioRng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $studioRng.GetBytes($studioKeyBytes) } finally { $studioRng.Dispose() }
    $studioKey = [BitConverter]::ToString($studioKeyBytes).Replace('-','').ToLowerInvariant()
    $studioKeyStream = [IO.File]::Open($studioKeyFile, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
    try { $studioKeyOutput = [Text.Encoding]::UTF8.GetBytes($studioKey + [char]10); $studioKeyStream.Write($studioKeyOutput, 0, $studioKeyOutput.Length) } finally { $studioKeyStream.Dispose() }
  }
  $studioKey = [IO.File]::ReadAllText($studioKeyFile).Trim()
  if ($studioKey -cnotmatch '^[0-9a-f]{64}$') { throw 'Der lokale LAN-Zugriffsschlüssel ist ungültig. Er wird nicht still ersetzt.' }
  $studioLanUrl = "http://${studioLanAddress}:$Port"
  $studioPairUrl = "$studioLanUrl/#pair=$studioKey"
}
$studioBrowserUrl = if ($studioLanEnabled) { $studioPairUrl } else { "http://localhost:$Port" }
if ($Background) {
  $studioQuotedArgs = $studioArgs | ForEach-Object { '"' + $_ + '"' }
  $studioProcess = Start-Process -FilePath $studioNode -ArgumentList $studioQuotedArgs -WorkingDirectory $studioRepository -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $studioRuntime 'controller.log') -RedirectStandardError (Join-Path $studioRuntime 'controller-error.log')
  $studioRecord = @{ pid=$studioProcess.Id; repository=$studioRepository; sourceRepository=$studioSource; port=$Port; database=$studioDatabase; startedAt=[DateTimeOffset]::Now.ToString('o'); lanAddress=$studioLanAddress; lanPrefixLength=$studioLanPrefix; lanUrl=$studioLanUrl }
  $studioRecord | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $studioRuntime 'process.json') -Encoding utf8
  $studioReady=$false
  for($studioAttempt=0;$studioAttempt -lt 40;$studioAttempt++) {
    if($studioProcess.HasExited){throw "Studiostart fehlgeschlagen. Diagnose: $(Join-Path $studioRuntime 'controller-error.log')"}
    try { $studioResponse=Invoke-WebRequest -Uri "http://localhost:$Port/" -UseBasicParsing; if($studioResponse.StatusCode -eq 200){$studioReady=$true;break} } catch [System.Net.Http.HttpRequestException] { Start-Sleep -Milliseconds 250 }
  }
  if(-not $studioReady){throw 'Der eigene Studioprozess hat noch keine erfolgreiche Bereitschaftsmeldung geliefert. Prozessstand und Diagnose prüfen.'}
  Write-Output "NETGRID Designstudio: http://localhost:$Port (PID $($studioProcess.Id))"
  if ($studioLanEnabled) { Write-Output "Im privaten Heimnetz: $studioLanUrl"; Write-Output "Persönlicher Kopplungslink: $studioPairUrl" }
  if($OpenBrowser){Start-Process -FilePath 'firefox.exe' -ArgumentList $studioBrowserUrl}
} else {
  Write-Output "NETGRID Designstudio: http://localhost:$Port"
  if ($studioLanEnabled) { Write-Output "Im privaten Heimnetz: $studioLanUrl"; Write-Output "Persönlicher Kopplungslink: $studioPairUrl" }
  & $studioNode @studioArgs
  if($LASTEXITCODE -ne 0){throw "Studio beendet mit Exitcode $LASTEXITCODE."}
}
