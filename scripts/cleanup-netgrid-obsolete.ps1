<#
.SYNOPSIS
Prüft eine konkrete NETGRID-Löschliste; ohne -Execute wird nichts gelöscht.
.EXAMPLE
.\scripts\cleanup-netgrid-obsolete.ps1
.EXAMPLE
.\scripts\cleanup-netgrid-obsolete.ps1 -Execute -WhatIf
.EXAMPLE
.\scripts\cleanup-netgrid-obsolete.ps1 -Execute
#>
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
param(
  [string]$RepositoryRoot = (Join-Path $PSScriptRoot '..'),
  [string]$PlanPath = (Join-Path $PSScriptRoot 'cleanup-netgrid-obsolete.plan.json'),
  [switch]$Execute,
  [switch]$IncludeBranches,
  [switch]$PassThru
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Get-FullPath([string]$Path) {
  return [IO.Path]::GetFullPath($Path).TrimEnd([char[]]'\/')
}

function Test-Within([string]$Path, [string]$Root) {
  return (Get-FullPath $Path).StartsWith((Get-FullPath $Root) + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)
}

function Assert-NoReparseParents([string]$Path, [string]$Root) {
  $cursor = Get-FullPath $Path
  $boundary = Get-FullPath $Root
  if ($cursor -ne $boundary -and -not (Test-Within $cursor $boundary)) {
    throw "NETGRID_CLEANUP_PATH_OUTSIDE_ROOT: $cursor"
  }
  while ($true) {
    if (Test-Path -LiteralPath $cursor) {
      $item = Get-Item -LiteralPath $cursor -Force
      if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw "NETGRID_CLEANUP_REPARSE_PARENT: $cursor"
      }
    }
    if ($cursor -eq $boundary) { break }
    $cursor = Split-Path -Parent $cursor
  }
}

function Get-RepositoryPath([string]$RelativePath) {
  if ([IO.Path]::IsPathRooted($RelativePath)) { throw "NETGRID_CLEANUP_ABSOLUTE_RELATIVE_PATH: $RelativePath" }
  $target = Get-FullPath (Join-Path $script:repository $RelativePath)
  if (-not (Test-Within $target $script:repository)) { throw "NETGRID_CLEANUP_PATH_OUTSIDE_REPOSITORY: $target" }
  Assert-NoReparseParents $target $script:repository
  return $target
}

function Invoke-Git([string]$Directory, [string[]]$Arguments, [switch]$AllowFailure) {
  $savedPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    $output = @(& git -c core.quotepath=false -C $Directory @Arguments 2>&1)
    $code = $LASTEXITCODE
  } finally { $ErrorActionPreference = $savedPreference }
  $text = ($output | ForEach-Object { $_.ToString() }) -join "`n"
  if ($code -ne 0 -and -not $AllowFailure) {
    throw "NETGRID_CLEANUP_GIT_FAILED ($code): git $($Arguments -join ' ')`n$text"
  }
  return [pscustomobject]@{ code = $code; text = $text; lines = @($output | ForEach-Object { $_.ToString() }) }
}

function Get-RegisteredWorktrees {
  $records = New-Object 'Collections.Generic.List[object]'
  $record = @{}
  $rows = (Invoke-Git $script:repository @('worktree', 'list', '--porcelain')).lines
  foreach ($line in @($rows) + @('')) {
    if ($line -eq '') {
      if ($record.ContainsKey('worktree')) { $records.Add([pscustomobject]$record) }
      $record = @{}
    } elseif ($line -match '^(worktree|HEAD|branch|locked|prunable)(?: (.*))?$') {
      $value = if ($Matches.ContainsKey(2)) { $Matches[2] } else { '' }
      $record[$Matches[1]] = $value
    }
  }
  return $records.ToArray()
}

