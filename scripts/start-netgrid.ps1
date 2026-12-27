param(
  [string]$OpenUrl = "",
  [string]$OpenPath = "/",
  [switch]$ServerWatchMode,
  [switch]$RestartServer,
  [switch]$RestartWeb
)

$ErrorActionPreference = "Stop"

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
. (Join-Path $PSScriptRoot "netgrid-start-preflight.ps1")
. (Join-Path $PSScriptRoot "netgrid-start-status.ps1")
$localWebUrl = "http://127.0.0.1:3100"
$localServerUrl = "http://127.0.0.1:8787/health"
$workPaths = Get-NetgridDevelopmentPaths
$logDir = $workPaths.diagnostics
$serverLog = Join-Path $logDir "server.log"
$webLog = Join-Path $logDir "web.log"
$launcherLog = Join-Path $logDir "launcher.log"

New-Item -ItemType Directory -Force -Path $logDir | Out-Null

function Write-LauncherLog {
  param([Parameter(Mandatory = $true)][string]$Message)
  Add-Content -Path $launcherLog -Value "$(Get-Date -Format o) $Message"
}

function Test-Endpoint {
  param([Parameter(Mandatory = $true)][string]$Url)

  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 4
    return $response.StatusCode -ge 200 -and $response.StatusCode -lt 500
  } catch {
    return $false
  }
}

function Request-NetgridStartupRestart {
  param([Parameter(Mandatory = $true)][string]$Message)
  Write-NetgridStatus "Bitte bestätige den Neustart im Dialog."
  Write-LauncherLog "Launcher network restart requested: $Message"
  Add-Type -AssemblyName System.Windows.Forms
  return [System.Windows.Forms.MessageBox]::Show($Message, "NETGRID starten", [System.Windows.Forms.MessageBoxButtons]::OKCancel, [System.Windows.Forms.MessageBoxIcon]::Information) -eq [System.Windows.Forms.DialogResult]::OK
}

function Test-EndpointOk {
  param([Parameter(Mandatory = $true)][string]$Url)

  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 4
    return $response.StatusCode -ge 200 -and $response.StatusCode -lt 300
  } catch {
    return $false
  }
}

function Get-NetgridServerRuntimeMode {
  param([Parameter(Mandatory = $true)][string]$Url)

  try {
    $health = Invoke-RestMethod -Uri $Url -TimeoutSec 4
    $mode = [string]$health.runtime.mode
    if ($mode -eq "normal" -or $mode -eq "watch") {
      return $mode
    }
  } catch {
    return $null
  }

  return $null
}

