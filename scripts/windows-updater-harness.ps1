# Read-only bindings shared by F44 preparation and the guest observer.
function Assert-F44 {
  param([bool]$Condition, [string]$Code)
  if (-not $Condition) { throw $Code }
}
function Get-F44Hash { param([string]$Path) (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }
function Read-F44Metadata {
  param([string]$Root)
  $metadata = Get-Content -LiteralPath (Join-Path $Root 'release-metadata.json') -Raw | ConvertFrom-Json
  Assert-F44 ($metadata.schemaVersion -eq 'netgrid-windows-installer-release-v1' -and $metadata.product.installerVersion -match '^1\.0\.\d+$' -and @($metadata.artifacts).Count -eq 2) 'f44_metadata_invalid'
  foreach ($extension in @('exe','msi')) {
    $items = @($metadata.artifacts | Where-Object name -like "*.$extension")
    Assert-F44 ($items.Count -eq 1) 'f44_artifact_count_invalid'
    $item = $items[0]
    $expected = if ($extension -eq 'exe') { "NETGRID-Setup-$($metadata.product.installerVersion)-x64.exe" } else { "NETGRID-$($metadata.product.installerVersion)-x64.msi" }
    Assert-F44 ($item.name -ceq $expected -and $item.sha256 -cmatch '^[a-f0-9]{64}$') 'f44_artifact_binding_invalid'
  }
  Assert-F44 ($metadata.runtime.launcherSha256 -cmatch '^[a-f0-9]{64}$' -and $metadata.runtime.updaterSha256 -cmatch '^[a-f0-9]{64}$') 'f44_native_binding_invalid'
  return $metadata
}
function Assert-F44Candidate {
  param($Candidate, $Metadata)
  $setup = @($Metadata.artifacts | Where-Object name -like '*.exe')[0]
  Assert-F44 ($null -ne $Candidate -and $Candidate.Version -ceq $Metadata.product.installerVersion -and
    $Candidate.SetupName -ceq $setup.name -and $Candidate.SetupSha256 -ceq $setup.sha256 -and
    $Candidate.SetupUrl -ceq "https://github.com/LevelX2/NETGRID/releases/download/v$($Candidate.Version)/$($setup.name)") 'f44_published_candidate_binding_invalid'
}
function Split-F44Command {
  param([string]$CommandLine)
  if (-not ('F44CommandLine' -as [type])) {
    Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class F44CommandLine {
  [DllImport("shell32.dll", SetLastError=true)] static extern IntPtr CommandLineToArgvW([MarshalAs(UnmanagedType.LPWStr)] string command, out int count);
  [DllImport("kernel32.dll")] static extern IntPtr LocalFree(IntPtr pointer);
  public static string[] Split(string command) {
    int count; var pointer = CommandLineToArgvW(command, out count);
    if (pointer == IntPtr.Zero) throw new InvalidOperationException("f44_command_line_invalid");
    try { var result = new string[count]; for (int i=0;i<count;i++) result[i]=Marshal.PtrToStringUni(Marshal.ReadIntPtr(pointer,i*IntPtr.Size)); return result; }
    finally { LocalFree(pointer); }
  }
}
'@
  }
  return ,([F44CommandLine]::Split($CommandLine))
}
function Read-F44Command {
  param([string]$CommandLine)
  $words = Split-F44Command $CommandLine
  Assert-F44 ($words.Count -eq 19 -and $words[1] -ceq '--apply' -and $words[18] -ceq '--restart') 'f44_handoff_arguments_invalid'
  $fields = @{}
  for ($index=2; $index -lt 18; $index+=2) {
    $key = $words[$index]
    Assert-F44 ($key -cin @('--parent-pid','--parent-start','--setup','--sha256','--program-root','--environment-file','--update-lease','--handoff-session') -and -not $fields.ContainsKey($key)) 'f44_handoff_arguments_invalid'
    $fields[$key] = $words[$index+1]
  }
  $fields['image'] = $words[0]
  return $fields
}
function Assert-F44Handoff {
  param($Request, $State, [string]$LeaseRecord, [int]$WorkerId, [long]$WorkerStart)
  $fields = $LeaseRecord.Split('|')
  Assert-F44 ($fields.Count -eq 10 -and $fields[0] -ceq '3' -and $fields[2] -cin @('preparing','stopping') -and
    $Request['--parent-pid'] -ceq [string]$State.launcherId -and $Request['--parent-start'] -ceq [string]$State.launcherStart -and
    $Request['--program-root'] -ceq $State.programRoot -and $Request['--environment-file'] -ceq $State.environmentFile -and
    $Request['--update-lease'] -cmatch '^[a-f0-9]{32}$' -and $Request['--handoff-session'] -cmatch '^[a-f0-9]{32}$' -and
    $fields[1] -ceq $Request['--update-lease'] -and $fields[6] -ceq [string]$WorkerId -and $fields[7] -ceq [string]$WorkerStart -and
    ($fields[2] -ceq 'stopping' -or ($fields[4] -ceq [string]$State.launcherId -and $fields[5] -ceq [string]$State.launcherStart))) 'f44_actual_launcher_handoff_not_proven'
}
function Get-F44GateKey {
  param([string]$ProgramRoot)
  $sha = [Security.Cryptography.SHA256]::Create()
  try { $key = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes([IO.Path]::GetFullPath($ProgramRoot).TrimEnd('\').ToUpperInvariant()))).Replace('-','') }
  finally { $sha.Dispose() }
  return "HKLM:\SOFTWARE\LevelX2\NETGRID.InstallerLifecycle\$key"
}
