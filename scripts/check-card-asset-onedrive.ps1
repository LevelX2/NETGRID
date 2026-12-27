# Windows Cloud Files exposes the per-file sync state without opening the UI.
$ErrorActionPreference = 'Stop'
$personal = (Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\OneDrive\Accounts\Personal' -Name UserFolder).UserFolder
if (!$personal -or !$env:OneDriveConsumer -or $personal -ne $env:OneDriveConsumer -or
    ![IO.Path]::IsPathFullyQualified($personal) -or !(Test-Path -LiteralPath $personal -PathType Container)) {
    throw 'asset_backup_personal_account_mismatch'
}
$base = Join-Path $personal 'NETGRID\Sicherungen\Bildbestand'
$request = [Console]::In.ReadToEnd() | ConvertFrom-Json
if ($request.base -cne $base) { throw 'asset_backup_destination_mismatch' }
if (!$request.files.Count) { exit 0 }
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class NetgridInSync {
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
 static extern IntPtr FindFirstFileW(string path, IntPtr info);
 [DllImport("kernel32.dll")] static extern bool FindClose(IntPtr h);
 [DllImport("cldapi.dll")] static extern uint CfGetPlaceholderStateFromFindData(IntPtr info);
 public static uint Read(string path) {
  IntPtr info=Marshal.AllocHGlobal(1024);
  try {
   IntPtr handle=FindFirstFileW(path,info);
   if(handle==new IntPtr(-1))throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
   try{return CfGetPlaceholderStateFromFindData(info);}
   finally{FindClose(handle);}
  }finally{Marshal.FreeHGlobal(info);}
 }
}
'@
$deadline = [DateTime]::UtcNow.AddMinutes(30)
do {
    $pending = foreach ($file in $request.files) {
        $path = [IO.Path]::GetFullPath($file)
        if (!$path.StartsWith($base + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'asset_backup_path_escape' }
        $state = [NetgridInSync]::Read($path)
        if ($state -eq [uint32]::MaxValue) { throw "asset_backup_invalid_cloud_state: $path" }
        if (($state -band 9) -ne 9) { $path }
    }
    if (!$pending) { exit 0 }
    if ([DateTime]::UtcNow -ge $deadline) { throw "asset_backup_sync_timeout: $($pending -join ', ')" }
    Start-Sleep -Seconds 5
} while ($true)