function Get-FileDigest([string]$Path) {
  return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Get-TreeFingerprint([string]$Path) {
  $root = Get-FullPath $Path
  $lines = New-Object 'Collections.Generic.List[string]'
  $files = New-Object 'Collections.Generic.List[object]'
  $pending = New-Object 'Collections.Generic.Stack[string]'
  $pending.Push($root)
  $bytes = [int64]0
  while ($pending.Count -gt 0) {
    $current = $pending.Pop()
    $item = Get-Item -LiteralPath $current -Force
    if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw "NETGRID_CLEANUP_REPARSE_ENTRY: $current" }
    $relative = if ($current -eq $root) { '.' } else { $current.Substring($root.Length + 1).Replace('\', '/') }
    if ($item.PSIsContainer) {
      $lines.Add("D`t$relative")
      foreach ($child in [IO.Directory]::EnumerateFileSystemEntries($current)) { $pending.Push($child) }
    } else {
      $digest = Get-FileDigest $current
      $length = [int64]$item.Length
      $lines.Add("F`t$relative`t$length`t$digest")
      $files.Add([pscustomobject]@{ path = $relative; sha256 = $digest; bytes = $length })
      $bytes += $length
    }
  }
  $ordered = $lines.ToArray()
  [Array]::Sort($ordered, [StringComparer]::Ordinal)
  $sha = [Security.Cryptography.SHA256]::Create()
  try { $digest = ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes(($ordered -join "`n") + "`n")))).Replace('-', '').ToLowerInvariant() }
  finally { $sha.Dispose() }
  return [pscustomobject]@{ fingerprint = $digest; bytes = $bytes; files = $files.ToArray() }
}