function Start-NetgridProcess {
  param(
    [Parameter(Mandatory = $true)][string]$Command,
    [Parameter(Mandatory = $true)][string]$LogPath,
    [hashtable]$Environment = @{},
    [string]$WorkingDirectory = $projectRoot
  )

  $environmentPrefix = ""
  if ($Environment.Count -gt 0) {
    $setCommands = foreach ($entry in $Environment.GetEnumerator()) {
      "set `"$($entry.Key)=$($entry.Value)`""
    }
    $environmentPrefix = ($setCommands -join " && ") + " && "
  }

  $cmd = "$environmentPrefix$Command >> `"$LogPath`" 2>&1"
  Write-LauncherLog "Start-NetgridProcess command=$Command log=$LogPath"
  Start-Process -FilePath "cmd.exe" -ArgumentList @("/d", "/c", $cmd) -WorkingDirectory $WorkingDirectory -WindowStyle Hidden -PassThru
}

function Wait-Endpoint {
  param(
    [Parameter(Mandatory = $true)][string]$Url,
    [Parameter(Mandatory = $true)][string]$Service,
    [int]$Seconds = 180,
    $StartedProcess,
    [string]$StartMessage
  )

  $start = Get-Date
  $deadline = $start.AddSeconds($Seconds)
  $nextUpdate = $start.AddSeconds(30)
  if ($StartMessage) {
    Write-NetgridStatus $StartMessage
  } else {
    Write-NetgridStatus "$Service wird geprüft. Wartezeit bis zu $Seconds Sekunden."
  }
  while ($true) {
    if ($StartedProcess -and $StartedProcess.HasExited) {
      Write-NetgridStatus "$Service wurde vorzeitig beendet (Exitcode $($StartedProcess.ExitCode))."
      return $false
    }
    # Always make a final LAN request at the boundary, even if the previous
    # request or sleep finished just after it. Never substitute loopback.
    $now = Get-Date
    $lastAttempt = $now -ge $deadline
    if ($lastAttempt) {
      Write-NetgridStatus "Letzte Verbindungsprüfung für $Service …"
    }
    $ready = Test-Endpoint -Url $Url
    if ($ready -or $lastAttempt) {
      $elapsed = [int]((Get-Date) - $start).TotalSeconds
      if ($ready) {
        Write-NetgridStatus "$Service ist erreichbar (Wartezeit $elapsed s)."
      } else {
        Write-NetgridStatus "$Service antwortet nach $elapsed Sekunden noch nicht."
      }
      return $ready
    }
    $now = Get-Date
    if ($now -ge $deadline) { continue }
    if ($now -ge $nextUpdate) {
      $elapsed = [math]::Floor(($now - $start).TotalSeconds)
      Write-NetgridStatus "$Service antwortet noch nicht. Wartezeit $elapsed von $Seconds Sekunden."
      $nextUpdate = $now.AddSeconds(30)
    }
    Start-Sleep -Seconds 1
  }
}

function Join-WebPath {
  param(
    [Parameter(Mandatory = $true)][string]$BaseUrl,
    [string]$Path = "/"
  )

  if ([string]::IsNullOrWhiteSpace($Path) -or $Path -eq "/") {
    return $BaseUrl
  }

  $normalizedPath = $Path
  if (-not $normalizedPath.StartsWith("/")) {
    $normalizedPath = "/$normalizedPath"
  }
  return "$($BaseUrl.TrimEnd('/'))$normalizedPath"
}

function Get-UrlOrigin {
  param([Parameter(Mandatory = $true)][string]$Url)

  try {
    $uri = [Uri]$Url
    return "$($uri.Scheme)://$($uri.Authority)"
  } catch {
    return $null
  }
}

function Convert-LocalWebUrlToLan {
  param(
    [Parameter(Mandatory = $true)][string]$Url,
    [Parameter(Mandatory = $true)][string]$LanWebUrl
  )

  try {
    $uri = [Uri]$Url
    if (($uri.Host -eq "127.0.0.1" -or $uri.Host -eq "localhost") -and $uri.Port -eq 3100) {
      return "$($LanWebUrl.TrimEnd('/'))$($uri.PathAndQuery)$($uri.Fragment)"
    }
  } catch {
    return $Url
  }

  return $Url
}

function Get-LanIpv4 {
  try {
    $defaultRoute = Get-NetRoute -DestinationPrefix "0.0.0.0/0" -ErrorAction Stop |
      Where-Object { $_.NextHop -ne "0.0.0.0" } |
      Sort-Object -Property RouteMetric, InterfaceMetric |
      Select-Object -First 1
    if ($defaultRoute) {
      $routedIp = Get-NetIPAddress -AddressFamily IPv4 -InterfaceIndex $defaultRoute.InterfaceIndex -ErrorAction Stop |
        Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' -and -not $_.SkipAsSource } |
        Select-Object -First 1 -ExpandProperty IPAddress
      if ($routedIp) {
        return $routedIp
      }
    }
  } catch {
    # Fallback below
  }

  $fallbackIp = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' -and -not $_.SkipAsSource } |
    Select-Object -First 1 -ExpandProperty IPAddress

  if ($fallbackIp) {
    return $fallbackIp
  }

  return "127.0.0.1"
}

function Stop-PortListeners {
  param([Parameter(Mandatory = $true)][int[]]$Ports)

  $stopped = $false
  foreach ($port in $Ports) {
    $listeners = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
    foreach ($listener in $listeners) {
      try {
        Write-LauncherLog "Stopping listener pid=$($listener.OwningProcess) port=$port"
        Stop-Process -Id $listener.OwningProcess -Force -ErrorAction Stop
        $stopped = $true
      } catch {
        # ignore
      }
    }
  }

  if ($stopped) {
    Start-Sleep -Seconds 2
  }
}

function Stop-ProcessTrees {
  param(
    [Parameter(Mandatory = $true)][int[]]$RootProcessIds,
    [Parameter(Mandatory = $true)]$ProcessSnapshot,
    [Parameter(Mandatory = $true)][string]$Reason
  )

  $childrenByParent = @{}
  foreach ($process in $ProcessSnapshot) {
    $parentProcessId = [int]$process.ParentProcessId
    if (-not $childrenByParent.ContainsKey($parentProcessId)) {
      $childrenByParent[$parentProcessId] = @()
    }
    $childrenByParent[$parentProcessId] += [int]$process.ProcessId
  }

  $processIds = New-Object System.Collections.Generic.HashSet[int]
  $queue = New-Object System.Collections.Generic.Queue[int]
  foreach ($processId in $RootProcessIds) {
    if ($processId -gt 0) {
      $queue.Enqueue($processId)
    }
  }

  while ($queue.Count -gt 0) {
    $processId = $queue.Dequeue()
    if (-not $processIds.Add($processId)) {
      continue
    }

    if ($childrenByParent.ContainsKey($processId)) {
      foreach ($childProcessId in $childrenByParent[$processId]) {
        $queue.Enqueue([int]$childProcessId)
      }
    }
  }

  foreach ($processId in $processIds) {
    if ($processId -eq $PID) {
      continue
    }

    try {
      Write-LauncherLog "Stopping NETGRID process tree member pid=$processId reason=$Reason"
      Stop-Process -Id $processId -Force -ErrorAction Stop
    } catch {
      # ignore already-exited processes
    }
  }

  if ($processIds.Count -gt 0) {
    Start-Sleep -Seconds 2
  }
}

function Stop-NetgridServerProcessTrees {
  $processes = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue)
  $serverRoots = @(
    $processes |
      Where-Object {
        $commandLine = [string]$_.CommandLine
        $isServerDev = $commandLine -match "pnpm\s+--filter\s+@netgrid/server\s+dev"
        $isServerNormal = Test-NetgridBundledServerProcess -ProjectRoot $projectRoot -ProcessName $_.Name -CommandLine $commandLine
        $isServerTsxWatch = $commandLine -match "apps\\server" -and $commandLine -match "tsx" -and $commandLine -match "watch\s+src/index\.ts"
        $isServerRoot = $isServerDev -or $isServerNormal -or ($commandLine -match [regex]::Escape($projectRoot) -and $isServerTsxWatch)
        $isServerRoot
      } |
      Select-Object -ExpandProperty ProcessId
  )

  if ($serverRoots.Count -gt 0) {
    Stop-ProcessTrees -RootProcessIds $serverRoots -ProcessSnapshot $processes -Reason "server-restart"
  }
}

function Stop-NetgridWebProcessTrees {
  $processes = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue)
  $webRoots = @(
    $processes |
      Where-Object {
        # Port 3100 belongs to the primary checkout. Include cmd wrappers even
        # without a listener: a cancelled batch can still hold web.log open.
        $_.Name -in @("cmd.exe", "node.exe") -and
          $_.CommandLine -match '\bpnpm\s+--filter\s+@netgrid/web\s+exec\s+next\s+dev\b' -and
          $_.CommandLine -match '(?:^|\s)--port(?:\s+|=)3100(?:\s|$)'
      } |
      Select-Object -ExpandProperty ProcessId
  )

  if ($webRoots.Count -gt 0) {
    Stop-ProcessTrees -RootProcessIds $webRoots -ProcessSnapshot $processes -Reason "web-restart"
  }
}

