param(
  [int]$Port = 4891,
  [string]$SourceRepository,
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
if ($Background) {
  $studioQuotedArgs = $studioArgs | ForEach-Object { '"' + $_ + '"' }
  $studioProcess = Start-Process -FilePath $studioNode -ArgumentList $studioQuotedArgs -WorkingDirectory $studioRepository -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $studioRuntime 'controller.log') -RedirectStandardError (Join-Path $studioRuntime 'controller-error.log')
  $studioRecord = @{ pid=$studioProcess.Id; repository=$studioRepository; sourceRepository=$studioSource; port=$Port; database=$studioDatabase; startedAt=[DateTimeOffset]::Now.ToString('o') }
  $studioRecord | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $studioRuntime 'process.json') -Encoding utf8
  $studioReady=$false
  for($studioAttempt=0;$studioAttempt -lt 40;$studioAttempt++) {
    if($studioProcess.HasExited){throw "Studiostart fehlgeschlagen. Diagnose: $(Join-Path $studioRuntime 'controller-error.log')"}
    try { $studioResponse=Invoke-WebRequest -Uri "http://localhost:$Port/" -UseBasicParsing; if($studioResponse.StatusCode -eq 200){$studioReady=$true;break} } catch [System.Net.Http.HttpRequestException] { Start-Sleep -Milliseconds 250 }
  }
  if(-not $studioReady){throw 'Der eigene Studioprozess hat noch keine erfolgreiche Bereitschaftsmeldung geliefert. Prozessstand und Diagnose prüfen.'}
  Write-Output "NETGRID Designstudio: http://localhost:$Port (PID $($studioProcess.Id))"
  if($OpenBrowser){Start-Process -FilePath 'firefox.exe' -ArgumentList "http://localhost:$Port"}
} else {
  Write-Output "NETGRID Designstudio: http://localhost:$Port"
  & $studioNode @studioArgs
  if($LASTEXITCODE -ne 0){throw "Studio beendet mit Exitcode $LASTEXITCODE."}
}
