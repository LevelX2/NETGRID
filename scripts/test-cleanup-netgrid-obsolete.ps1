[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$cleanupScript = Join-Path $PSScriptRoot 'cleanup-netgrid-obsolete.ps1'
$testRoot = Join-Path ([IO.Path]::GetTempPath()) ('netgrid-cleanup-tests-' + [guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $testRoot
$passed = 0

function Assert-True([bool]$Condition, [string]$Message) {
  if (-not $Condition) { throw "TEST_FAILED: $Message" }
}

function Invoke-FixtureGit([string]$Directory, [string[]]$Arguments) {
  $savedPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    $output = @(& git.exe -c commit.gpgsign=false -C $Directory @Arguments 2>&1)
    $code = $LASTEXITCODE
  } finally { $ErrorActionPreference = $savedPreference }
  if ($code -ne 0) { throw "Fixture-Git fehlgeschlagen: $($output -join ' ')" }
  return ($output -join "`n")
}

function Write-Utf8([string]$Path, [string]$Value) {
  $parent = Split-Path -Parent $Path
  if (-not (Test-Path -LiteralPath $parent)) { $null = New-Item -ItemType Directory -Path $parent -Force }
  [IO.File]::WriteAllText($Path, $Value, (New-Object Text.UTF8Encoding($false)))
}

function Hash([string]$Value) {
  $sha = [Security.Cryptography.SHA256]::Create()
  try { return ([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($Value)))).Replace('-', '').ToLowerInvariant() }
  finally { $sha.Dispose() }
}

function Save-Plan($Fixture) {
  Write-Utf8 $Fixture.planPath ($Fixture.plan | ConvertTo-Json -Depth 20)
}

function New-Fixture([string]$Name) {
  $area = Join-Path $testRoot $Name
  $repository = Join-Path $area 'repository with spaces'
  $worktreeRoot = Join-Path $area 'worktrees'
  $worktree = Join-Path $worktreeRoot 'completed task'
  $null = New-Item -ItemType Directory -Path $repository -Force
  $null = New-Item -ItemType Directory -Path $worktreeRoot
  $null = Invoke-FixtureGit $repository @('init', '-b', 'main')
  $null = Invoke-FixtureGit $repository @('config', 'user.name', 'NETGRID Cleanup Test')
  $null = Invoke-FixtureGit $repository @('config', 'user.email', 'cleanup@example.invalid')
  Write-Utf8 (Join-Path $repository '.gitignore') "tmp/`nnode_modules/`ndata/local/`ndocs/Berichte/`n"
  Write-Utf8 (Join-Path $repository 'source.txt') "Original source`n"
  $null = Invoke-FixtureGit $repository @('add', '--', '.gitignore', 'source.txt')
  $null = Invoke-FixtureGit $repository @('commit', '-m', 'fixture')
  $head = Invoke-FixtureGit $repository @('rev-parse', 'HEAD')
  $null = Invoke-FixtureGit $repository @('branch', 'codex/completed-task')
  $null = Invoke-FixtureGit $repository @('worktree', 'add', $worktree, 'codex/completed-task')
  $oldFile = Join-Path $repository 'tmp/obsolete.txt'
  $body = "Disposable output`n"
  Write-Utf8 $oldFile $body
  $sha = (Get-FileHash -LiteralPath $oldFile -Algorithm SHA256).Hash.ToLowerInvariant()
  $length = (Get-Item -LiteralPath $oldFile).Length
  $plan = [ordered]@{
    schemaVersion = 1
    auditedAt = '2026-12-02'
    repositoryRoot = $repository
    baseCommit = $head
    integrationBranch = 'main'
    worktreeRoot = $worktreeRoot
    protectedWorktrees = @($repository)
    artifactRoots = @('tmp')
    referenceExceptions = @()
    reportRoots = @(@{ id = 'main-reports'; repositoryRoot = $repository; directory = 'docs/Berichte'; head = $head })
    reports = @()
    artifacts = @([ordered]@{ kind = 'temporary_output'; path = 'tmp/obsolete.txt'; fingerprint = (Hash "F`t.`t$length`t$sha`n"); bytes = $length; referencePatterns = @('tmp/obsolete.txt'); reason = 'Geprüfte Testausgabe.' })
    worktrees = @([ordered]@{ path = $worktree; branch = 'refs/heads/codex/completed-task'; head = $head; bytes = 16; ignoredFiles = @(); reason = 'Integrierte Fixture.' })
    branches = @()
  }
  $fixture = [pscustomobject]@{ area = $area; repository = $repository; worktree = $worktree; worktreeRoot = $worktreeRoot; oldFile = $oldFile; plan = $plan; planPath = (Join-Path $area 'plan.json') }
  Save-Plan $fixture
  return $fixture
}

function Run-Cleanup($Fixture, [switch]$Execute, [switch]$WhatIfMode, [switch]$IncludeBranches) {
  $arguments = @{ RepositoryRoot = $Fixture.repository; PlanPath = $Fixture.planPath; PassThru = $true }
  if ($Execute) { $arguments.Execute = $true }
  if ($WhatIfMode) { $arguments.WhatIf = $true }
  if ($IncludeBranches) { $arguments.IncludeBranches = $true }
  return & $cleanupScript @arguments
}

function Pass([string]$Name) { $script:passed++; Write-Host "OK $Name" }

try {
  $f = New-Fixture 'utf8-bom transport'
  Write-Utf8 (Join-Path $f.repository 'source.txt') 'Current input: tmp/obsolete.txt'
  $previousOutputEncoding = $OutputEncoding
  $previousConsoleInputEncoding = [Console]::InputEncoding
  $previousConsoleOutputEncoding = [Console]::OutputEncoding
  $callerOutputEncoding = New-Object Text.UTF8Encoding($true)
  try {
    $OutputEncoding = $callerOutputEncoding
    foreach ($inputBom in @($true, $false)) {
      foreach ($outputBom in @($true, $false)) {
        [Console]::InputEncoding = New-Object Text.UTF8Encoding($inputBom)
        [Console]::OutputEncoding = New-Object Text.UTF8Encoding($outputBom)
        $result = Run-Cleanup $f
        Assert-True ([object]::ReferenceEquals($OutputEncoding, $callerOutputEncoding)) 'Die Aufruferkodierung bleibt unverändert.'
        Assert-True (([Console]::InputEncoding.GetPreamble().Length -gt 0) -eq $inputBom) 'Die Konsoleneingabekodierung bleibt unverändert.'
        Assert-True (([Console]::OutputEncoding.GetPreamble().Length -gt 0) -eq $outputBom) 'Die Konsolenausgabekodierung bleibt unverändert.'
        Assert-True (@($result.results | Where-Object { $_.kind -eq 'artifact' -and $_.status -eq 'skipped' -and $_.reason -like 'Aktueller Verweis:*' }).Count -eq 1) 'Auch das erste Suchmuster bleibt ohne Transport-BOM wirksam.'
        Assert-True (Test-Path -LiteralPath $f.oldFile) 'Die Kodierungsprüfung ist schreibfrei.'
        Assert-True (Test-Path -LiteralPath $f.worktree) 'Die Worktree-Liste wird auch bei BOM-Kodierung des Aufrufers gelesen.'
      }
    }
  } finally {
    $OutputEncoding = $previousOutputEncoding
    [Console]::InputEncoding = $previousConsoleInputEncoding
    [Console]::OutputEncoding = $previousConsoleOutputEncoding
  }
  Pass 'Native JSON- und Suchmusterübergabe ist unabhängig von Aufrufer- und Konsolenkodierungen'

  $f = New-Fixture 'preview'
  $result = Run-Cleanup $f
  Assert-True ($result.ready -eq 2) 'Vorschau erkennt Artefakt und Worktree.'
  Assert-True (Test-Path -LiteralPath $f.oldFile) 'Vorschau lässt die Datei liegen.'
  Assert-True (Test-Path -LiteralPath $f.worktree) 'Vorschau lässt den Worktree liegen.'
  $result = Run-Cleanup $f -Execute -WhatIfMode
  Assert-True (@($result.results | Where-Object { $_.status -eq 'what_if' }).Count -eq 2) 'WhatIf erfasst beide Mutationen.'
  Assert-True (Test-Path -LiteralPath $f.oldFile) 'WhatIf löscht keine Datei.'
  Assert-True (Test-Path -LiteralPath $f.worktree) 'WhatIf entfernt keinen Worktree.'
  Pass 'Vorschau und WhatIf sind schreibfrei'

  $f = New-Fixture 'delete and junction'
  $shared = Join-Path $f.area 'shared dependencies'
  $null = New-Item -ItemType Directory -Path $shared
  $sentinel = Join-Path $shared 'keep.txt'
  Write-Utf8 $sentinel 'Shared dependencies must survive.'
  $null = New-Item -ItemType Junction -Path (Join-Path $f.worktree 'node_modules') -Target $shared
  $result = Run-Cleanup $f -Execute
  Assert-True (-not (Test-Path -LiteralPath $f.oldFile)) 'Freigegebenes Artefakt wurde gelöscht.'
  $list = Invoke-FixtureGit $f.repository @('worktree', 'list', '--porcelain')
  Assert-True (-not $list.Contains($f.worktree.Replace('\', '/'))) 'Git hat den freigegebenen Worktree entfernt.'
  Assert-True (Test-Path -LiteralPath $sentinel) 'Junction-Ziel außerhalb des Worktrees bleibt erhalten.'
  Assert-True ((Invoke-FixtureGit $f.repository @('rev-parse', 'main')) -eq $f.plan.baseCommit) 'Main wird nicht verändert.'
  Pass 'Echte Löschung über Git erhält externe Junction-Ziele'

  $f = New-Fixture 'changed file'
  Write-Utf8 $f.oldFile 'New work after the audit.'
  $result = Run-Cleanup $f -Execute
  Assert-True (Test-Path -LiteralPath $f.oldFile) 'Geänderte Datei bleibt erhalten.'
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'artifact' -and $_.status -eq 'skipped' }).Count -eq 1) 'Geänderter Hash wird sichtbar gemeldet.'
  Pass 'Nachträglich veränderte Dateien werden geschützt'

  $f = New-Fixture 'ignored database'
  $database = Join-Path $f.worktree 'data/local/unsaved.sqlite'
  Write-Utf8 $database 'Local data, even when ignored.'
  $result = Run-Cleanup $f -Execute
  Assert-True (Test-Path -LiteralPath $database) 'Neue ignorierte Datenbank bleibt erhalten.'
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'worktree' -and $_.status -eq 'skipped' }).Count -eq 1) 'Zusätzlicher ignorierter Bestand blockiert Worktree-Löschung.'
  Pass 'Ignorierte lokale Daten verhindern Worktree-Löschung'

  $f = New-Fixture 'dirty worktree'
  Write-Utf8 (Join-Path $f.worktree 'source.txt') 'Uncommitted work.'
  $result = Run-Cleanup $f -Execute
  Assert-True (Test-Path -LiteralPath $f.worktree) 'Uncommittete Arbeit bleibt erhalten.'
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'worktree' -and $_.status -eq 'skipped' }).Count -eq 1) 'Dirty Worktree wird gemeldet.'
  Pass 'Uncommittete Arbeit verhindert Worktree-Löschung'

  $f = New-Fixture 'incoming dependency'
  $consumer = Join-Path $f.worktreeRoot 'still needed'
  $null = Invoke-FixtureGit $f.repository @('worktree', 'add', '--detach', $consumer, 'main')
  $provider = Join-Path $f.worktree 'node_modules'
  $null = New-Item -ItemType Directory -Path $provider
  Write-Utf8 (Join-Path $provider 'keep.txt') 'Used by another worktree.'
  $null = New-Item -ItemType Junction -Path (Join-Path $consumer 'node_modules') -Target $provider
  $result = Run-Cleanup $f -Execute
  Assert-True (Test-Path -LiteralPath $f.worktree) 'Genutzter Abhängigkeitsanbieter bleibt erhalten.'
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'worktree' -and $_.reason -like 'Abhängigkeit*' }).Count -eq 1) 'Eingehende Junction wird diagnostiziert.'
  Pass 'Geteilte Abhängigkeiten anderer Worktrees bleiben erhalten'

  $f = New-Fixture 'path escape'
  $outside = Join-Path $f.area 'outside.txt'
  Write-Utf8 $outside 'Never delete outside the repository.'
  $f.plan.artifacts[0].path = '../outside.txt'
  Save-Plan $f
  $rejected = $false
  try { $null = Run-Cleanup $f -Execute } catch { $rejected = $_.Exception.Message -like '*NETGRID_CLEANUP_PATH_OUTSIDE_REPOSITORY*' }
  Assert-True $rejected 'Pfad außerhalb des Repositories wird abgewiesen.'
  Assert-True (Test-Path -LiteralPath $outside) 'Datei außerhalb bleibt erhalten.'
  Assert-True (Test-Path -LiteralPath $f.worktree) 'Fehlerhafter Plan verändert auch andere Ziele nicht.'
  Pass 'Pfadgrenzen werden vor Mutationen geprüft'

  $f = New-Fixture 'changed head'
  Write-Utf8 (Join-Path $f.worktree 'source.txt') 'New committed work.'
  $null = Invoke-FixtureGit $f.worktree @('add', '--', 'source.txt')
  $null = Invoke-FixtureGit $f.worktree @('commit', '-m', 'new independent work')
  $f.plan.worktrees[0].head = Invoke-FixtureGit $f.worktree @('rev-parse', 'HEAD')
  Save-Plan $f
  $result = Run-Cleanup $f -Execute
  Assert-True (Test-Path -LiteralPath $f.worktree) 'Nicht integrierter Commit bleibt erhalten.'
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'worktree' -and $_.reason -like 'Commit ist nicht*' }).Count -eq 1) 'Ancestor-Prüfung blockiert nicht integrierten Stand.'
  Pass 'Nicht integrierte Commits werden geschützt'

  $f = New-Fixture 'current image protection'
  $imageDirectory = 'data/local-assets/card-images/generated-maintenance-window'
  $oldImage = Join-Path $f.repository ($imageDirectory + '/old-de.png')
  $replacement = Join-Path $f.repository ($imageDirectory + '/current-de.png')
  Write-Utf8 $oldImage "Disposable output`n"
  Write-Utf8 $replacement 'Current card image.'
  $replacementSha = (Get-FileHash -LiteralPath $replacement -Algorithm SHA256).Hash.ToLowerInvariant()
  $manifestPath = Join-Path $f.repository 'data/card-assets/maintenance-window/cards.images.json'
  $manifest = @{ cards = @(@{ cardId = 1; de = @{ file = 'generated-maintenance-window/current-de.png'; sha256 = $replacementSha } }) }
  Write-Utf8 $manifestPath ($manifest | ConvertTo-Json -Depth 10)
  $f.plan.artifactRoots += $imageDirectory
  $entry = $f.plan.artifacts[0]
  $entry.kind = 'generated_card_image'
  $entry.path = $imageDirectory + '/old-de.png'
  $entry.referencePatterns = @($entry.path)
  $entry.cardId = 1
  $entry.locale = 'de'
  $entry.replacementPath = $imageDirectory + '/current-de.png'
  $entry.replacementSha256 = $replacementSha
  Save-Plan $f
  $result = Run-Cleanup $f
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'artifact' -and $_.status -eq 'ready' }).Count -eq 1) 'Ungebundenes Bild mit geprüftem Ersatz ist löschbar.'
  $manifest.cards[0].de.file = 'generated-maintenance-window/old-de.png'
  Write-Utf8 $manifestPath ($manifest | ConvertTo-Json -Depth 10)
  $result = Run-Cleanup $f -Execute
  Assert-True (Test-Path -LiteralPath $oldImage) 'Inzwischen aktuell gebundenes Kartenbild bleibt erhalten.'
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'artifact' -and $_.reason -like 'Diese Datei ist inzwischen*' }).Count -eq 1) 'Neue aktuelle Bindung wird erkannt.'
  Pass 'Aktuelle Kartenbildbindungen werden vor jeder Löschung erneut gelesen'

  $f = New-Fixture 'branch cleanup'
  $bare = Join-Path $f.area 'remote.git'
  $null = New-Item -ItemType Directory -Path $bare
  $null = Invoke-FixtureGit $bare @('init', '--bare')
  $null = Invoke-FixtureGit $f.repository @('remote', 'add', 'origin', $bare)
  $active = Join-Path $f.worktreeRoot 'active task'
  $null = Invoke-FixtureGit $f.repository @('worktree', 'add', '-b', 'codex/active-task', $active)
  $f.plan.branches = @(
    @{ name = 'codex/completed-task'; head = $f.plan.baseCommit },
    @{ name = 'codex/active-task'; head = $f.plan.baseCommit }
  )
  Save-Plan $f
  $preview = Run-Cleanup $f
  Assert-True (@($preview.results | Where-Object { $_.kind -eq 'branch' -and $_.status -eq 'disabled' }).Count -eq 2) 'Ohne -IncludeBranches ist die Branchlöschung deaktiviert.'
  $result = Run-Cleanup $f -Execute -IncludeBranches
  $remaining = Invoke-FixtureGit $f.repository @('branch', '--format=%(refname:short)')
  Assert-True (-not $remaining.Contains('codex/completed-task')) 'Nach Entfernung des Worktrees wird der frisch integrierte Branch sofort gelöscht.'
  Assert-True ($remaining.Contains('codex/active-task')) 'Ein ausgecheckter Branch bleibt erhalten.'
  Assert-True (@($result.results | Where-Object { $_.target -eq 'codex/active-task' -and $_.status -eq 'skipped' }).Count -eq 1) 'Der aktive Branch wird als übersprungen gemeldet.'
  Pass 'Optionale Branchlöschung ohne Wartefrist schützt ausgecheckte Branches'

  $f = New-Fixture 'report retention'
  $reportFile = Join-Path $f.repository 'docs/Berichte/closed-implementation.md'
  $reportText = "# Abgeschlossene Umsetzung`nDie Korrektur ist integriert und durch Tests gesichert.`n"
  Write-Utf8 $reportFile $reportText
  $reportSha = (Get-FileHash -LiteralPath $reportFile -Algorithm SHA256).Hash.ToLowerInvariant()
  $reportLength = (Get-Item -LiteralPath $reportFile).Length
  $f.plan.reports = @(@{ rootId = 'main-reports'; path = 'closed-implementation.md'; fingerprint = (Hash "F`t.`t$reportLength`t$reportSha`n"); bytes = $reportLength; referencePatterns = @('docs/Berichte/closed-implementation.md'); requiresFiles = @(); reason = 'Abgeschlossener freigegebener Entwicklungsbericht.' })
  Save-Plan $f
  $result = Run-Cleanup $f
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'report' -and $_.status -eq 'ready' }).Count -eq 1) 'Abgeschlossener Bericht wird vorgeschlagen.'
  $result = Run-Cleanup $f -Execute
  Assert-True (-not (Test-Path -LiteralPath $reportFile)) 'Freigegebener Bericht wird tatsächlich gelöscht.'
  Pass 'Freigegebene Entwicklungsberichte werden geprüft entfernt'

  $f = New-Fixture 'forty game report'
  $reportFile = Join-Path $f.repository 'docs/Berichte/pairing.md'
  $reportText = "# Paarung`n40 Spiele und ihre Deckauswertung.`n"
  Write-Utf8 $reportFile $reportText
  $reportSha = (Get-FileHash -LiteralPath $reportFile -Algorithm SHA256).Hash.ToLowerInvariant()
  $reportLength = (Get-Item -LiteralPath $reportFile).Length
  $f.plan.reports = @(@{ rootId = 'main-reports'; path = 'pairing.md'; fingerprint = (Hash "F`t.`t$reportLength`t$reportSha`n"); bytes = $reportLength; referencePatterns = @('docs/Berichte/pairing.md'); requiresFiles = @(); reason = 'Absichtlich falsch eingeordnete Fixture.' })
  Save-Plan $f
  $result = Run-Cleanup $f -Execute
  Assert-True (Test-Path -LiteralPath $reportFile) '40er-Bericht wird auch bei fehlerhafter Kandidatenliste erhalten.'
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'report' -and $_.reason -like '40er-*' }).Count -eq 1) '40er-Schutz wird sichtbar gemeldet.'
  Pass '40er-Paarungsberichte bleiben erhalten'

  $f = New-Fixture 'open finding prerequisite'
  $reportFile = Join-Path $f.repository 'docs/Berichte/review.md'
  Write-Utf8 $reportFile 'Review with one open finding.'
  $reportSha = (Get-FileHash -LiteralPath $reportFile -Algorithm SHA256).Hash.ToLowerInvariant()
  $reportLength = (Get-Item -LiteralPath $reportFile).Length
  $f.plan.reports = @(@{ rootId = 'main-reports'; path = 'review.md'; fingerprint = (Hash "F`t.`t$reportLength`t$reportSha`n"); bytes = $reportLength; referencePatterns = @('docs/Berichte/review.md'); requiresFiles = @(@{ path = 'missing-activity.md'; sha256 = 'not-saved' }); reason = 'Review benötigt einen gesicherten Restpunkt.' })
  Save-Plan $f
  $result = Run-Cleanup $f -Execute
  Assert-True (Test-Path -LiteralPath $reportFile) 'Review bleibt erhalten, solange der Restpunkt nicht gesichert ist.'
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'report' -and $_.reason -like 'Die gebundene Sicherung*' }).Count -eq 1) 'Fehlende Sicherung ist diagnostiziert.'
  $activityFile = Join-Path $f.repository 'missing-activity.md'
  Write-Utf8 $activityFile 'A concrete remaining task.'
  $f.plan.reports[0].requiresFiles[0].sha256 = (Get-FileHash -LiteralPath $activityFile -Algorithm SHA256).Hash.ToLowerInvariant()
  $null = Invoke-FixtureGit $f.repository @('add', '--', 'missing-activity.md')
  Save-Plan $f
  $result = Run-Cleanup $f -Execute
  Assert-True (Test-Path -LiteralPath $reportFile) 'Nur gestagte Restpunkte reichen noch nicht als Sicherung.'
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'report' -and $_.reason -like 'Der offene Restpunkt ist noch nicht*' }).Count -eq 1) 'Fehlender Commit ist diagnostiziert.'
  $null = Invoke-FixtureGit $f.repository @('commit', '-m', 'save remaining task')
  $result = Run-Cleanup $f -Execute
  Assert-True (-not (Test-Path -LiteralPath $reportFile)) 'Ein unverändert committeter Restpunkt erfüllt die Sicherung.'
  Pass 'Offene Restpunkte müssen vor der Berichtslöschung gesichert sein'

  $f = New-Fixture 'active report checkout'
  $reportFile = Join-Path $f.worktree 'docs/Berichte/implementation.md'
  Write-Utf8 $reportFile 'An approved historical implementation report.'
  $reportSha = (Get-FileHash -LiteralPath $reportFile -Algorithm SHA256).Hash.ToLowerInvariant()
  $reportLength = (Get-Item -LiteralPath $reportFile).Length
  $f.plan.reportRoots[0].repositoryRoot = $f.worktree
  $f.plan.reports = @(@{ rootId = 'main-reports'; path = 'implementation.md'; fingerprint = (Hash "F`t.`t$reportLength`t$reportSha`n"); bytes = $reportLength; referencePatterns = @('docs/Berichte/implementation.md'); requiresFiles = @(); reason = 'Integrierter historischer Bericht.' })
  Save-Plan $f
  $result = Run-Cleanup $f
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'report' -and $_.status -eq 'ready' }).Count -eq 1) 'Sauberer integrierter Quellcheckout ist löschbar.'
  Write-Utf8 (Join-Path $f.worktree 'source.txt') 'New unfinished work after the audit.'
  $result = Run-Cleanup $f -Execute
  Assert-True (Test-Path -LiteralPath $reportFile) 'Bericht einer wieder bearbeiteten Arbeitskopie bleibt erhalten.'
  Assert-True (@($result.results | Where-Object { $_.kind -eq 'report' -and $_.reason -like 'Quellcheckout enthält*' }).Count -eq 1) 'Neue Arbeit im Quellcheckout wird diagnostiziert.'
  Pass 'Aktive Quellarbeit schützt zugehörige Entwicklungsberichte'

  Write-Host "NETGRID-Cleanup: $passed Prüfgruppen bestanden. Echte Projektdaten wurden nicht verändert."
} finally {
  $resolvedRoot = [IO.Path]::GetFullPath($testRoot)
  $expectedParent = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd([char[]]'\/')
  if ((Split-Path -Parent $resolvedRoot) -ne $expectedParent -or (Split-Path -Leaf $resolvedRoot) -notlike 'netgrid-cleanup-tests-*') { throw 'Unsicherer Fixture-Cleanup-Pfad.' }
  if (Test-Path -LiteralPath $resolvedRoot) { Remove-Item -LiteralPath $resolvedRoot -Recurse -Force }
}