function Invoke-NetgridStartup {
  Set-Location $projectRoot

  Write-NetgridStatus "Bereite die NETGRID-Spielbilder vor …"
  & node (Join-Path $projectRoot "scripts/prepare-card-asset-workspace.mjs") startup | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "NETGRID-Spielbilder nicht verfügbar. Bitte corepack pnpm assets:prepare web prüfen." }

  Write-NetgridStatus "Ermittle die Netzwerkadresse …"
  $lanIp = Get-LanIpv4
  $webUrl = "http://${lanIp}:3100"
  $serverUrl = "http://${lanIp}:8787/health"
  $targetOpenUrl = if ([string]::IsNullOrWhiteSpace($OpenUrl)) {
    Join-WebPath -BaseUrl $webUrl -Path $OpenPath
  } else {
    $OpenUrl.Trim()
  }
  $maintenanceRequested = $targetOpenUrl -match "/maintenance($|[/?#])"
  if ($maintenanceRequested -and [string]::IsNullOrWhiteSpace($env:NETGRID_MAINTENANCE_BASE_URL)) {
    $targetOpenUrl = Join-WebPath -BaseUrl $localWebUrl -Path $OpenPath
  } else {
    $targetOpenUrl = Convert-LocalWebUrlToLan -Url $targetOpenUrl -LanWebUrl $webUrl
  }
  $targetWebUrl = Get-UrlOrigin -Url $targetOpenUrl
  if (-not $targetWebUrl) {
    $targetWebUrl = $webUrl
  }
  $serverMode = if ($ServerWatchMode) { "watch" } else { "normal" }
  $serverCommand = Get-NetgridServerCommand -ProjectRoot $projectRoot -Watch:$ServerWatchMode
  Write-LauncherLog "Launcher start lanIp=$lanIp webUrl=$webUrl serverUrl=$serverUrl openUrl=$targetOpenUrl serverMode=$serverMode restartServer=$($RestartServer.IsPresent)"

  $serverEnvironment = @{
    HOST = "0.0.0.0"
    NETGRID_PUBLIC_HOST = $lanIp
    NETGRID_DEPLOYMENT_PROFILE = "local"
    NETGRID_SERVER_RUNTIME_MODE = $serverMode
    NETGRID_WEB_BASE_URL = $webUrl
    NETGRID_SERVER_BASE_URL = "http://${lanIp}:8787"
    NETGRID_ALLOWED_ORIGINS = "$webUrl,http://127.0.0.1:3100,http://localhost:3100"
  }

  foreach ($maintenanceEnvironmentKey in @(
    "NETGRID_MAINTENANCE_ENABLED",
    "NETGRID_MAINTENANCE_BASE_URL",
    "NETGRID_MAINTENANCE_ALLOWED_ORIGINS",
    "NETGRID_MAINTENANCE_TRUSTED_PROXY_ADDRESSES",
    "NETGRID_MAINTENANCE_AUTH_PATH"
  )) {
    $maintenanceEnvironmentValue = [Environment]::GetEnvironmentVariable($maintenanceEnvironmentKey)
    if (-not [string]::IsNullOrWhiteSpace($maintenanceEnvironmentValue)) {
      $serverEnvironment[$maintenanceEnvironmentKey] = $maintenanceEnvironmentValue
    }
  }

  $webEnvironment = @{
    NETGRID_SMTP_HOST = ""
    NETGRID_SMTP_PORT = ""
    NETGRID_SMTP_FROM = ""
    NETGRID_SMTP_BOUNCE = ""
    NETGRID_SMTP_USER = ""
    NETGRID_SMTP_PASSWORD = ""
    NETGRID_SERVER_BASE_URL = $serverEnvironment.NETGRID_SERVER_BASE_URL
    NEXT_PUBLIC_NETGRID_SERVER_URL = "http://${lanIp}:8787"
    NETGRID_ALLOWED_DEV_ORIGINS = "localhost,127.0.0.1,${lanIp}"
  }

  if ($workPaths.temp) {
    foreach ($childEnvironment in @($serverEnvironment, $webEnvironment)) {
      foreach ($key in @('TEMP', 'TMP', 'TMPDIR')) {
        $childEnvironment[$key] = $workPaths.temp
      }
      $childEnvironment.NODE_COMPILE_CACHE = $workPaths.compile
    }
    $webEnvironment.NETGRID_WEBPACK_CACHE = $workPaths.webpack
    if ([string]::IsNullOrWhiteSpace($env:NETGRID_STORAGE_BACKUP_DIR) -and
        "$env:NETGRID_RUNTIME_PROFILE".Trim() -ne 'release') {
      $serverEnvironment.NETGRID_STORAGE_BACKUP_DIR = $workPaths.runtimeBackup
    }
  }

  Write-NetgridStatus "Prüfe den laufenden Server und die lokale Version …"
  $serverPortListeningBefore = Test-NetgridLocalPortListener -Port 8787
  $serverReadyLanBefore = if ($serverPortListeningBefore) { Test-Endpoint -Url $serverUrl } else { $false }
  $serverReadyLocalBefore = if ($serverPortListeningBefore) { Test-Endpoint -Url $localServerUrl } else { $false }
  $activeServerMode = if ($serverReadyLocalBefore) { Get-NetgridServerRuntimeMode -Url $localServerUrl } else { $null }
  $serverModeMismatch = $serverReadyLocalBefore -and $activeServerMode -ne $serverMode
  $checkoutBuild = Get-NetgridCheckoutBuildIdentity -ProjectRoot $projectRoot
  $activeServerBuild = if ($serverReadyLocalBefore) { Get-NetgridServerBuildIdentity -Url $localServerUrl } else { $null }
  $serverCheckoutMismatch = $serverReadyLocalBefore -and $activeServerBuild -cne $checkoutBuild
  if ($serverCheckoutMismatch -and -not $RestartServer) {
    if (-not (Request-NetgridStartupRestart "Der laufende Server gehört zu einem anderen oder nicht erkennbaren Quellstand als dieser Checkout.`n`nMit OK werden Server und Webclient neu gestartet. Laufende Verbindungen werden dabei getrennt.")) { exit 0 }
    $RestartServer = $true
    $RestartWeb = $true
  }
  $browserConnectionReady = $serverReadyLanBefore -and (Test-NetgridBrowserConnection -ServerUrl $serverEnvironment.NETGRID_SERVER_BASE_URL -WebUrl $targetWebUrl)
  if ($serverReadyLanBefore -and -not $browserConnectionReady -and -not $RestartServer) {
    if (-not (Request-NetgridStartupRestart "Die Netzwerkadresse hat sich geändert oder ist im laufenden Server nicht korrekt freigegeben.`n`nMit OK werden Server und Webclient jetzt neu gestartet und NETGRID anschließend geöffnet. Laufende Verbindungen werden dabei getrennt.")) { exit 0 }
    $RestartServer = $true
    $RestartWeb = $true
  }
  Write-LauncherLog "Server precheck lan=$serverReadyLanBefore local=$serverReadyLocalBefore activeMode=$activeServerMode requestedMode=$serverMode modeMismatch=$serverModeMismatch checkoutBuild=$checkoutBuild activeBuild=$activeServerBuild checkoutMismatch=$serverCheckoutMismatch maintenanceRequested=$maintenanceRequested"

  $RestartServer = $RestartServer -or $serverModeMismatch -or -not $serverReadyLanBefore
  $buildRetries = 0
  $maxBuildRetries = 2
  while ($true) {
    $serverStartMessage = $null
    $serverProcess = $null
    $webProcess = $null
    $serverLogStartOffset = $null
    if ($RestartServer) {
      if ($serverReadyLanBefore -and $buildRetries -eq 0) { Write-NetgridStatus "Beende den bisherigen Server …" }
      Stop-PortListeners -Ports @(8787)
      Stop-NetgridServerProcessTrees
      $serverStartMessage = if ($ServerWatchMode) {
        "Starte den Spielserver im Watch-Modus …"
      } else {
        "Erstelle das Serverpaket und starte den Spielserver mit KI …"
      }
      $serverDirectory = if ($ServerWatchMode) { $projectRoot } else { Join-Path $projectRoot "apps\server" }
      Write-LauncherLog "Starting server command mode=$serverMode"
      $serverLogStartOffset = if (Test-Path -LiteralPath $serverLog) { (Get-Item -LiteralPath $serverLog).Length } else { 0L }
      $serverProcess = Start-NetgridProcess -Command $serverCommand -LogPath $serverLog -Environment $serverEnvironment -WorkingDirectory $serverDirectory
    }

    $serverReady = Wait-Endpoint -Url $serverUrl -Service 'Spielserver' -StartedProcess $serverProcess -StartMessage $serverStartMessage
    $serverBuild = if ($serverReady) { Get-NetgridServerBuildIdentity -Url $serverUrl }

    if ($buildRetries -eq 0) {
      if ($serverBuild) { Write-NetgridStatus "Prüfe den Webclient für Build $serverBuild …" }
      $webPortListeningBefore = $serverBuild -and (Test-NetgridLocalPortListener -Port 3100)
      $webReadyLanBefore = if ($webPortListeningBefore) { Test-Endpoint -Url $webUrl } else { $false }
      $webReadyLocalBefore = if ($webPortListeningBefore) { Test-Endpoint -Url $localWebUrl } else { $false }
      Write-LauncherLog "Web precheck lan=$webReadyLanBefore local=$webReadyLocalBefore"
    }

    if ($buildRetries -eq 0 -and $serverBuild -and $webReadyLanBefore -and -not $RestartWeb) {
      $webStatusBefore = Get-NetgridWebStartupStatus -ServerUrl $serverEnvironment.NETGRID_SERVER_BASE_URL -WebUrl $targetWebUrl
      if (-not $webStatusBefore.BindingMatches) {
        if (-not (Request-NetgridStartupRestart "Der Webclient verwendet eine veraltete Serveradresse.`n`nMit OK wird der Webclient jetzt neu gestartet und NETGRID anschließend geöffnet.")) { exit 0 }
        $RestartWeb = $true
      } elseif ($webStatusBefore.BuildIdentity -cne $serverBuild) {
        Write-LauncherLog "Restarting web for build change web=$($webStatusBefore.BuildIdentity) server=$serverBuild"
        $RestartWeb = $true
      }
    }

    if ($serverBuild -and ($RestartWeb -or ($buildRetries -eq 0 -and -not $webReadyLanBefore))) {
      if ($buildRetries -gt 0 -and -not $RestartServer) {
        Write-NetgridStatus $updateMessage
      } else {
        Write-NetgridStatus "Starte den Webclient für die aktuelle Version …"
      }
      Stop-NetgridWebProcessTrees
      Stop-PortListeners -Ports @(3100)
      Write-LauncherLog "Starting web command"
      $webProcess = Start-NetgridProcess -Command "corepack pnpm --filter @netgrid/web exec next dev --webpack --hostname 0.0.0.0 --port 3100" -LogPath $webLog -Environment $webEnvironment
    }

    $webReady = $serverBuild -and (Wait-Endpoint -Url $webUrl -Service 'Webclient' -StartedProcess $webProcess)
    $targetWebReady = $webReady -and (Wait-Endpoint -Url $targetWebUrl -Service 'Zielseite' -Seconds 10)
    $webStatusAfter = if ($targetWebReady) {
      Write-NetgridStatus "Prüfe die Browserfreigabe und vergleiche die Versionen …"
      Get-NetgridWebStartupStatus -ServerUrl $serverEnvironment.NETGRID_SERVER_BASE_URL -WebUrl $targetWebUrl
    }
    $browserReady = $targetWebReady -and $webStatusAfter.BindingMatches -and
      (Test-NetgridBrowserConnection -ServerUrl $serverEnvironment.NETGRID_SERVER_BASE_URL -WebUrl $targetWebUrl)
    $serverBuildAfter = if ($browserReady) { Get-NetgridServerBuildIdentity -Url $serverUrl }
    # A merge may have finished between the server build and the first web response.
    $canCompareBuilds = $browserReady -and $serverBuildAfter -and $webStatusAfter.BuildIdentity
    if ($canCompareBuilds) {
      $checkoutBuild = Get-NetgridCheckoutBuildIdentity -ProjectRoot $projectRoot
    }
    $buildsMatch = $serverBuildAfter -and $serverBuildAfter -ceq $webStatusAfter.BuildIdentity -and $serverBuildAfter -ceq $checkoutBuild
    Write-LauncherLog "Postcheck serverReady=$serverReady webReady=$webReady targetWebReady=$targetWebReady browserReady=$browserReady buildsMatch=$buildsMatch checkoutBuild=$checkoutBuild retry=$buildRetries serverBuild=$serverBuildAfter webBuild=$($webStatusAfter.BuildIdentity) targetWebUrl=$targetWebUrl"

    if (-not $canCompareBuilds -or $buildsMatch -or $buildRetries -ge $maxBuildRetries) { break }

    # Initial restart switches apply only to the first pass. An already current
    # component must survive a version change in its counterpart.
    $buildRetries++
    $RestartServer = $serverBuildAfter -cne $checkoutBuild
    $RestartWeb = $webStatusAfter.BuildIdentity -cne $checkoutBuild
    $components = if ($RestartServer -and $RestartWeb) { "Server und Webclient" } elseif ($RestartServer) { "Server" } else { "Webclient" }
    Write-LauncherLog "Build retry $buildRetries/$maxBuildRetries checkout=$checkoutBuild restartServer=$RestartServer restartWeb=$RestartWeb"
    $updateMessage = "Versionswechsel beim Start. Aktualisiere $components automatisch ($buildRetries/$maxBuildRetries) …"
    if ($RestartServer) { Write-NetgridStatus $updateMessage }
  }

  if ($browserReady -and $buildsMatch) {
    Write-NetgridStatus "NETGRID ist bereit. Öffne den Browser …"
    Write-LauncherLog "Launcher success opening $targetOpenUrl"
    Start-Process $targetOpenUrl
    exit 0
  }

  Write-NetgridStatus "Prüfe die Ursache des Startfehlers …"
  $localServerStillRunning = Test-Endpoint -Url $localServerUrl
  $localWebStillRunning = Test-Endpoint -Url $localWebUrl
  $serverBuildAtFailure = if ($localServerStillRunning) { Get-NetgridServerBuildIdentity -Url $localServerUrl }
  $hint = ""
  if (-not $serverReady -and $serverProcess -and $serverProcess.HasExited) {
    $hint += "`nDer Serverprozess wurde mit Exitcode $($serverProcess.ExitCode) beendet (startup_server_exited)."
  } elseif (-not $serverReady -and -not $localServerStillRunning) {
    $hint += "`nDer Spielserver antwortet nach Ablauf der Wartezeit nicht (startup_server_timeout)."
  } elseif ($serverBuild -and -not $webReady) {
    if ($webProcess -and $webProcess.HasExited) {
      $hint += "`nDer Webprozess wurde mit Exitcode $($webProcess.ExitCode) beendet (startup_web_exited)."
    } else {
      $hint += "`nDer Webclient antwortet im LAN nach Ablauf der Wartezeit nicht (startup_web_timeout)."
    }
  }
  if ($serverReady -and $targetWebReady -and -not $browserReady) {
    $hint += "`nBrowser-Verbindung ungültig: Serverfreigabe und Webclient müssen dieselbe aktuelle Netzwerkadresse verwenden. Prüfe die Startkonfiguration (startup_browser_connection_invalid)."
  }
  if (($serverReady -and -not $serverBuild) -or ($browserReady -and -not $serverBuildAfter) -or ($localServerStillRunning -and -not $serverBuildAtFailure)) {
    $hint += "`nDer Server meldet keine gültige Buildkennung unter /health. Prüfe den laufenden NETGRID-Server (startup_server_build_unavailable)."
  } elseif ($browserReady -and -not $webStatusAfter.BuildIdentity) {
    $hint += "`nDer Webclient liefert keine Buildkennung. Prüfe den gestarteten Webclient (startup_web_build_unavailable)."
  } elseif ($browserReady -and -not $buildsMatch) {
    $code = if ($serverBuildAfter -cne $checkoutBuild) { 'startup_checkout_build_mismatch' } else { 'startup_build_mismatch' }
    $hint += "`nNach $buildRetries automatischen Aktualisierungen stimmen die Versionen noch nicht überein ($code).`nLokale Version: $checkoutBuild`nServer: $serverBuildAfter`nWebclient: $($webStatusAfter.BuildIdentity)`nWarte, bis die Änderungen abgeschlossen sind, und öffne NETGRID erneut."
  }
  if (-not $serverReady -and $localServerStillRunning) {
    $hint += "`nDer Server antwortet lokal, war beim Start aber nicht rechtzeitig unter der LAN-Adresse erreichbar. Prüfe Startprotokolle und Netzwerkadresse (startup_server_lan_not_ready)."
  }
  if (-not $serverBuild -and $localWebStillRunning) {
    $hint += "`nEin Webclient antwortet lokal. Seine Version konnte ohne bestätigten Server noch nicht abgeglichen werden (startup_web_not_ready)."
  }

  $diagnostic = ""
  if (-not $serverReady -and -not $localServerStillRunning -and $null -ne $serverLogStartOffset) {
    $diagnostic = Get-NetgridStartupDiagnostic -LogPath $serverLog -StartOffset $serverLogStartOffset
  }
  $message = "NETGRID konnte nicht gestartet werden.`n`n$diagnostic`n`nLAN-IP: $lanIp`nServer bereit: $serverReady`nWeb bereit: $webReady`nZielseite bereit: $targetWebReady$hint`n`nStartprotokolle:`n$launcherLog`n$serverLog`n$webLog"
  Write-LauncherLog "Launcher failure serverReady=$serverReady webReady=$webReady targetWebReady=$targetWebReady hint=$hint"
  Write-NetgridStatus "Start fehlgeschlagen. Details stehen im Fehlerdialog."
  Add-Type -AssemblyName System.Windows.Forms
  [System.Windows.Forms.MessageBox]::Show($message, "NETGRID starten") | Out-Null
  exit 1
}

$statusWindow = Start-NetgridStatusWindow
try {
  Invoke-NetgridStartup
} finally {
  Stop-NetgridStatusWindow -Window $statusWindow
}
