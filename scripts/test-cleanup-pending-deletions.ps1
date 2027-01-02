#requires -Version 7.4
# Only the fixture copy reads the isolated queue. No production queue override.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = [IO.Directory]::CreateTempSubdirectory('netgrid-list-').FullName
$script = "$root\fixture.ps1"
$queue = "$root\pending-deletions.txt"
$guards = "$root\protected-paths.json"
$target = "$root\netgrid-job"
$helper = "$target\check.tmp"
$source = Get-Content -Raw -LiteralPath "$PSScriptRoot\cleanup-pending-deletions.ps1"
$source = $source.Replace('$queue = "$repo\data\local\workspace-cleanup"',('$queue = '''+$root+'''')).Replace('%USERPROFILE%\AppData\Local\NETGRID\tmp',$root)
$source = $source.Replace('%USERPROFILE%\.codex\worktrees',"$root\worktrees")
if ($source.Contains('$repo\data\local\workspace-cleanup') -or !$source.Contains(('$temp = '''+$root+''''))) { throw 'fixture isolation failed' }
Set-Content -LiteralPath $script -Value $source
function Set-Entry([string]$Path,[string]$Extra='') {
  Set-Content -LiteralPath $queue -Value @(
    'Testkopf','Offen · geprüft am 02.01.2027',"Pfad: $Path",'Herkunft: abgeschlossener Test',
    'Entbehrlich: Test','Blocker: bisher gesperrt','Folgeprüfung: prüfen',$Extra
  )
}
function Assert-Blocked([scriptblock]$Action,[string]$Reason) {
  try { & $Action | Out-Null } catch {
    if ($_.Exception.Message -notmatch $Reason) { throw }
    Write-Output "PASS $Reason"
    return
  }
  throw "unexpected success $Reason"
}
function Get-Review([string]$Path,[string]$Extra='') {
  Set-Entry $Path $Extra
  $first = & $script -Target $Path | ConvertFrom-Json
  if ($first.Removed -or !(Test-Path -LiteralPath $Path)) { throw 'inspection changed target' }
  Set-Entry $Path ($Extra+[Environment]::NewLine+'Bestand: '+$first.Identity)
  return (& $script -Target $Path | ConvertFrom-Json)
}
function Invoke-Reviewed($Review) {
  & $script -Target $Review.Target -Execute -ReviewHash $Review.ReviewHash | ConvertFrom-Json
}
$wtParent = "$root\worktrees\closed"
$wt = "$wtParent\NETGRID"
try {
  $plain = '{"schemaVersion":1,"paths":[]}'
  Set-Content -LiteralPath $guards -Value $plain
  [void][IO.Directory]::CreateDirectory($wt)
  Set-Entry $wt
  Assert-Blocked { & $script -Target $wt } 'missing integration commit'
  $head = git -C 'C:\Projekte\NETGRID' rev-parse refs/heads/main
  if ($LASTEXITCODE -ne 0) { throw 'main unavailable' }
  $review = Get-Review $wt "Main-Commit: $head"
  if (!(Invoke-Reviewed $review).Removed -or (Test-Path -LiteralPath $wt)) { throw 'worktree remainder removal failed' }
  'PASS unregistered empty worktree fixture with main commit'
  [void][IO.Directory]::CreateDirectory($target)
  Set-Entry 'unrelated'
  Assert-Blocked { & $script -Target $target } 'missing or duplicate'
  foreach ($p in @($root,"$target\..\netgrid-other","$target\*.log","$target\secrets.sqlite","$target\check.tmp:stream",'C:\Projekte\NETGRID')) {
    Assert-Blocked { & $script -Target $p } 'outside allowed'
  }
  Set-Entry $target
  Assert-Blocked { & $script -Target $target -Execute -ReviewHash ('0'*64) } 'original identity'
  $r = Get-Review $target
  $block = Get-Content -LiteralPath $queue -Raw
  Add-Content -LiteralPath $queue -Value $block
  Assert-Blocked { Invoke-Reviewed $r } 'duplicate'
  Set-Content -LiteralPath $queue -Value $block
  Set-Content -LiteralPath $guards -Value (@{schemaVersion=1;paths=@(@{path=$helper;reason='test'})}|ConvertTo-Json -Depth 4)
  Assert-Blocked { Invoke-Reviewed $r } 'protected path'
  Set-Content -LiteralPath $guards -Value '{}'
  Assert-Blocked { Invoke-Reviewed $r } 'schemaVersion|invalid protection'
  Set-Content -LiteralPath $guards -Value $plain
  Add-Content -LiteralPath $queue -Value 'Änderung'
  Assert-Blocked { Invoke-Reviewed $r } 'review changed'
  Set-Content -LiteralPath $queue -Value $block
  [IO.Directory]::Move($target,"$root\first")
  [void][IO.Directory]::CreateDirectory($target)
  Assert-Blocked { Invoke-Reviewed $r } 'identity changed'
  $r = Get-Review $target
  Set-Content -LiteralPath $helper -Value 'fixture'
  Assert-Blocked { Invoke-Reviewed $r } 'not an empty'
  $sha = (Get-FileHash -LiteralPath $helper).Hash
  $f = Get-Review $helper "SHA256: $sha"
  $held = [IO.File]::Open($helper,'Open','Read','None')
  try { Assert-Blocked { Invoke-Reviewed $f } 'open failed' } finally { $held.Dispose() }
  Add-Content -LiteralPath $helper -Value 'changed'
  Assert-Blocked { Invoke-Reviewed $f } 'hash mismatch'
  $f = Get-Review $helper ('SHA256: '+(Get-FileHash -LiteralPath $helper).Hash)
  $before = (Get-FileHash -LiteralPath $queue).Hash
  if (!(Invoke-Reviewed $f).Removed -or (Test-Path -LiteralPath $helper) -or $before -ne (Get-FileHash -LiteralPath $queue).Hash) { throw 'file removal failed' }
  'PASS helper removed and queue preserved'
  $r = Get-Review $target
  Add-Content -LiteralPath $queue -Value "Offen · geprüft am 02.01.2027"
  Add-Content -LiteralPath $queue -Value 'Pfad: parallel'
  if (!(Invoke-Reviewed $r).Removed -or (Test-Path -LiteralPath $target) -or !(Select-String -LiteralPath $queue 'Pfad: parallel')) { throw 'directory removal failed' }
  'PASS empty folder removed and parallel entry preserved'
  [void](New-Item -ItemType Junction -Path $target -Target "$root\first")
  try { Assert-Blocked { Invoke-Reviewed $r } 'reparse point' }
  finally { [IO.Directory]::Delete($target) }
  if (!(Test-Path -LiteralPath "$root\first")) { throw 'link followed' }
} finally {
  foreach ($path in @($helper,$queue,$guards,$script)) {
    if ([IO.File]::Exists($path)) { [IO.File]::Delete($path) }
  }
  foreach ($path in @($target,"$root\first",$wt,$wtParent,"$root\worktrees",$root)) {
    if ([IO.Directory]::Exists($path)) { [IO.Directory]::Delete($path) }
  }
}
