#requires -Version 7.4
# Local NETGRID installation. One reviewed object per invocation, never recurse.
[CmdletBinding(DefaultParameterSetName='Inspect', PositionalBinding=$false)]
param(
  [Parameter(Mandatory)][string]$Target,
  [Parameter(Mandatory,ParameterSetName='Execute')][switch]$Execute,
  [Parameter(Mandatory,ParameterSetName='Execute')][ValidatePattern('^[0-9A-Fa-f]{64}$')][string]$ReviewHash
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if (!$IsWindows) { throw 'Windows required' }
$repo = 'C:\Projekte\NETGRID'
$queue = "$repo\data\local\workspace-cleanup"
$work = '%USERPROFILE%\.codex\worktrees'
$temp = '%USERPROFILE%\AppData\Local\NETGRID\tmp'
$git = 'C:\Program Files\Git\cmd\git.exe'

function Get-TargetKind([string]$Path) {
  $slug = '[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}'
  if ($Path -match '\\(?:studio|prod(?:uction)?|backup|evidence|training|registry|release|protected)(?:[-_\\]|$)') { throw 'protected name' }
  if ($Path -match ('\A'+[regex]::Escape($work)+'\\'+$slug+'\\NETGRID\z')) { return 'worktree' }
  $job = '\A'+[regex]::Escape($temp)+'\\netgrid-'+$slug
  if ($Path -match ($job+'\z')) { return 'directory' }
  if ($Path -match ($job+'\\'+$slug+'\.(?:tmp|log)\z')) { return 'helper' }
  throw 'outside allowed paths'
}

function Assert-Unprotected($Config, [string]$Path) {
  if ($Config.schemaVersion -ne 1 -or $Config.paths -isnot [array]) { throw 'invalid protection file' }
  foreach ($item in $Config.paths) {
    if ($item.path -notmatch '^[A-Za-z]:[\\/]' -or !$item.reason.Trim() -or $item.path -match '[*?]') { throw 'invalid protection entry' }
    $guard = [IO.Path]::GetFullPath($item.path).TrimEnd('\') + '\'
    if (($Path+'\').StartsWith($guard,'OrdinalIgnoreCase') -or $guard.StartsWith(($Path+'\'),'OrdinalIgnoreCase')) { throw 'protected path' }
  }
}

function Get-Entry([string]$Text,[string]$Path) {
  $blocks = @($Text -split '(?m)(?=^Offen · geprüft am )' | Where-Object {
    ($_ -split '\r?\n') -contains "Pfad: $Path"
  })
  if ($blocks.Count -ne 1) { throw 'missing or duplicate entry' }
  $entry = $blocks[0].TrimEnd()
  $lines = $entry -split '\r?\n'
  if ($lines[0] -notmatch '^Offen · geprüft am \d{2}\.\d{2}\.\d{4}$' -or
      @($lines -match '^Pfad:').Count -ne 1 -or $lines -cnotcontains "Pfad: $Path") { throw 'ambiguous entry' }
  foreach ($key in 'Herkunft','Entbehrlich','Blocker','Folgeprüfung') {
    if (@($lines -match ('^'+$key+': \S')).Count -ne 1) { throw "missing or ambiguous $key" }
  }
  return $entry
}

# Pin ancestors against replacement. OPEN_REPARSE_POINT never dereferences the final component.
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
using System.ComponentModel;
public static class NetgridPending {
  [StructLayout(LayoutKind.Sequential)]
  public struct Info {
    public uint Attr;
    public System.Runtime.InteropServices.ComTypes.FILETIME Created, Access, Written;
    public uint Volume, SizeHigh, SizeLow, Links, High, Low;
  }
  [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
  static extern SafeFileHandle CreateFile(string p,uint access,uint share,IntPtr sa,uint mode,uint flags,IntPtr template);
  [DllImport("kernel32.dll",SetLastError=true)]
  static extern bool GetFileInformationByHandle(SafeFileHandle h,out Info info);
  [DllImport("kernel32.dll",SetLastError=true)]
  static extern bool SetFileInformationByHandle(SafeFileHandle h,int kind,ref int value,uint size);
  public static SafeFileHandle Open(string p,uint access,uint share) {
    var h=CreateFile(p,access,share,IntPtr.Zero,3,0x02200000,IntPtr.Zero);
    if(h.IsInvalid) throw new Win32Exception(Marshal.GetLastWin32Error(),p+" open failed: "+new Win32Exception(Marshal.GetLastWin32Error()).Message);
    return h;
  }
  public static Info Read(SafeFileHandle h) {
    Info i;
    if(!GetFileInformationByHandle(h,out i)) throw new Win32Exception(Marshal.GetLastWin32Error());
    if((i.Attr & 1024)!=0) throw new Exception("reparse point");
    return i;
  }
  public static void Remove(SafeFileHandle h) {
    int yes=1;
    if(!SetFileInformationByHandle(h,4,ref yes,4)) throw new Win32Exception(Marshal.GetLastWin32Error());
  }
}
"@

function Protect-Parents([string]$Path) {
  $parent = [IO.Path]::GetDirectoryName($Path)
  $root = [IO.Path]::GetPathRoot($Path)
  foreach ($part in $parent.Substring($root.Length).Split('\')) {
    $root = [IO.Path]::Combine($root,$part)
    $handle = [NetgridPending]::Open($root,128,3)
    $handles.Push($handle)
    if (!([NetgridPending]::Read($handle).Attr -band 16)) { throw 'not a directory' }
  }
}

function Read-Control([string]$Name) {
  $handle = [NetgridPending]::Open("$queue\$Name",2147483648,1)
  $handles.Push($handle)
  $info = [NetgridPending]::Read($handle)
  if ($info.Links -ne 1 -or $info.SizeHigh -or $info.SizeLow -gt 4MB) { throw 'invalid control file' }
  $stream = [IO.FileStream]::new($handle,[IO.FileAccess]::Read)
  $handles.Push($stream)
  $reader = [IO.StreamReader]::new($stream,[Text.UTF8Encoding]::new($false,$true))
  $handles.Push($reader)
  return $reader.ReadToEnd()
}

function Assert-NotInUse {
  $trees = & $git -C $repo worktree list --porcelain
  if ($LASTEXITCODE -ne 0 -or $trees[0] -ne 'worktree C:/Projekte/NETGRID') { throw 'invalid git state' }
  foreach ($line in $trees) {
    if ($line.StartsWith('worktree ')) {
      $tree = $line.Substring(9).Replace('/','\')
      if ($tree -eq $Target -or $tree.StartsWith(($Target+'\'),'OrdinalIgnoreCase')) { throw 'registered worktree' }
    }
  }
  if ($kind -eq 'worktree') {
    $commits = @($entry -split '\r?\n' -match '^Main-Commit: [a-f0-9]{40}$')
    if ($commits.Count -ne 1) { throw 'missing integration commit' }
    & $git -C $repo merge-base --is-ancestor $commits[0].Substring(13) refs/heads/main
    if ($LASTEXITCODE -ne 0) { throw 'not integrated' }
  }
  $processes = @(Get-CimInstance Win32_Process -Property ProcessId,CommandLine)
  if (!$processes.Count) { throw 'process check unavailable' }
  foreach ($proc in $processes) {
    if ($proc.ProcessId -ne $PID -and $proc.CommandLine -and $proc.CommandLine.Replace('/','\').Contains($Target,'OrdinalIgnoreCase')) {
      throw "process reference $($proc.ProcessId)"
    }
  }
}

$kind = Get-TargetKind $Target
$handles = [Collections.Generic.Stack[IDisposable]]::new()
try {
  Protect-Parents "$queue\pending-deletions.txt"
  $entry = Get-Entry (Read-Control 'pending-deletions.txt') $Target
  Assert-Unprotected (ConvertFrom-Json -InputObject (Read-Control 'protected-paths.json')) $Target
  Protect-Parents $Target
  $access = if ($kind -eq 'helper') { 2147483648L } else { 128L }
  if ($Execute) { $access += 65536 }
  $object = [NetgridPending]::Open($Target,$access,1)
  $handles.Push($object)
  $info = [NetgridPending]::Read($object)
  if ($info.Attr -band 7) { throw 'protected attributes' }
  $digest = ''
  if ($kind -eq 'helper') {
    if (($info.Attr -band 16) -or $info.Links -ne 1 -or $info.SizeHigh -or $info.SizeLow -gt 16MB) { throw 'unsafe helper' }
    $stream = [IO.FileStream]::new($object,[IO.FileAccess]::Read)
    $handles.Push($stream)
    $digest = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($stream))
    $hashes = @($entry -split '\r?\n' -match '^SHA256:')
    if ($hashes.Count -ne 1 -or $hashes[0] -ne "SHA256: $digest") { throw 'helper hash mismatch' }
  } elseif (!($info.Attr -band 16) -or [IO.Directory]::GetFileSystemEntries($Target).Length) { throw 'not an empty directory' }
  $identity = '{0:x8}-{1:x8}{2:x8}-{3:x8}{4:x8}' -f $info.Volume,$info.High,$info.Low,$info.Created.dwHighDateTime,$info.Created.dwLowDateTime
  $ids = @($entry -split '\r?\n' -match '^Bestand:')
  if ($ids.Count -gt 1 -or ($ids.Count -eq 1 -and $ids[0] -cne "Bestand: $identity")) { throw 'identity changed' }
  if ($Execute -and !$ids.Count) { throw 'original identity required' }
  Assert-NotInUse
  $bytes = [Text.Encoding]::UTF8.GetBytes(($entry+"|"+$identity+"|"+$digest))
  $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes))
  if ($Execute) {
    if ($hash -ne $ReviewHash) { throw 'review changed' }
    [NetgridPending]::Remove($object)
  }
} finally {
  while ($handles.Count) { $handles.Pop().Dispose() }
}
if ($Execute) {
  try {
    [void][IO.File]::GetAttributes($Target)
    throw 'still present'
  } catch [IO.FileNotFoundException] {
    # Only a missing leaf is a verified removal.
  }
}
[pscustomobject]@{Target=$Target;Identity=$identity;ReviewHash=$hash;Removed=[bool]$Execute;Bytes=$info.SizeLow} | ConvertTo-Json -Compress
