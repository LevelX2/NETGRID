[CmdletBinding()]
param([switch]$ProtectionOnly, [switch]$DiscoveryOnly)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$cleanup = Join-Path $PSScriptRoot 'cleanup-netgrid-workspace.ps1'
$originalTemp = [IO.Path]::GetTempPath()
$originalLocalApp = $env:LOCALAPPDATA
$originalUserProfile = $env:USERPROFILE
$originalTmp = $env:TMP
$originalTempVariable = $env:TEMP
$root = Join-Path $originalTemp ('netgrid-workspace-tests-' + [guid]::NewGuid().ToString('N'))
$links = New-Object 'Collections.Generic.List[string]'
$passed = 0

function Assert([bool]$Condition, [string]$Message) {
  if (-not $Condition) { throw "TEST_FAILED: $Message" }
}
function Git([string]$Directory, [string[]]$Arguments) {
  $savedPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    $output = @(& git.exe -c commit.gpgsign=false -C $Directory @Arguments 2>&1)
    $code = $LASTEXITCODE
  } finally { $ErrorActionPreference = $savedPreference }
  if ($code -ne 0) { throw "Fixture-Git: $($output -join ' ')" }
  return ($output -join "`n")
}
function Write-File([string]$Path, [string]$Content = 'fixture') {
  $null = New-Item -ItemType Directory -Path (Split-Path -Parent $Path) -Force
  [IO.File]::WriteAllText($Path, $Content, (New-Object Text.UTF8Encoding($false)))
}
function Fixture([string]$Name) {
  $area = Join-Path $root $Name
  $repository = Join-Path $area 'repository with spaces'
  $null = New-Item -ItemType Directory -Path $repository -Force
  $null = Git $repository @('init', '-b', 'main')
  $null = Git $repository @('config', 'user.name', 'NETGRID Workspace Test')
  $null = Git $repository @('config', 'user.email', 'workspace@example.invalid')
  Write-File (Join-Path $repository '.gitignore') "tmp*/`noutput/`nnode_modules/`ndist/`ncoverage/`n*.log`n*.sqlite*`n*.tsbuildinfo`n.env*`ndocs/Berichte/`ndata/local/`n"
  Write-File (Join-Path $repository 'source.txt') 'original source'
  $null = Git $repository @('add', '.')
  $null = Git $repository @('commit', '-m', 'fixture')
  return [pscustomobject]@{ repository = $repository; plan = Join-Path $area 'inventory/plan.json'; worktree = Join-Path $area 'completed worktree' }
}
function Scan($Fixture) { return & $cleanup -RepositoryRoot $Fixture.repository -PlanPath $Fixture.plan -MinimumAgeDays 0 -PassThru }
function Run($Fixture, [string[]]$Ids, [switch]$WhatIf, [switch]$ReviewConfirmed, [switch]$AllReady) {
  $arguments = @{ RepositoryRoot = $Fixture.repository; PlanPath = $Fixture.plan; Execute = $true; PassThru = $true }
  if ($AllReady) { $arguments.AllReady = $true } else { $arguments.Id = $Ids }
  if ($WhatIf) { $arguments.WhatIf = $true }
  if ($ReviewConfirmed) { $arguments.ReviewConfirmed = $true }
  return & $cleanup @arguments
}
function Entry($Inventory, [string]$Path) { return @($Inventory.entries | Where-Object target -eq $Path)[0] }
function Throws([scriptblock]$Action, [string]$Pattern) {
  $message = $null
  try { & $Action | Out-Null } catch { $message = $_.Exception.Message }
  Assert ($null -ne $message -and $message -like "*$Pattern*") "Erwartete Diagnose: $Pattern; tatsächlich: $message"
}
function Pass([string]$Message) { $script:passed++; Write-Host "OK $script:passed - $Message" }

