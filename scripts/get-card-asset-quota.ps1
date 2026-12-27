# Windows PowerShell 5.1 projects the Windows Runtime provider interfaces.
# Only read the personal sync root's numeric status. Never open the flyout.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$personal = Get-ItemPropertyValue -LiteralPath 'HKCU:\Software\Microsoft\OneDrive\Accounts\Personal' -Name UserFolder
if (!$personal -or $personal -ne $env:OneDriveConsumer) { throw 'asset_backup_personal_account_mismatch' }

$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$manager = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\SyncRootManager'
$roots = @(Get-ChildItem -LiteralPath $manager | Where-Object {
    $_.PSChildName -like "OneDrive!$sid!Personal*" -and
    $_.OpenSubKey('UserSyncRoots').GetValue($sid) -eq $personal
})
if ($roots.Count -ne 1) { throw 'asset_backup_personal_sync_root' }
$root = $roots[0]
$clsid = [guid]$root.GetValue('StorageProviderStatusUISourceFactory')
$factory = [Activator]::CreateInstance([type]::GetTypeFromCLSID($clsid))
$factoryType = [Windows.Storage.Provider.IStorageProviderStatusUISourceFactory, Windows.Storage, ContentType=WindowsRuntime]
$sourceType = [Windows.Storage.Provider.IStorageProviderStatusUISource, Windows.Storage, ContentType=WindowsRuntime]
$source = $factoryType.GetMethod('GetStatusUISource').Invoke($factory, @($root.PSChildName))
$status = $sourceType.GetMethod('GetStatusUI').Invoke($source, @())
$quota = $status.QuotaUI
if ($null -eq $quota) { throw 'asset_backup_quota_unavailable' }
[pscustomobject]@{
    totalBytes = $quota.QuotaTotalInBytes
    usedBytes = $quota.QuotaUsedInBytes
    providerState = $status.ProviderState.ToString()
} | ConvertTo-Json -Compress
