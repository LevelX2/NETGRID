param(
  [switch]$PreflightOnly,
  [string]$AdmissionPath,
  [string]$RegistryPath
)
$ErrorActionPreference = 'Stop'
function Read-C22CountertrialAdmission {
  param([Parameter(Mandatory)][string]$Json)
  $admission = ConvertFrom-Json -InputObject $Json -DateKind String
  if ($admission.expiresAt -isnot [string] -or
      $admission.expiresAt -cnotmatch '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,7})?(?:Z|[+-]\d{2}:\d{2})$') {
    throw 'Invalid admission expiresAt: expected an ISO 8601 timestamp string with an explicit offset'
  }
  $expiry = [DateTimeOffset]::Parse($admission.expiresAt, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::None)
  if ($expiry -le [DateTimeOffset]::UtcNow) { throw 'Admission expired' }
  return $admission
}
$pilotRoot = 'C:\Users\Lui\.codex\worktrees\c22-p10-r3-four-game-preparation-r2-20261129\NETGRID'
$pilotBranch = 'codex/c22-p10-r3-four-game-preparation-r2-20261129'
$pilotJob = 'mw-c22-floodgate-maintenance-countertrial-p10-r3-reservefix-20261129-a'
$pilotReport = Join-Path $pilotRoot 'docs/Berichte/Setdesign-Floodgate-Maintenance-Countertrial-P10-R3-Reservefix-R2-2026-11-29'
if ((Get-Location).Path -ne $pilotRoot) { throw 'Wrong checkout; use the bound preparation worktree' }
if ((& git branch --show-current).Trim() -ne $pilotBranch) { throw 'Wrong branch' }
if (-not $PreflightOnly -and (-not $AdmissionPath -or -not $RegistryPath)) {
  throw 'Closed: this one attempt requires a fresh Root admission and an explicit registry path'
}
$pilotPreflightPath = Join-Path $pilotReport 'countertrial-preflight.json'
$pilotPreflight = Get-Content -LiteralPath $pilotPreflightPath -Raw | ConvertFrom-Json
$pilotAssignment = Join-Path $pilotRoot $pilotPreflight.assignment.path
$pilotNode = (& node -p 'process.execPath').Trim()
if ($LASTEXITCODE -ne 0) { throw 'Node resolution failed' }
$previousEnable = $env:NETGRID_ENABLE_TEST_CARDS
$previousProfile = $env:NETGRID_RUNTIME_PROFILE
try {
  $env:NETGRID_ENABLE_TEST_CARDS = 'true'
  $env:NETGRID_RUNTIME_PROFILE = 'development'
  & python (Join-Path $pilotRoot 'scripts/prepare-c22-p10-r3-countertrial-inputs.py') --verify
  if ($LASTEXITCODE -ne 0) { throw 'Frozen source/original evidence verification failed' }
  & $pilotNode --import tsx (Join-Path $pilotRoot 'scripts/prepare-c22-p10-r3-countertrial.mts') check
  if ($LASTEXITCODE -ne 0) { throw 'Physical archive/deck/native-registration preflight failed' }
  if ($PreflightOnly) {
    Write-Output '{"status":"preflight_only_no_execution","gamesStarted":0,"registryOperations":0}'
    return
  }

  $admissionFull = (Resolve-Path -LiteralPath $AdmissionPath).Path
  $registryFull = (Resolve-Path -LiteralPath $RegistryPath).Path
  $admission = Read-C22CountertrialAdmission -Json (Get-Content -LiteralPath $admissionFull -Raw)
  $preflightHash = (Get-FileHash -LiteralPath $pilotPreflightPath -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($admission.schemaVersion -ne 'netgrid.c22-p10-r3-countertrial-admission.v1' -or
      $admission.decision -ne 'released_for_exact_single_job' -or
      $admission.approvedBy -ne '/root' -or $admission.operator -ne '/root/studio_qualitaet' -or
      $admission.jobId -ne $pilotJob -or $admission.expectedGames -ne 4 -or
      $admission.preflightSHA256 -ne $preflightHash -or
      $admission.assignmentSHA256 -ne $pilotPreflight.assignment.sha256 -or
      $admission.sourceManifestSHA256 -ne $pilotPreflight.sourceManifest.sha256 -or
      $admission.acceptedFreezeSHA256 -ne $pilotPreflight.acceptedFreeze.sha256 -or
      $admission.acceptedPeerSHA256 -ne $pilotPreflight.acceptedPeer.sha256 -or
      $admission.preparationCommit -ne $pilotPreflight.preparationCommit -or
      $admission.registryPath -ne $registryFull -or
      $admission.allowResume -ne $false -or $admission.allowAdditionalGames -ne $false) {
    throw 'Admission does not release exactly this reviewed one-shot package'
  }
  $window = $admission.serialRegistryWindow
  if (-not $window.path -or -not $window.sha256 -or -not [IO.Path]::IsPathRooted($window.path)) { throw 'Fresh serial registry window is missing' }
  if ((Get-FileHash -LiteralPath $window.path -Algorithm SHA256).Hash.ToLowerInvariant() -ne $window.sha256) { throw 'Registry window binding changed' }
  $windowValue = Get-Content -LiteralPath $window.path -Raw | ConvertFrom-Json
  if ($windowValue.decision -ne 'released_for_single_job' -or $windowValue.jobId -ne $pilotJob -or
      $windowValue.operator -ne '/root/studio_qualitaet' -or $windowValue.registryPath -ne $registryFull -or
      $windowValue.previousConflictingJobsClosed -ne $true -or $windowValue.priorReservationReused -ne $false) {
    throw 'Serial registry window is not fresh and exclusive for this job'
  }
  $existing = @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object {
    $_.CommandLine -like '*c22-p10-r3-four-game-preparation-r2-20261129*run-set-design-playtest*'
  })
  if ($existing.Count -ne 0) { throw "This adapter already has a process: $($existing.ProcessId -join ', ')" }
  $attemptPath = Join-Path $pilotReport 'start-attempt.json'
  $attempt = [ordered]@{
    schemaVersion = 'netgrid.c22-p10-r3-countertrial-start-attempt.v1'
    jobId = $pilotJob; operator = '/root/studio_qualitaet'; startedAt = [DateTimeOffset]::UtcNow.ToString('o')
    admission = @{ path = $admissionFull; sha256 = (Get-FileHash -LiteralPath $admissionFull -Algorithm SHA256).Hash.ToLowerInvariant() }
    preflightSHA256 = $preflightHash; assignmentSHA256 = $pilotPreflight.assignment.sha256
    sourceManifestSHA256 = $pilotPreflight.sourceManifest.sha256; registryPath = $registryFull
    oneShot = $true; noAutomaticResume = $true
  }
  $attemptBytes = [Text.UTF8Encoding]::new($false).GetBytes(($attempt | ConvertTo-Json -Depth 10) + [Environment]::NewLine)
  $stream = [IO.File]::Open($attemptPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
  try { $stream.Write($attemptBytes, 0, $attemptBytes.Length) } finally { $stream.Dispose() }
  $pilotScript = Join-Path $pilotRoot 'scripts/run-set-design-playtest.ts'
  $arguments = @('--import', 'tsx', $pilotScript, 'run', '--job', $pilotAssignment, '--output', $pilotReport, '--db', $registryFull)
  $quotedArguments = @($arguments | ForEach-Object {
    if ($_ -match '["\r\n]') { throw 'Unsupported quote/newline in process argument' }
    '"' + $_ + '"'
  })
  $pilotProcess = Start-Process -FilePath $pilotNode -ArgumentList $quotedArguments -WorkingDirectory $pilotRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $pilotReport 'adapter.stdout.log') -RedirectStandardError (Join-Path $pilotReport 'adapter.stderr.log') -PassThru
  $identity = Get-CimInstance Win32_Process -Filter "ProcessId=$($pilotProcess.Id)"
  if (-not $identity -or $identity.CommandLine -notlike "*$pilotScript*" -or $identity.CommandLine -notlike "*$pilotAssignment*") {
    throw "Process identity not proven; preserve start-attempt.json and logs; do not restart PID $($pilotProcess.Id)"
  }
  $handoff = [ordered]@{
    schemaVersion = 'netgrid.c22-p10-r3-countertrial-process-handoff.v1'
    jobId = $pilotJob; operator = '/root/studio_qualitaet'; pid = $pilotProcess.Id
    creationTimeUtc = $identity.CreationDate.ToUniversalTime().ToString('o'); commandLine = $identity.CommandLine
    worktree = $pilotRoot; node = $pilotNode; assignment = $pilotPreflight.assignment
    sourceManifest = $pilotPreflight.sourceManifest; archiveSHA256 = $pilotPreflight.archive.sha256
    registryPath = $registryFull; expectedGames = 4; automaticResume = $false
    stdout = (Join-Path $pilotReport 'adapter.stdout.log'); stderr = (Join-Path $pilotReport 'adapter.stderr.log')
    runState = (Join-Path $pilotReport 'run-state.json'); closureProof = (Join-Path $pilotReport 'registry-closure-proof.json')
    failureRule = 'Preserve real failure and partial capture; no replacement seed or second attempt'
  }
  [IO.File]::WriteAllText((Join-Path $pilotReport 'process-handoff.json'), ($handoff | ConvertTo-Json -Depth 12) + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
  $handoff | ConvertTo-Json -Depth 12
} finally {
  $env:NETGRID_ENABLE_TEST_CARDS = $previousEnable
  $env:NETGRID_RUNTIME_PROFILE = $previousProfile
}