try {
  $env:USERPROFILE = Join-Path $root 'profile'
  $env:TEMP = Join-Path $root 'system-temp'
  $env:TMP = $env:TEMP
  $env:LOCALAPPDATA = Join-Path $root 'local-app'
  $null = New-Item -ItemType Directory -Path $env:TEMP,$env:LOCALAPPDATA -Force

  if ($DiscoveryOnly) {
    $f = Fixture 'canonical remainder discovery'
    $directory = Join-Path (Split-Path -Parent $f.repository) ((Split-Path -Leaf $f.repository) + '-worktrees')
    $remainder = Join-Path $directory 'completed-checkout'
    Write-File (Join-Path $remainder 'node_modules/generated.txt') 'generated dependency'
    $container = Join-Path $env:USERPROFILE '.codex/worktrees/completed'
    $codexRemainder = Join-Path $container (Split-Path -Leaf $f.repository)
    Write-File (Join-Path $codexRemainder 'node_modules/generated.txt')
    $other = Join-Path $container 'other-project'
    Write-File (Join-Path $other 'source.txt')
    $null = Git $f.repository @('worktree','add','-b','test-thread',$f.worktree)
    $log = Join-Path $f.worktree 'tmp/trace.log'
    Write-File $log
    $savedThread = $env:CODEX_THREAD_ID
    Push-Location $f.worktree
    try {
      $env:CODEX_THREAD_ID = '12345678-0000-0000-0000-123456789012'
      & node.exe (Join-Path $PSScriptRoot 'register-netgrid-worktree.mjs')
      if ($LASTEXITCODE -ne 0) { throw 'Registration failed' }
      $scan = Scan $f
      Assert ((Entry $scan $log).ownerThreadId -eq $env:CODEX_THREAD_ID) 'Trace dem Chat zugeordnet'
      Assert ((Entry $scan $f.worktree).ownerThreadId -eq $env:CODEX_THREAD_ID) 'Worktree dem Chat zugeordnet'
      Assert ((Entry $scan $f.worktree).status -eq 'blocked') 'Zuordnung hebt den Schutz nicht auf'
    } finally { Pop-Location; $env:CODEX_THREAD_ID = $savedThread }
    $codexEntry = Entry $scan $codexRemainder
    Assert ($codexEntry.kind -eq 'orphan' -and $codexEntry.status -eq 'blocked') 'Codex-Reste bleiben nach Abmeldung des letzten Worktrees sichtbar und geschützt.'
    Assert (@($scan.entries | Where-Object target -eq $other).Count -eq 0) 'Fremde Projekte bleiben unberührt.'
    $entry = Entry $scan $remainder
    Assert ($entry.kind -eq 'orphan' -and $entry.status -eq 'blocked') 'Abgemeldeter Rest im bisherigen Worktree-Verzeichnis wird erfasst und verlangt Inhaltsprüfung.'
    Assert (Test-Path -LiteralPath (Join-Path $remainder 'node_modules/generated.txt')) 'Die Bestandsaufnahme verändert den Rest nicht.'
    Pass 'Reste im Codex- und bisherigen NETGRID-Worktree-Verzeichnis'
    return
  }

  $f = Fixture 'external SSD storage'
  $drive = Join-Path (Split-Path -Parent $f.repository) 'job root'
  $null = New-Item -ItemType Directory -Path $drive
  $null = Git $f.repository @('config','--local','netgrid.workRoot',$drive)
  foreach ($area in @('Backups/AI-Evidence','Backups/Runtime','Playwright','Selfplay','Tests','Builds','Temp','Releases','ImageProcessing','Diagnostics')) {
    $null = New-Item -ItemType Directory -Path (Join-Path $drive $area)
  }
  $browser = Join-Path $drive 'Playwright/e2e-aB0123'
  $private = Join-Path $drive 'Tests/vitest-12ab34'
  Write-File (Join-Path $browser 'report/index.html') 'report'
  Write-File (Join-Path $private 'test.sqlite') 'protected'
  Write-File (Join-Path $drive 'Backups/AI-Evidence/retained.sqlite') 'evidence'
  Write-File (Join-Path $drive 'Backups/Runtime/retained.sqlite') 'runtime'
  Write-File (Join-Path $drive 'Selfplay/job-12ab34/keep.txt')
  Write-File (Join-Path $drive 'Builds/webpack-1234/keep.txt')
  Write-File (Join-Path $drive 'Playwright/other-job/keep.txt')
  $scan = Scan $f
  $ssdEntries = @($scan.entries | Where-Object { $_.target.StartsWith($drive) })
  Assert ($ssdEntries.Count -eq 2) 'Nur bekannte isolierte Aufgaben anbieten'
  Assert ((Entry $scan $browser).status -eq 'review') 'Browserbericht nur nach Einzelprüfung'
  Assert ((Entry $scan $private).status -eq 'blocked') 'SQLite-Daten schützen'
  Assert (($scan.workStorage.backups | Measure-Object bytes -Sum).Sum -eq 15) 'Separate Belegung der beiden Sicherungsziele'
  $result = Run $f @((Entry $scan $browser).id) -WhatIf -ReviewConfirmed
  Assert ($result.results[0].status -eq 'what_if') 'Einzelprüfung mit erneuter Erfassung'
  Assert (Test-Path -LiteralPath $browser) 'Vorschau erhält den Bericht'
  Pass 'SSD-Arbeitsordner und getrennte geschützte Sicherungen'

  if (-not $ProtectionOnly) {
  $f = Fixture 'preview'
  $build = Join-Path $f.repository 'dist/chunk.js'
  $temporary = Join-Path $f.repository 'tmp/notizen.txt'
  Write-File $build 'compiled output'
  Write-File $temporary 'Notizen mit Umlauten: Grüße'
  Write-File (Join-Path $f.repository 'tmp-pilot-regression.log') 'test log'
  $scan = Scan $f
  Assert ((Test-Path -LiteralPath $build) -and (Test-Path -LiteralPath $temporary)) 'Vorschau verändert keine Kandidaten.'
  Assert ((Test-Path -LiteralPath $f.plan) -and (Test-Path -LiteralPath ([IO.Path]::ChangeExtension($f.plan, '.csv')))) 'Prüfliste und Übersicht existieren.'
  $buildEntry = Entry $scan (Split-Path -Parent $build)
  $tempEntry = Entry $scan $temporary
  Assert ($buildEntry.status -eq 'ready' -and $tempEntry.status -eq 'review') 'Generierte und unklare Inhalte bleiben unterscheidbar.'
  Assert ((Entry $scan (Join-Path $f.repository 'tmp-pilot-regression.log')).status -eq 'review') 'Temporäre Protokolldatei wird als Datei erfasst.'
  $null = Run $f @($buildEntry.id) -WhatIf
  Assert (Test-Path -LiteralPath $build) 'WhatIf löscht nichts.'
  Throws { Run $f @($tempEntry.id) } 'REVIEW_REQUIRED'
  $null = Run $f @() -AllReady
  Assert (-not (Test-Path -LiteralPath $build)) 'Nur regenerierbare Dateien werden mit AllReady gelöscht.'
  Assert (Test-Path -LiteralPath $temporary) 'AllReady umfasst keine ungeprüften Notizen.'
  $null = Run $f @($tempEntry.id) -ReviewConfirmed
  Assert (-not (Test-Path -LiteralPath $temporary)) 'Explizit geprüfte Notizen sind gezielt löschbar.'
  Pass 'Vorschau, CSV, WhatIf, Einzelauswahl und Inhaltsbestätigung'

  $f = Fixture 'changed and protected'
  $build = Join-Path $f.repository 'dist/chunk.js'
  Write-File $build 'compiled output'
  Write-File (Join-Path $f.repository 'tmp/match.sqlite') 'private database'
  Write-File (Join-Path $f.repository 'tmp/work.patch') 'uncommitted source backup'
  Write-File (Join-Path $f.repository 'tmp/registry-backup/data.json') 'evidence'
  $scan = Scan $f
  $entry = Entry $scan (Split-Path -Parent $build)
  Write-File $build 'changed source after scan'
  $result = Run $f @($entry.id)
  Assert ($result.results[0].status -eq 'skipped' -and (Test-Path -LiteralPath $build)) 'Geänderte Inhalte bleiben erhalten.'
  Assert (@($scan.entries | Where-Object { $_.target -like '*tmp*' -and $_.status -eq 'blocked' }).Count -eq 3) 'Datenbank, Patch und Registry-Sicherung sind geschützt.'
  Pass 'Inhaltsbindung und Schutz privater beziehungsweise ungesicherter Daten'

  $f = Fixture 'age and tracked'
  Write-File (Join-Path $f.repository 'dist/chunk.js') 'fresh'
  Write-File (Join-Path $f.repository 'tmp/retained.txt') 'tracked source'
  $null = Git $f.repository @('add', '-f', 'tmp/retained.txt')
  $null = Git $f.repository @('commit', '-m', 'retained source')
  $scan = & $cleanup -RepositoryRoot $f.repository -PlanPath $f.plan -PassThru
  Assert ((Entry $scan (Join-Path $f.repository 'dist')).status -eq 'blocked') 'Neue Dateien bleiben beim Standardalter erhalten.'
  Assert (@($scan.entries | Where-Object target -eq (Join-Path $f.repository 'tmp/retained.txt')).Count -eq 0) 'Versionierte Quellen werden nicht zu Löschkandidaten.'
  Pass 'Standardwartezeit und versionierte Quellen'

  $f = Fixture 'live process'
  $processScript = Join-Path $f.repository 'dist/hold.ps1'
  Write-File $processScript 'Start-Sleep -Seconds 45'
  $ownProcess = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File',('"' + $processScript + '"')) -WindowStyle Hidden -PassThru
  try {
    $scan = Scan $f
    Assert ((Entry $scan (Split-Path -Parent $processScript)).reason -like '*Prozess*') 'Laufender Prozess schützt Buildpfade des Arbeitsbereichs.'
  } finally { if (-not $ownProcess.HasExited) { Stop-Process -Id $ownProcess.Id -Force } }
  Pass 'Laufende Prozesse'

  $f = Fixture 'active references'
  $temporary = Join-Path $f.repository 'tmp/used.txt'
  Write-File $temporary 'used data'
  Write-File (Join-Path $f.repository 'new-consumer.txt') 'current consumer: tmp/used.txt'
  $scan = Scan $f
  Assert ((Entry $scan $temporary).status -eq 'blocked') 'Auch neue, noch unversionierte Consumer verhindern Löschung.'
  Pass 'Referenzen aus aktueller und neuer Arbeit'

  $f = Fixture 'links and nested git'
  $outside = Join-Path $root 'external target'
  Write-File (Join-Path $outside 'keep.txt') 'must survive'
  $link = Join-Path $f.repository 'tmp/junction'
  $null = New-Item -ItemType Directory -Path (Split-Path -Parent $link) -Force
  $null = New-Item -ItemType Junction -Path $link -Target $outside
  $links.Add($link)
  Write-File (Join-Path $f.repository 'tmp/nested/.git') 'gitdir: something'
  $scan = Scan $f
  Assert ((Entry $scan $link).status -eq 'blocked') 'Junction wird nicht durchlaufen.'
  Assert ((Entry $scan (Join-Path $f.repository 'tmp/nested')).status -eq 'blocked') 'Verschachtelter Checkout bleibt erhalten.'
  Assert (Test-Path -LiteralPath (Join-Path $outside 'keep.txt')) 'Verknüpftes Ziel bleibt unangetastet.'
  Pass 'Reparse-Points und versteckte Git-Arbeitsbereiche'

  $f = Fixture 'plan boundaries'
  $outside = Join-Path $root 'not-a-candidate.txt'
  Write-File $outside 'must survive'
  $temporary = Join-Path $f.repository 'tmp/scratch.txt'
  Write-File $temporary 'scratch'
  $scan = Scan $f
  $entry = Entry $scan $temporary
  $entry.target = $outside
  Write-File $f.plan ($scan | ConvertTo-Json -Depth 10)
  $result = Run $f @($entry.id) -ReviewConfirmed
  Assert ($result.results[0].status -eq 'skipped' -and (Test-Path -LiteralPath $outside)) 'Ein bearbeiteter Plan kann keine beliebigen Pfade freigeben.'
  Throws { Run $f @('unknown-id') } 'UNKNOWN_ID'
  Pass 'Planmanipulation und unbekannte IDs'

  $f = Fixture 'worktrees'
  $null = Git $f.repository @('worktree', 'add', '-b', 'codex/finished', $f.worktree)
  $scan = Scan $f
  $entry = Entry $scan $f.worktree
  Assert ($entry.status -eq 'ready') "Sauber integrierter Worktree ist einzeln auswählbar: $($entry.reason)"
  $null = Run $f @() -AllReady
  Assert (Test-Path -LiteralPath $f.worktree) 'AllReady löscht keine Worktrees.'
  Write-File (Join-Path $f.worktree 'source.txt') 'unfinished changes'
  $result = Run $f @($entry.id)
  Assert ($result.results[0].status -eq 'skipped' -and (Test-Path -LiteralPath $f.worktree)) 'Nachträglich begonnene Arbeit schützt den Worktree.'
  Pass 'Worktree-Einzelauswahl und neue uncommittete Arbeit'

  $f = Fixture 'worktree protected local data'
  $null = Git $f.repository @('worktree', 'add', '-b', 'codex/local-data', $f.worktree)
  Write-File (Join-Path $f.worktree 'docs/Berichte/pairing.md') '40 Spiele'
  $scan = Scan $f
  Assert ((Entry $scan $f.worktree).status -eq 'blocked') 'Berichte verhindern pauschales Entfernen eines Worktrees.'
  Throws { Run $f @((Entry $scan $f.worktree).id) -ReviewConfirmed } 'PROTECTED'
  Pass 'Lokale Berichte und Nachweise schützen den gesamten Worktree'

  $f = Fixture 'unmerged and nested worktrees'
  $null = Git $f.repository @('worktree', 'add', '-b', 'codex/unmerged', $f.worktree)
  Write-File (Join-Path $f.worktree 'source.txt') 'unmerged commit'
  $null = Git $f.worktree @('add', '.')
  $null = Git $f.worktree @('commit', '-m', 'unmerged work')
  $scan = Scan $f
  Assert ((Entry $scan $f.worktree).status -eq 'blocked') 'Nicht integrierter Commit bleibt erhalten.'
  $nested = Join-Path $f.worktree 'tmp/nested worktree'
  $null = Git $f.repository @('worktree', 'add', '-b', 'codex/nested', $nested, 'main')
  $scan = Scan $f
  Assert ((Entry $scan $f.worktree).reason -like '*verschachtelte*') 'Verschachtelte Worktrees verhindern Elternlöschung.'
  $null = Git $f.repository @('worktree', 'lock', $nested)
  $scan = Scan $f
  Assert ((Entry $scan $nested).status -eq 'blocked') 'Git-Lock bleibt verbindlich.'
  Pass 'Unintegrierte, verschachtelte und gesperrte Worktrees'
  }

  $f = Fixture 'paused clean worktree'
  $null = Git $f.repository @('worktree', 'add', '-b', 'codex/paused-clean', $f.worktree)
  $scan = Scan $f
  $entry = Entry $scan $f.worktree
  Assert ($entry.status -eq 'ready') 'Positive Gegenkontrolle: sauberer integrierter Worktree wäre technisch löschbar.'
  $protectionFile = Join-Path $f.repository 'data/local/workspace-cleanup/protected-paths.json'
  Write-File $protectionFile (@{ schemaVersion = 1; paths = @(@{ path = $f.worktree; reason = 'Pausierter Auftrag wird weiter benötigt' }) } | ConvertTo-Json -Depth 4)
  $result = Run $f @($entry.id)
  Assert ($result.results[0].status -eq 'skipped' -and $result.results[0].reason -like '*Expliziter Arbeitsschutz*') 'Reiner Auftragsschutz verhindert die tatsächliche Löschung aus einer zuvor bereiten Prüfliste.'
  Assert (Test-Path -LiteralPath $f.worktree) 'Pausierter sauberer Worktree ist noch vorhanden.'
  Pass 'Pausierte saubere Arbeit unabhängig von Prozess- und Git-Aktivität'

  $f = Fixture 'persistent active work'
  $null = Git $f.repository @('worktree', 'add', '-b', 'codex/active-clean', $f.worktree)
  Write-File (Join-Path $f.worktree 'dist/chunk.js') 'generated output'
  Write-File (Join-Path $f.worktree 'tmp/active.txt') 'needed for the active job'
  $scan = Scan $f
  $buildEntry = Entry $scan (Join-Path $f.worktree 'dist')
  $tempEntry = Entry $scan (Join-Path $f.worktree 'tmp/active.txt')
  $protectionFile = Join-Path $f.repository 'data/local/workspace-cleanup/protected-paths.json'
  Write-File $protectionFile (@{ schemaVersion = 1; paths = @(@{ path = $f.worktree; reason = 'Aktiver, pausierter Auftrag' }) } | ConvertTo-Json -Depth 4)
  $result = Run $f @($buildEntry.id)
  Assert ($result.results[0].status -eq 'skipped' -and $result.results[0].reason -like '*Expliziter Arbeitsschutz*') 'Nachträglicher Arbeitsschutz gilt auch für alte Prüflisten.'
  $result = Run $f @($tempEntry.id) -ReviewConfirmed
  Assert ($result.results[0].status -eq 'skipped') 'ReviewConfirmed übergeht aktiven Arbeitsschutz nicht.'
  $scan = Scan $f
  Assert ((Entry $scan $f.worktree).reason -like '*Expliziter Arbeitsschutz*') 'Pausierter Auftrag bleibt ohne Prozess und neue Änderungen geschützt.'
  Assert ((Entry $scan (Join-Path $f.worktree 'dist')).status -eq 'blocked') 'Schutz umfasst auch Builddateien.'
  Assert (Test-Path -LiteralPath (Join-Path $f.worktree 'tmp/active.txt')) 'Aktive temporäre Arbeit bleibt erhalten.'
  Write-File $protectionFile '{ broken JSON'
  Throws { Scan $f } 'PROTECTION_INVALID'
  Pass 'Dauerhafter Arbeitsschutz und erneute Prüfung alter Löschlisten'

  $f = Fixture 'locked worktree artifacts'
  $null = Git $f.repository @('worktree', 'add', '-b', 'codex/locked-active', $f.worktree)
  Write-File (Join-Path $f.worktree 'dist/chunk.js') 'generated output'
  Write-File (Join-Path $f.worktree 'tmp/active.txt') 'active scratch'
  $null = Git $f.repository @('worktree', 'lock', '--reason', 'Aktiver Auftrag', $f.worktree)
  $scan = Scan $f
  Assert ((Entry $scan (Join-Path $f.worktree 'dist')).reason -like '*Expliziter Arbeitsschutz*') 'Git-Lock schützt alle Buildausgaben des Worktrees.'
  Assert ((Entry $scan (Join-Path $f.worktree 'tmp/active.txt')).status -eq 'blocked') 'Git-Lock schützt auch temporäre Dateien.'
  Pass 'Git-Sperren schützen den gesamten Arbeitsbereich'

  if (-not $ProtectionOnly) {
  $f = Fixture 'shared modules'
  $null = Git $f.repository @('worktree', 'add', '-b', 'codex/shared', $f.worktree)
  Write-File (Join-Path $f.worktree 'node_modules/shared.txt') 'dependency'
  $link = Join-Path $f.repository 'node_modules'
  $null = New-Item -ItemType Junction -Path $link -Target (Join-Path $f.worktree 'node_modules')
  $links.Add($link)
  $scan = Scan $f
  Assert ((Entry $scan $f.worktree).reason -like '*Geteilte Abhängigkeit*') 'Eingehende Abhängigkeitslinks verhindern Worktree-Löschung.'
  Pass 'Geteilte Abhängigkeiten'

  $f = Fixture 'worktree removal'
  $null = Git $f.repository @('worktree', 'add', '-b', 'codex/removable', $f.worktree)
  $scan = Scan $f
  $null = Run $f @((Entry $scan $f.worktree).id)
  Assert (-not (Test-Path -LiteralPath $f.worktree)) 'Git entfernt den geprüften Worktree tatsächlich.'
  Assert ((Git $f.repository @('branch', '--list', 'codex/removable')) -like '*codex/removable*') 'Der Branch bleibt erhalten.'
  Pass 'Echte Worktree-Entfernung ausschließlich über Git'

  $f = Fixture 'worktree outgoing link'
  $null = Git $f.repository @('worktree', 'add', '-b', 'codex/external-modules', $f.worktree)
  $outsideModules = Join-Path $root 'external modules'
  Write-File (Join-Path $outsideModules 'keep.txt') 'external dependencies survive'
  $link = Join-Path $f.worktree 'node_modules'
  $null = New-Item -ItemType Junction -Path $link -Target $outsideModules
  $links.Add($link)
  Write-File (Join-Path $f.worktree 'dist/chunk.js') 'generated output'
  $scan = Scan $f
  $result = Run $f @((Entry $scan $f.worktree).id, (Entry $scan (Join-Path $f.worktree 'dist')).id)
  $worktreeResult = @($result.results | Where-Object kind -eq 'worktree')[0]
  Assert ($worktreeResult.status -in @('removed','removed_with_remainders')) 'Die Git-Entfernung meldet ihren tatsächlichen Ausgang.'
  Assert (-not (Git $f.repository @('worktree','list','--porcelain')).Contains($f.worktree.Replace('\','/'))) 'Git hat den Worktree abgemeldet.'
  if ($worktreeResult.status -eq 'removed_with_remainders') { Assert (Test-Path -LiteralPath $f.worktree) 'Gemeldete Reste sind vorhanden und werden nicht pauschal gelöscht.' }
  Assert (Test-Path -LiteralPath (Join-Path $outsideModules 'keep.txt')) 'Git entfernt einen ausgehenden Junction-Link ohne dessen Ziel.'
  Assert (@($result.results | Where-Object status -eq 'covered').Count -eq 1) 'Überschneidende Buildzeile ist durch den Worktree abgedeckt.'
  Pass 'Externe Junction-Ziele, Git-Verzeichnisreste und überschneidende Auswahl'

  $f = Fixture 'external temp'
  $temp = Join-Path $env:TEMP 'netgrid-test-residue/note.txt'
  $unknown = Join-Path $env:TEMP 'another-project/note.txt'
  $local = Join-Path $env:LOCALAPPDATA 'NETGRID/tmp/old-analysis/note.txt'
  Write-File $temp 'NETGRID scratch'
  Write-File $unknown 'other project'
  Write-File $local 'local scratch'
  $scan = Scan $f
  $entry = Entry $scan (Split-Path -Parent $temp)
  Assert ($entry.status -eq 'review') 'NETGRID-System-TEMP wird aufgelistet.'
  Assert ((Entry $scan (Split-Path -Parent $local)).status -eq 'review') 'Lokaler NETGRID-TEMP wird aufgelistet.'
  Assert (@($scan.entries | Where-Object target -like '*another-project*').Count -eq 0) 'Andere Projekte sind außerhalb des Inventars.'
  $null = Run $f @($entry.id) -ReviewConfirmed
  Assert (-not (Test-Path -LiteralPath $temp) -and (Test-Path -LiteralPath $unknown)) 'Nur ausgewähltes NETGRID-TEMP wird gelöscht.'
  Pass 'System-TEMP und lokale NETGRID-Arbeitsdateien'
  }

  Write-Host "NETGRID-Workspace-Cleanup: $passed Prüfgruppen bestanden. Echte Projektdaten wurden nicht verändert."
} finally {
  $env:USERPROFILE = $originalUserProfile
  $env:TEMP = $originalTempVariable
  $env:TMP = $originalTmp
  $env:LOCALAPPDATA = $originalLocalApp
  $absolute = [IO.Path]::GetFullPath($root).TrimEnd([char[]]'\/')
  $parent = [IO.Path]::GetFullPath($originalTemp).TrimEnd([char[]]'\/')
  if ((Split-Path -Parent $absolute) -ne $parent -or (Split-Path -Leaf $absolute) -notlike 'netgrid-workspace-tests-*') { throw 'Unsicherer Fixture-Cleanup-Pfad.' }
  foreach ($link in $links) {
    if (-not $link.StartsWith($absolute + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Unsicherer Fixture-Link.' }
    if (Test-Path -LiteralPath $link) { [IO.Directory]::Delete($link) }
  }
  if (Test-Path -LiteralPath $absolute) { Remove-Item -LiteralPath $absolute -Recurse -Force }
}