function Get-ProcessReferences([string]$Path) {
  $variants = @($Path, $Path.Replace('\', '/'), $Path.Replace('\', '\\'))
  return @($script:processes | Where-Object {
    $line = $_.CommandLine
    $found = $false
    if ($line) { foreach ($variant in $variants) { if ($line.IndexOf($variant, [StringComparison]::OrdinalIgnoreCase) -ge 0) { $found = $true; break } } }
    $found
  } | ForEach-Object { $_.ProcessId })
}

function Get-DependencyLinks([object[]]$Worktrees) {
  $node = Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1
  $helper = Join-Path $PSScriptRoot 'lib/netgrid-cleanup-links.mjs'
  $inputJson = ConvertTo-Json -InputObject @($Worktrees | Select-Object worktree) -Compress
  $inputFile = [IO.Path]::GetTempFileName()
  $savedPreference = $ErrorActionPreference
  try {
    # Windows PowerShell kann stdin abhängig von Console.InputEncoding mit BOM öffnen.
    [IO.File]::WriteAllText($inputFile, $inputJson, (New-Object Text.UTF8Encoding($false)))
    $ErrorActionPreference = 'Continue'
    $output = @(& $node.Source $helper $inputFile 2>&1)
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $savedPreference
    [IO.File]::Delete($inputFile)
  }
  if ($code -ne 0) { throw "NETGRID_CLEANUP_DEPENDENCY_LINK_SCAN_FAILED: $($output -join ' ')" }
  $decoded = ($output -join "`n") | ConvertFrom-Json
  foreach ($link in $decoded) {
    if (-not $link.PSObject.Properties['owner'] -or -not $link.PSObject.Properties['target']) { throw 'NETGRID_CLEANUP_INVALID_LINK_INVENTORY' }
    $link
  }
}

function Get-ReferenceFiles([string[]]$Patterns) {
  if ($Patterns.Count -eq 0) { return @() }
  $patternFile = [IO.Path]::GetTempFileName()
  try {
    [IO.File]::WriteAllText($patternFile, ($Patterns -join "`n") + "`n", (New-Object Text.UTF8Encoding($false)))
    $arguments = @('grep', '-l', '-I', '-F', '-f', $patternFile, '--', '.')
    foreach ($exception in $script:plan.referenceExceptions) { $arguments += ":(exclude)$exception" }
    $found = Invoke-Git $script:repository $arguments -AllowFailure
  } finally { [IO.File]::Delete($patternFile) }
  if ($found.code -gt 1) { throw "NETGRID_CLEANUP_REFERENCE_SCAN_FAILED: $($found.text)" }
  return @($found.lines | Where-Object { $_ -ne '' } | ForEach-Object {
    $file = Get-RepositoryPath $_
    [pscustomobject]@{ path = $_; content = [IO.File]::ReadAllText($file, [Text.Encoding]::UTF8) }
  })
}

function Get-References([string[]]$Patterns) {
  $found = New-Object 'Collections.Generic.List[string]'
  foreach ($file in $script:referenceFiles) {
    foreach ($pattern in $Patterns) {
      if ($file.content.IndexOf($pattern, [StringComparison]::OrdinalIgnoreCase) -ge 0) { $found.Add($file.path); break }
    }
  }
  return $found.ToArray()
}

function New-Result([string]$Kind, [string]$Target, [string]$Status, [string]$Reason, [int64]$Bytes = 0) {
  return [pscustomobject]@{ kind = $Kind; target = $Target; status = $Status; reason = $Reason; bytes = $Bytes }
}

function Test-Artifact($Entry) {
  $path = Get-RepositoryPath $Entry.path
  if (-not (Test-Path -LiteralPath $path)) { return New-Result 'artifact' $path 'absent' 'Bereits entfernt.' }
  $allowed = @($script:plan.artifactRoots | Where-Object { Test-Within $path (Get-RepositoryPath $_) })
  if ($allowed.Count -eq 0) { throw "NETGRID_CLEANUP_UNAPPROVED_ARTIFACT_ROOT: $path" }
  $references = @(Get-References @($Entry.referencePatterns))
  if ($references.Count -gt 0) { return New-Result 'artifact' $path 'skipped' "Aktueller Verweis: $($references -join ', ')" }
  if (@(Get-ProcessReferences $path).Count -gt 0) { return New-Result 'artifact' $path 'skipped' 'Laufender Prozess verwendet diesen Pfad.' }
  if ($Entry.kind -eq 'generated_card_image') {
    $script:imageManifest = Get-Content -LiteralPath (Get-RepositoryPath 'data/card-assets/maintenance-window/cards.images.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    $current = @($script:imageManifest.cards | Where-Object { $_.cardId -eq $Entry.cardId })
    if ($current.Count -ne 1) { return New-Result 'artifact' $path 'skipped' 'Karte ist nicht mehr eindeutig im Bildmanifest gebunden.' }
    $language = $current[0].PSObject.Properties[$Entry.locale]
    if (-not $language) { return New-Result 'artifact' $path 'skipped' 'Die aktuelle Bildfassung fehlt im Manifest.' }
    $boundPath = 'data/local-assets/card-images/' + $language.Value.file
    if ($boundPath -eq $Entry.path) { return New-Result 'artifact' $path 'skipped' 'Diese Datei ist inzwischen das aktuelle Kartenbild.' }
    if ($boundPath -ne $Entry.replacementPath -or $language.Value.sha256 -ne $Entry.replacementSha256) { return New-Result 'artifact' $path 'skipped' 'Die geprüfte Ersatzfassung hat sich geändert.' }
    $replacement = Get-RepositoryPath $boundPath
    if (-not (Test-Path -LiteralPath $replacement -PathType Leaf) -or (Get-FileDigest $replacement) -ne $Entry.replacementSha256) { return New-Result 'artifact' $path 'skipped' 'Die geprüfte Ersatzdatei fehlt oder ihr Hash weicht ab.' }
  }
  $snapshot = Get-TreeFingerprint $path
  if ($snapshot.fingerprint -ne $Entry.fingerprint) { return New-Result 'artifact' $path 'skipped' 'Inhalt oder Verzeichnisbestand seit der Prüfung verändert.' }
  return New-Result 'artifact' $path 'ready' $Entry.reason $snapshot.bytes
}

function Get-ReportLocation($Entry) {
  $roots = @($script:plan.reportRoots | Where-Object { $_.id -eq $Entry.rootId })
  if ($roots.Count -ne 1) { throw "NETGRID_CLEANUP_UNKNOWN_REPORT_ROOT: $($Entry.rootId)" }
  $root = $roots[0]
  if ($root.directory -notin @('docs/Berichte', 'docs/reviews')) { throw 'NETGRID_CLEANUP_UNAPPROVED_REPORT_DIRECTORY' }
  $owner = Get-FullPath $root.repositoryRoot
  $directory = Get-FullPath (Join-Path $owner $root.directory)
  if ([IO.Path]::IsPathRooted($Entry.path)) { throw 'NETGRID_CLEANUP_ABSOLUTE_REPORT_PATH' }
  $target = Get-FullPath (Join-Path $directory $Entry.path)
  if (-not (Test-Within $target $directory)) { throw "NETGRID_CLEANUP_REPORT_PATH_OUTSIDE_ROOT: $target" }
  Assert-NoReparseParents $target $owner
  if ([IO.Path]::GetExtension($target).ToLowerInvariant() -notin @('.md', '.html', '.txt')) { throw "NETGRID_CLEANUP_UNAPPROVED_REPORT_TYPE: $target" }
  return [pscustomobject]@{ root = $root; owner = $owner; target = $target }
}

function Test-Report($Entry) {
  $location = Get-ReportLocation $Entry
  $path = $location.target
  if (-not (Test-Path -LiteralPath $path)) { return New-Result 'report' $path 'absent' 'Bereits entfernt.' }
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "NETGRID_CLEANUP_REPORT_IS_NOT_A_FILE: $path" }
  $common = Invoke-Git $location.owner @('rev-parse', '--path-format=absolute', '--git-common-dir') -AllowFailure
  if ($common.code -ne 0 -or (Get-FullPath $common.text) -ne $script:commonGitDirectory) { return New-Result 'report' $path 'skipped' 'Quellcheckout gehört nicht mehr zum geprüften Repository.' }
  if ($location.owner -ne $script:repository) {
    $head = (Invoke-Git $location.owner @('rev-parse', 'HEAD')).text
    if ($head -ne $location.root.head) { return New-Result 'report' $path 'skipped' 'Quellstand des Entwicklungsberichts hat sich geändert.' }
    if ((Invoke-Git $script:repository @('merge-base', '--is-ancestor', $head, $script:plan.integrationBranch) -AllowFailure).code -ne 0) { return New-Result 'report' $path 'skipped' 'Quellarbeit ist nicht vollständig in main enthalten.' }
    if ((Invoke-Git $location.owner @('status', '--porcelain=v1', '-uall')).text -ne '') { return New-Result 'report' $path 'skipped' 'Quellcheckout enthält uncommittete oder neue Arbeit.' }
    if (@(Get-ProcessReferences $location.owner).Count -gt 0) { return New-Result 'report' $path 'skipped' 'Der zugehörige Worktree wird noch von einem Prozess verwendet.' }
  }
  if (@(Get-ProcessReferences $path).Count -gt 0) { return New-Result 'report' $path 'skipped' 'Laufender Prozess verwendet diesen Bericht.' }
  $references = @(Get-References @($Entry.referencePatterns))
  if ($references.Count -gt 0) { return New-Result 'report' $path 'skipped' "Aktueller Verbraucher: $($references -join ', ')" }
  foreach ($required in $Entry.requiresFiles) {
    $saved = Get-RepositoryPath $required.path
    if (-not (Test-Path -LiteralPath $saved -PathType Leaf) -or (Get-FileDigest $saved) -ne $required.sha256) { return New-Result 'report' $path 'skipped' 'Die gebundene Sicherung eines offenen Restpunkts fehlt oder wurde verändert.' }
    if ((Invoke-Git $script:repository @('cat-file', '-e', "HEAD:$($required.path)") -AllowFailure).code -ne 0 -or (Invoke-Git $script:repository @('diff', '--quiet', 'HEAD', '--', $required.path) -AllowFailure).code -ne 0) { return New-Result 'report' $path 'skipped' 'Der offene Restpunkt ist noch nicht unverändert in Git committed.' }
  }
  $body = [IO.File]::ReadAllText($path, [Text.Encoding]::UTF8)
  $plain = [regex]::Replace($body, '<(?:script|style)\b[^>]*>.*?</(?:script|style)>', ' ', 'IgnoreCase,Singleline')
  $plain = [Net.WebUtility]::HtmlDecode([regex]::Replace($plain, '<[^>]+>', ' '))
  if ($plain -match '(?i)\b40[\s-]*(?:Spiele|Partien|games|matches|Finalspiele)\b|\b40er[\s-]+(?:Paarungs|Metaserien|Spielserien)|\b40[\s-]*(?:Seed|Game)[\s-]*(?:Meta|Deck|Series)') { return New-Result 'report' $path 'skipped' '40er-Paarungs- oder Metaserienbericht bleibt erhalten.' }
  $snapshot = Get-TreeFingerprint $path
  if ($snapshot.fingerprint -ne $Entry.fingerprint) { return New-Result 'report' $path 'skipped' 'Berichtsinhalt seit der Einordnung verändert.' }
  return New-Result 'report' $path 'ready' $Entry.reason $snapshot.bytes
}

function Test-Worktree($Entry) {
  $path = Get-FullPath $Entry.path
  if (-not (Test-Within $path $script:plan.worktreeRoot)) { throw "NETGRID_CLEANUP_UNAPPROVED_WORKTREE_ROOT: $path" }
  Assert-NoReparseParents $path $script:plan.worktreeRoot
  if ($path -eq $script:repository -or @($script:plan.protectedWorktrees | Where-Object { (Get-FullPath $_) -eq $path }).Count -gt 0) { return New-Result 'worktree' $path 'skipped' 'Primärer oder ausdrücklich geschützter Arbeitsbereich.' }
  $current = @($script:worktrees | Where-Object { (Get-FullPath $_.worktree) -eq $path })
  if ($current.Count -eq 0) {
    if (Test-Path -LiteralPath $path) { return New-Result 'worktree' $path 'skipped' 'Pfad existiert, ist aber kein registrierter Worktree mehr.' }
    return New-Result 'worktree' $path 'absent' 'Bereits entfernt.'
  }
  if ($current[0].PSObject.Properties['locked']) { return New-Result 'worktree' $path 'skipped' 'Worktree ist gesperrt.' }
  if (@($script:worktrees | Where-Object { Test-Within $_.worktree $path }).Count -gt 0) { return New-Result 'worktree' $path 'skipped' 'Enthält einen weiteren registrierten Worktree.' }
  if ($current[0].HEAD -ne $Entry.head -or -not $current[0].PSObject.Properties['branch'] -or $current[0].branch -ne $Entry.branch) { return New-Result 'worktree' $path 'skipped' 'HEAD oder Branch hat sich seit der Prüfung geändert.' }
  $common = (Invoke-Git $path @('rev-parse', '--path-format=absolute', '--git-common-dir')).text
  if ((Get-FullPath $common) -ne $script:commonGitDirectory) { throw "NETGRID_CLEANUP_DIFFERENT_REPOSITORY: $path" }
  if ((Invoke-Git $script:repository @('merge-base', '--is-ancestor', $Entry.head, $script:plan.integrationBranch) -AllowFailure).code -ne 0) { return New-Result 'worktree' $path 'skipped' 'Commit ist nicht im aktuellen main enthalten.' }
  if ((Invoke-Git $path @('status', '--porcelain=v1', '-uall')).text -ne '') { return New-Result 'worktree' $path 'skipped' 'Enthält uncommittete oder neue nicht ignorierte Dateien.' }
  if (@(Get-ProcessReferences $path).Count -gt 0) { return New-Result 'worktree' $path 'skipped' 'Laufender Prozess verwendet diesen Worktree.' }
  $incoming = @($script:dependencyLinks | Where-Object { $_.owner -ne $path -and ($_.target -eq $path -or (Test-Within $_.target $path)) })
  if ($incoming.Count -gt 0) { return New-Result 'worktree' $path 'skipped' "Abhängigkeit eines anderen Worktrees: $($incoming[0].owner)" }
  $actualIgnored = @{}
  $ignored = (Invoke-Git $path @('ls-files', '--others', '--ignored', '--exclude-standard', '--directory')).lines
  foreach ($relative in $ignored) {
    if ($relative -eq '') { continue }
    if ($relative.TrimEnd('/') -match '(^|/)node_modules$') { continue }
    $localPath = Get-FullPath (Join-Path $path $relative)
    Assert-NoReparseParents $localPath $path
    if (-not (Test-Path -LiteralPath $localPath)) { return New-Result 'worktree' $path 'skipped' 'Ignorierter Bestand wurde während der Prüfung verändert.' }
    $snapshot = Get-TreeFingerprint $localPath
    foreach ($file in $snapshot.files) {
      $key = if ($file.path -eq '.') { $relative.TrimEnd('/') } else { $relative.TrimEnd('/') + '/' + $file.path }
      $actualIgnored[$key] = $file.sha256
    }
  }
  if ($actualIgnored.Count -ne @($Entry.ignoredFiles).Count) { return New-Result 'worktree' $path 'skipped' 'Ignorierte lokale Dateien sind hinzugekommen oder verschwunden.' }
  foreach ($file in $Entry.ignoredFiles) {
    if (-not $actualIgnored.ContainsKey($file.path) -or $actualIgnored[$file.path] -ne $file.sha256) { return New-Result 'worktree' $path 'skipped' "Ignorierte lokale Datei verändert: $($file.path)" }
  }
  return New-Result 'worktree' $path 'ready' $Entry.reason $Entry.bytes
}

function Test-Branch($Entry) {
  if (-not $IncludeBranches) { return New-Result 'branch' $Entry.name 'disabled' 'Branchlöschung nur mit -IncludeBranches.' }
  $ref = 'refs/heads/' + $Entry.name
  if (-not $Entry.name.StartsWith('codex/', [StringComparison]::Ordinal) -or $Entry.name -eq $script:plan.integrationBranch) { throw "NETGRID_CLEANUP_UNAPPROVED_BRANCH: $($Entry.name)" }
  $tip = Invoke-Git $script:repository @('rev-parse', '--verify', $ref) -AllowFailure
  if ($tip.code -ne 0) { return New-Result 'branch' $Entry.name 'absent' 'Branch existiert nicht mehr.' }
  if ($tip.text -ne $Entry.head) { return New-Result 'branch' $Entry.name 'skipped' 'Branch hat sich seit der Prüfung geändert.' }
  if ((Invoke-Git $script:repository @('merge-base', '--is-ancestor', $Entry.head, $script:plan.integrationBranch) -AllowFailure).code -ne 0) { return New-Result 'branch' $Entry.name 'skipped' 'Branch ist nicht vollständig in main enthalten.' }
  $checkedOut = @($script:worktrees | Where-Object { $_.PSObject.Properties['branch'] -and $_.branch -eq $ref })
  if ($checkedOut.Count -gt 0) { return New-Result 'branch' $Entry.name 'skipped' 'Branch ist noch in einem Worktree ausgecheckt.' }
  if ($script:remoteBranchNames -contains $Entry.name) { return New-Result 'branch' $Entry.name 'skipped' 'Ein gleichnamiger Remote-Branch wird erhalten.' }
  $upstream = (Invoke-Git $script:repository @('for-each-ref', '--format=%(upstream)', $ref)).text
  if ($upstream -ne '') { return New-Result 'branch' $Entry.name 'skipped' 'Branch besitzt einen Upstream.' }
  $lastUse = (Invoke-Git $script:repository @('reflog', 'show', '-1', '--format=%gD', '--date=unix', $ref)).text
  if ($lastUse -notmatch '@\{([0-9]+)\}') { return New-Result 'branch' $Entry.name 'skipped' 'Letzte protokollierte Git-Nutzung ist nicht bestimmbar.' }
  $lastUseUtc = ([datetime]'1970-01-01T00:00:00Z').ToUniversalTime().AddSeconds([double]$Matches[1])
  if ($lastUseUtc -gt [datetime]::UtcNow.AddDays(-3)) { return New-Result 'branch' $Entry.name 'skipped' 'Letzte protokollierte Git-Nutzung liegt weniger als drei Tage zurück.' }
  return New-Result 'branch' $Entry.name 'ready' 'In main integriert, kein Remote/Upstream, seit mindestens drei Tagen keine protokollierte Git-Nutzung.'
}

if (-not (Test-Path -LiteralPath $PlanPath -PathType Leaf)) { throw "NETGRID_CLEANUP_PLAN_MISSING: $PlanPath" }
$script:plan = Get-Content -LiteralPath $PlanPath -Raw -Encoding UTF8 | ConvertFrom-Json
if ($script:plan.schemaVersion -ne 1) { throw 'NETGRID_CLEANUP_UNKNOWN_PLAN_SCHEMA' }
$script:repository = Get-FullPath $RepositoryRoot
if ($script:repository -ne (Get-FullPath $script:plan.repositoryRoot)) { throw 'NETGRID_CLEANUP_REPOSITORY_DOES_NOT_MATCH_PLAN' }
Assert-NoReparseParents $script:repository $script:repository
if ((Invoke-Git $script:repository @('rev-parse', '--show-toplevel')).text.Replace('/', '\') -ne $script:repository.Replace('/', '\')) { throw 'NETGRID_CLEANUP_NOT_REPOSITORY_ROOT' }
if ((Invoke-Git $script:repository @('branch', '--show-current')).text -ne $script:plan.integrationBranch) { throw 'NETGRID_CLEANUP_PRIMARY_CHECKOUT_MUST_BE_ON_MAIN' }
if ((Invoke-Git $script:repository @('merge-base', '--is-ancestor', $script:plan.baseCommit, $script:plan.integrationBranch) -AllowFailure).code -ne 0) { throw 'NETGRID_CLEANUP_PLAN_BASE_NOT_IN_MAIN' }
# Alle Löschgrenzen werden vor der ersten Mutation geprüft.
foreach ($artifact in $script:plan.artifacts) {
  $target = Get-RepositoryPath $artifact.path
  if (@($script:plan.artifactRoots | Where-Object { Test-Within $target (Get-RepositoryPath $_) }).Count -eq 0) { throw "NETGRID_CLEANUP_UNAPPROVED_ARTIFACT_ROOT: $target" }
}
foreach ($report in $script:plan.reports) { $null = Get-ReportLocation $report }
foreach ($worktree in $script:plan.worktrees) {
  if (-not (Test-Within $worktree.path $script:plan.worktreeRoot)) { throw "NETGRID_CLEANUP_UNAPPROVED_WORKTREE_ROOT: $($worktree.path)" }
  Assert-NoReparseParents $worktree.path $script:plan.worktreeRoot
}
foreach ($branch in $script:plan.branches) {
  if (-not $branch.name.StartsWith('codex/', [StringComparison]::Ordinal)) { throw "NETGRID_CLEANUP_UNAPPROVED_BRANCH: $($branch.name)" }
}
$script:commonGitDirectory = Get-FullPath (Invoke-Git $script:repository @('rev-parse', '--path-format=absolute', '--git-common-dir')).text
$script:worktrees = @(Get-RegisteredWorktrees)
$script:processes = @(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.Name -match '^(node|dotnet|python|python3|git|git-remote-https|pwsh|powershell|codex)\.exe$' })
$script:dependencyLinks = @(Get-DependencyLinks $script:worktrees)
$patterns = New-Object 'Collections.Generic.List[string]'
foreach ($artifact in $script:plan.artifacts) { foreach ($pattern in $artifact.referencePatterns) { $patterns.Add($pattern) } }
foreach ($report in $script:plan.reports) { foreach ($pattern in $report.referencePatterns) { $patterns.Add($pattern) } }
$script:referenceFiles = @(Get-ReferenceFiles $patterns.ToArray())
$script:imageManifest = $null
if (@($script:plan.artifacts | Where-Object { $_.kind -eq 'generated_card_image' }).Count -gt 0) {
  $script:imageManifest = Get-Content -LiteralPath (Get-RepositoryPath 'data/card-assets/maintenance-window/cards.images.json') -Raw -Encoding UTF8 | ConvertFrom-Json
}
$script:remoteBranchNames = @()
if ($IncludeBranches) {
  $remote = Invoke-Git $script:repository @('ls-remote', '--heads', 'origin')
  $script:remoteBranchNames = @($remote.lines | ForEach-Object { if ($_ -match '\srefs/heads/(.+)$') { $Matches[1] } })
}

$results = New-Object 'Collections.Generic.List[object]'
foreach ($report in $script:plan.reports) {
  $result = Test-Report $report
  if ($result.status -eq 'ready' -and $Execute) {
    if ($PSCmdlet.ShouldProcess($result.target, 'Freigegebenen obsoleten Bericht löschen')) {
      $result = Test-Report $report
      if ($result.status -eq 'ready') {
        $target = (Get-ReportLocation $report).target
        Remove-Item -LiteralPath $target -Force
        $result.status = 'removed'
      }
    } else { $result.status = 'what_if' }
  }
  $results.Add($result)
}
foreach ($artifact in $script:plan.artifacts) {
  $result = Test-Artifact $artifact
  if ($result.status -eq 'ready' -and $Execute) {
    if ($PSCmdlet.ShouldProcess($result.target, 'Geprüftes obsoletes Artefakt löschen')) {
      # Die erneute Prüfung liegt unmittelbar vor der Mutation.
      $result = Test-Artifact $artifact
      if ($result.status -eq 'ready') {
        $target = Get-RepositoryPath $artifact.path
        Remove-Item -LiteralPath $target -Recurse -Force
        $result.status = 'removed'
      }
    } else { $result.status = 'what_if' }
  }
  $results.Add($result)
}
foreach ($worktree in @($script:plan.worktrees | Sort-Object { $_.path.Length } -Descending)) {
  $result = Test-Worktree $worktree
  if ($result.status -eq 'ready' -and $Execute) {
    if ($PSCmdlet.ShouldProcess($result.target, 'Sauberen integrierten Git-Worktree entfernen')) {
      $script:worktrees = @(Get-RegisteredWorktrees)
      $script:processes = @(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.Name -match '^(node|dotnet|python|python3|git|git-remote-https|pwsh|powershell|codex)\.exe$' })
      $result = Test-Worktree $worktree
      if ($result.status -eq 'ready') {
        # Git entfernt den Checkout. Es gibt keinen Force- oder Remove-Item-Ersatzpfad.
        $null = Invoke-Git $script:repository @('worktree', 'remove', '--', $result.target)
        if (Test-Path -LiteralPath $result.target) {
          $result.status = 'removed_with_remainders'
          $result.reason = 'Git-Registrierung entfernt; Git hat Pfadreste zurückgelassen. Diese werden nicht pauschal gelöscht.'
        } else { $result.status = 'removed' }
      }
    } else { $result.status = 'what_if' }
  }
  $results.Add($result)
}
$script:worktrees = @(Get-RegisteredWorktrees)
foreach ($branch in $script:plan.branches) {
  $result = Test-Branch $branch
  if ($result.status -eq 'ready' -and $Execute) {
    if ($PSCmdlet.ShouldProcess($result.target, 'Vollständig integrierten lokalen Branch löschen')) {
      $result = Test-Branch $branch
      if ($result.status -eq 'ready') {
        $null = Invoke-Git $script:repository @('branch', '-d', '--', $branch.name)
        $result.status = 'removed'
      }
    } else { $result.status = 'what_if' }
  }
  $results.Add($result)
}
$summary = [pscustomobject]@{
  mode = $(if ($Execute) { 'execute' } else { 'preview' })
  repository = $script:repository
  planDate = $script:plan.auditedAt
  ready = @($results | Where-Object { $_.status -eq 'ready' }).Count
  removed = @($results | Where-Object { $_.status -eq 'removed' }).Count
  skipped = @($results | Where-Object { $_.status -eq 'skipped' }).Count
  results = $results.ToArray()
}
if ($PassThru) { return $summary }
$mode = if ($Execute) { 'Ausführung' } else { 'Vorschau: Es wird nichts gelöscht' }
Write-Host "NETGRID-Bereinigung – $mode"
Write-Host "Prüfliste: $($script:plan.auditedAt) | Repository: $script:repository"
$results | Select-Object @{Name='Art';Expression={$_.kind}}, @{Name='Status';Expression={$_.status}}, @{Name='GiB';Expression={[math]::Round($_.bytes / 1GB, 3)}}, @{Name='Ziel';Expression={$_.target}}, @{Name='Grund';Expression={$_.reason}} | Format-Table -Wrap
Write-Host "Bereit: $($summary.ready) | Entfernt: $($summary.removed) | Geschützt/übersprungen: $($summary.skipped)"
if (-not $Execute) { Write-Host 'Löschen: dasselbe Skript mit -Execute. Optional zusätzlich -IncludeBranches; -WhatIf bleibt eine Vorschau.' }
