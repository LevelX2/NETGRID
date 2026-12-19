<#
.SYNOPSIS
Erfasst NETGRID-Arbeitsdateien und ermöglicht die gezielte, erneut geprüfte Löschung.
.DESCRIPTION
Ohne -Execute entsteht eine JSON-Prüfliste mit CSV-Übersicht. -Execute benötigt
einzelne IDs oder -AllReady (nur neu erzeugbare Build-/Testausgaben).
Unklare temporäre Inhalte erfordern zusätzlich -ReviewConfirmed. Die Auswahl
einer Worktree-ID bestätigt, dass dieser Arbeitsbereich nicht mehr gebraucht wird.
Geschützte Einträge können mit diesem Skript nicht freigegeben werden.
Aktive Arbeitsbereiche lassen sich dauerhaft unter
data/local/workspace-cleanup/protected-paths.json von der Bereinigung ausnehmen.
.EXAMPLE
& .\scripts\cleanup-netgrid-workspace.ps1
.EXAMPLE
& .\scripts\cleanup-netgrid-workspace.ps1 -Execute -AllReady -WhatIf
.EXAMPLE
& .\scripts\cleanup-netgrid-workspace.ps1 -Execute -Id 'B-0123456789'
.EXAMPLE
& .\scripts\cleanup-netgrid-workspace.ps1 -Execute -Id 'T-0123456789' -ReviewConfirmed
#>
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
param(
  [string]$RepositoryRoot = (Join-Path $PSScriptRoot '..'),
  [string]$PlanPath = (Join-Path $env:LOCALAPPDATA 'NETGRID/workspace-cleanup/inventory/plan.json'),
  [ValidateRange(0, 3650)][int]$MinimumAgeDays = 3,
  [switch]$Execute,
  [string[]]$Id,
  [switch]$AllReady,
  [switch]$ReviewConfirmed,
  [switch]$PassThru
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$repository = [IO.Path]::GetFullPath($RepositoryRoot).TrimEnd([char[]]'\/')
$planFile = [IO.Path]::GetFullPath($PlanPath)
$helper = Join-Path $PSScriptRoot 'lib/netgrid-workspace-inventory.mjs'

function Assert-PlainParents([string]$Path) {
  $cursor = [IO.Path]::GetFullPath($Path)
  while ($cursor) {
    $item = $null
    try { $item = Get-Item -LiteralPath $cursor -Force -ErrorAction Stop }
    catch [System.Management.Automation.ItemNotFoundException] { }
    if ($item -and ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
      throw "NETGRID_CLEANUP_REPARSE_PARENT: $cursor"
    }
    $parent = Split-Path -Parent $cursor
    if ($parent -eq $cursor) { break }
    $cursor = $parent
  }
}

function Get-Inventory([string[]]$OnlyPaths = @()) {
  $node = Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1
  $processes = @(Get-CimInstance Win32_Process -ErrorAction Stop | Where-Object { $_.ProcessId -ne $PID } |
    ForEach-Object { @{ id = $_.ProcessId; commandLine = $_.CommandLine } })
  $request = @{
    repositoryRoot = $repository
    minimumAgeDays = $MinimumAgeDays
    processes = $processes
    tempRoot = [IO.Path]::GetTempPath()
    localAppRoot = $env:LOCALAPPDATA
    codexWorktreeRoot = Join-Path $env:USERPROFILE '.codex/worktrees'
  }
  if ($OnlyPaths.Count -gt 0) { $request.onlyPaths = @($OnlyPaths) }
  $inputFile = [IO.Path]::GetTempFileName()
  $savedPreference = $ErrorActionPreference
  try {
    [IO.File]::WriteAllText($inputFile, ($request | ConvertTo-Json -Depth 8 -Compress), (New-Object Text.UTF8Encoding($false)))
    $ErrorActionPreference = 'Continue'
    $output = @(& $node.Source $helper $inputFile 2>&1)
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $savedPreference
    [IO.File]::Delete($inputFile)
  }
  if ($code -ne 0) { throw "NETGRID_CLEANUP_INVENTORY_FAILED: $($output -join "`n")" }
  return ($output -join "`n") | ConvertFrom-Json
}

function Write-AtomicText([string]$Path, [string]$Content, [bool]$Bom = $false) {
  Assert-PlainParents $Path
  $directory = Split-Path -Parent $Path
  $null = New-Item -ItemType Directory -Path $directory -Force
  $temporary = Join-Path $directory ([guid]::NewGuid().ToString('N') + '.writing')
  try {
    [IO.File]::WriteAllText($temporary, $Content, (New-Object Text.UTF8Encoding($Bom)))
    if (Test-Path -LiteralPath $Path) { [IO.File]::Replace($temporary, $Path, [NullString]::Value) }
    else { [IO.File]::Move($temporary, $Path) }
  } finally { if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force } }
}

function Show-Entries($Entries) {
  $Entries | Select-Object id, kind, status,
    @{Name='MiB';Expression={if ($null -ne $_.bytes) { [math]::Round($_.bytes / 1MB, 2) } else { $null }}},
    target, reason | Format-Table -Wrap
}

function Assert-NoProcessReferences([string]$Path) {
  $variants = @($Path, $Path.Replace('\', '/'), $Path.Replace('\', '\\'))
  foreach ($process in @(Get-CimInstance Win32_Process -ErrorAction Stop | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine })) {
    foreach ($variant in $variants) {
      if ($process.CommandLine.IndexOf($variant, [StringComparison]::OrdinalIgnoreCase) -ge 0) {
        throw "NETGRID_CLEANUP_PROCESS_STARTED: PID $($process.ProcessId) verwendet $Path"
      }
    }
  }
}

Assert-PlainParents $repository
Assert-PlainParents $planFile
if (-not $Execute) {
  if ($Id -or $AllReady -or $ReviewConfirmed) { throw 'NETGRID_CLEANUP_SELECTION_REQUIRES_EXECUTE' }
  Write-Verbose 'Erfasse Worktrees, ignorierte Arbeitsdateien und NETGRID-TEMP-Pfade.'
  $inventory = Get-Inventory
  $duplicates = @($inventory.entries | Group-Object id | Where-Object Count -gt 1)
  if ($duplicates.Count) { throw 'NETGRID_CLEANUP_DUPLICATE_ID' }
  foreach ($entry in $inventory.entries) {
    $target = [IO.Path]::GetFullPath($entry.target).TrimEnd([char[]]'\/')
    if ($planFile -eq $target -or $planFile.StartsWith($target + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
      throw "NETGRID_CLEANUP_PLAN_INSIDE_CANDIDATE: $target"
    }
  }
  $csvFile = [IO.Path]::ChangeExtension($planFile, '.csv')
  if ($PSCmdlet.ShouldProcess((Split-Path -Parent $planFile), 'JSON-Prüfliste und CSV-Übersicht schreiben')) {
    $csv = @($inventory.entries | Select-Object @{Name='ID';Expression={$_.id}},
      @{Name='Art';Expression={$_.kind}}, @{Name='Status';Expression={$_.status}},
      @{Name='Bytes';Expression={$_.bytes}}, @{Name='Dateien';Expression={$_.files}},
      @{Name='Geändert';Expression={$_.modifiedAt}}, @{Name='Pfad';Expression={$_.target}},
      @{Name='Ursprungschat';Expression={$_.ownerThreadId}}, @{Name='Grund';Expression={$_.reason}} | ConvertTo-Csv -NoTypeInformation -Delimiter ';') -join "`r`n"
    Write-AtomicText $csvFile ($csv + "`r`n") $true
    Write-AtomicText $planFile ($inventory | ConvertTo-Json -Depth 10)
  }
  if ($PassThru) { return $inventory }
  $ready = @($inventory.entries | Where-Object status -eq 'ready')
  $review = @($inventory.entries | Where-Object status -eq 'review')
  $blocked = @($inventory.entries | Where-Object status -eq 'blocked')
  Write-Host "NETGRID: $($inventory.worktreeCount) registrierte Arbeitsbereiche. Es wurde nichts gelöscht."
  Write-Host "Bereit: $($ready.Count) | Inhalt prüfen: $($review.Count) | Geschützt: $($blocked.Count)"
  Show-Entries @($ready | Sort-Object bytes -Descending | Select-Object -First 15)
  if ($inventory.workStorage) {
    $usage = $inventory.workStorage
    Write-Host "Arbeitslaufwerk: $($usage.root) | Frei: $([math]::Round($usage.freeBytes / 1GB, 2)) GiB"
    @($usage.jobs) + @($usage.backups) | Select-Object directory, files,
      @{Name='MiB';Expression={[math]::Round($_.bytes / 1MB, 2)}}, linksSkipped, vanished | Format-Table
  }
  Write-Host "Vollständige Liste: $csvFile"
  Write-Host "Gebundene Prüfliste: $planFile"
  Write-Host "Ausnahmen für aktive Arbeit: $($inventory.protectionFile)"
  Write-Host 'Löschvorschau: dasselbe Skript mit -Execute -AllReady -WhatIf (nur Build-/Testausgaben).'
  Write-Host 'Einzelauswahl: -Execute -Id <ID>. Temporäre Inhalte benötigen nach eigener Prüfung zusätzlich -ReviewConfirmed.'
  return
}

if (($AllReady -and $Id) -or (-not $AllReady -and -not $Id)) { throw 'NETGRID_CLEANUP_SELECT_IDS_OR_ALLREADY' }
if (-not (Test-Path -LiteralPath $planFile -PathType Leaf)) { throw "NETGRID_CLEANUP_PLAN_MISSING: $planFile" }
$plan = Get-Content -LiteralPath $planFile -Raw -Encoding UTF8 | ConvertFrom-Json
if ($plan.schemaVersion -ne 1 -or $plan.repositoryRoot -ne $repository) { throw 'NETGRID_CLEANUP_PLAN_REPOSITORY_OR_SCHEMA_MISMATCH' }
if ($plan.minimumAgeDays -lt 0 -or $plan.minimumAgeDays -gt 3650) { throw 'NETGRID_CLEANUP_INVALID_AGE' }
$MinimumAgeDays = [int]$plan.minimumAgeDays
$chosen = if ($AllReady) { @($plan.entries | Where-Object { $_.status -eq 'ready' -and $_.kind -eq 'build' }) }
else {
  foreach ($requested in $Id) {
    if (@($plan.entries | Where-Object id -eq $requested).Count -ne 1) { throw "NETGRID_CLEANUP_UNKNOWN_ID: $requested" }
  }
  @($plan.entries | Where-Object { $_.id -in $Id })
}
foreach ($entry in $chosen) {
  if ($entry.status -eq 'blocked') { throw "NETGRID_CLEANUP_PROTECTED: $($entry.target): $($entry.reason)" }
  if ($entry.status -eq 'review' -and -not $ReviewConfirmed) { throw "NETGRID_CLEANUP_REVIEW_REQUIRED: $($entry.target). Inhalt prüfen, dann -ReviewConfirmed verwenden." }
}
$results = New-Object 'Collections.Generic.List[object]'
$chosenWorktrees = @($chosen | Where-Object kind -eq 'worktree')
$effectiveChosen = @($chosen | Where-Object {
  $candidate = $_
  $covering = @($chosenWorktrees | Where-Object {
    $candidate.target.StartsWith($_.target.TrimEnd([char[]]'\/') + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)
  })
  if ($covering.Count) {
    $results.Add([pscustomobject]@{ id = $candidate.id; kind = $candidate.kind; target = $candidate.target; status = 'covered'; reason = 'In der ausgewählten Worktree-Entfernung enthalten.'; bytes = $candidate.bytes })
    $false
  } else { $true }
})
# Worktrees last, nested paths first. A selected worktree covers its own outputs.
foreach ($entry in @($effectiveChosen | Sort-Object @{Expression={if ($_.kind -eq 'worktree') { 1 } else { 0 }}}, @{Expression={$_.target.Length};Descending=$true})) {
  # A possible interactive confirmation happens before revalidation, never after it.
  $proceed = $PSCmdlet.ShouldProcess($entry.target, $(if ($entry.kind -eq 'worktree') { 'Geprüften, nicht mehr benötigten Git-Worktree entfernen' } else { 'Geprüfte Arbeitsdateien endgültig löschen' }))
  $fresh = Get-Inventory @($entry.target)
  if ($fresh.commonGitDirectory -ne $plan.commonGitDirectory) { throw 'NETGRID_CLEANUP_DIFFERENT_GIT_REPOSITORY' }
  $matches = @($fresh.entries | Where-Object { $_.target -eq $entry.target -and $_.kind -eq $entry.kind })
  $result = [pscustomobject]@{ id = $entry.id; kind = $entry.kind; target = $entry.target; status = 'skipped'; reason = ''; bytes = $entry.bytes }
  if ($matches.Count -ne 1) { $result.reason = 'Pfad fehlt oder gehört nicht mehr zum aktuellen Kandidatenbestand. Neue Bestandsaufnahme erforderlich.' }
  else {
    $current = $matches[0]
    if ($current.status -eq 'blocked') { $result.reason = $current.reason }
    elseif ($entry.PSObject.Properties['ownerThreadId'] -eq $null -or $entry.ownerThreadId -ne $current.ownerThreadId) {
      $result.reason = 'Chatzuordnung fehlt im Plan oder wurde geändert. Neue Bestandsaufnahme erforderlich.'
    }
    elseif (-not $entry.fingerprint -or $entry.fingerprint -ne $current.fingerprint -or $entry.head -ne $current.head -or $entry.branch -ne $current.branch) {
      $result.reason = 'Inhalt, Dateibestand oder Git-Stand seit der Bestandsaufnahme verändert. Neue Bestandsaufnahme erforderlich.'
    } elseif ($current.status -eq 'review' -and -not $ReviewConfirmed) { $result.reason = 'Inhaltsprüfung fehlt.' }
    elseif ($proceed) {
      Assert-PlainParents $current.target
      $processScope = if ($current.kind -eq 'build') { $current.owner } else { $current.target }
      Assert-NoProcessReferences $processScope
      if ($current.kind -eq 'worktree') {
        $savedPreference = $ErrorActionPreference
        try {
          $ErrorActionPreference = 'Continue'
          $output = @(& git.exe -C $repository worktree remove -- $current.target 2>&1)
          $code = $LASTEXITCODE
        } finally { $ErrorActionPreference = $savedPreference }
        if ($code -ne 0) { throw "NETGRID_CLEANUP_GIT_REMOVE_FAILED: $($output -join "`n")" }
        if (Test-Path -LiteralPath $current.target) {
          $result.status = 'removed_with_remainders'
          $result.reason = 'Git-Registrierung entfernt; verbliebene Dateien benötigen eine eigene Prüfung.'
        } else { $result.status = 'removed'; $result.reason = 'Git-Worktree entfernt; Branch bleibt erhalten.' }
      } elseif ($current.kind -in @('build', 'temporary')) {
        # Current target and policy came from a fresh read-only discovery, never from plan-supplied roots.
        if ($current.owner) {
          $owner = [IO.Path]::GetFullPath($current.owner).TrimEnd([char[]]'\/')
          if (-not $current.target.StartsWith($owner + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'NETGRID_CLEANUP_UNSAFE_DELETE_BOUNDARY' }
        }
        Remove-Item -LiteralPath $current.target -Recurse -Force -ErrorAction Stop
        $result.status = 'removed'
        $result.reason = 'Ausgewählten, unveränderten Bestand gelöscht.'
      } else { throw 'NETGRID_CLEANUP_UNSUPPORTED_DELETE_KIND' }
    } else { $result.status = 'what_if'; $result.reason = 'Keine Löschung ausgeführt.' }
  }
  $results.Add($result)
}
$outcome = [pscustomobject]@{ mode = 'execute'; results = $results.ToArray() }
if ($PassThru) { return $outcome }
Show-Entries $outcome.results
Write-Host 'Nicht entfernte oder veränderte Einträge sind mit ihrem Grund ausgewiesen. Für einen neuen Stand das Skript ohne -Execute aufrufen.'
