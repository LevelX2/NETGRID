param([Parameter(Mandatory=$true)][string]$BaseRoot,[Parameter(Mandatory=$true)][string]$UpdateRoot,[switch]$AllowPrerelease)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'windows-updater-harness.ps1')
$base=Read-F44Metadata $BaseRoot
$target=Read-F44Metadata $UpdateRoot
Assert-F44 ([version]$target.product.installerVersion -gt [version]$base.product.installerVersion) 'two_ordered_product_versions_required'
foreach ($artifact in $base.artifacts) { Assert-F44 ((Get-F44Hash (Join-Path $BaseRoot $artifact.name)) -ceq $artifact.sha256) 'f44_baseline_artifact_hash_mismatch' }
$projectRoot=Split-Path $PSScriptRoot -Parent
$runRoot=Join-Path $projectRoot ('output\windows-updater-sandbox\'+[guid]::NewGuid().ToString('N'))
$inputRoot=Join-Path $runRoot 'input'
$resultRoot=Join-Path $runRoot 'result'
New-Item -ItemType Directory -Path (Join-Path $inputRoot 'base'),(Join-Path $inputRoot 'update'),$resultRoot | Out-Null
foreach ($artifact in $base.artifacts) {
  $copy=Join-Path $inputRoot "base\$($artifact.name)"
  Copy-Item -LiteralPath (Join-Path $BaseRoot $artifact.name) -Destination $copy
  Assert-F44 ((Get-F44Hash $copy) -ceq $artifact.sha256) 'f44_copied_artifact_hash_mismatch'
}
foreach ($source in @(@($BaseRoot,'base'),@($UpdateRoot,'update'))) {
  Copy-Item -LiteralPath (Join-Path $source[0] 'release-metadata.json') -Destination (Join-Path $inputRoot "$($source[1])\release-metadata.json")
}
foreach ($name in @('windows-updater-harness.ps1','test-windows-updater-rollback-sandbox.ps1','test-windows-updater-marker.mjs')) { Copy-Item -LiteralPath (Join-Path $PSScriptRoot $name) -Destination $inputRoot }
$inventory=@(Get-ChildItem -LiteralPath $inputRoot -File -Recurse | ForEach-Object { [ordered]@{path=$_.FullName.Substring($inputRoot.Length+1); bytes=$_.Length; sha256=Get-F44Hash $_.FullName} })
[ordered]@{ schemaVersion='netgrid-f44-launcher-plan-v1'; status='prepared-not-executed'; baseVersion=$base.product.installerVersion; updateVersion=$target.product.installerVersion; allowPrerelease=[bool]$AllowPrerelease; publishedCandidateRequired=$true; inventory=$inventory } | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $inputRoot 'f44-plan.json') -Encoding utf8
$command='powershell.exe -NoProfile -ExecutionPolicy Bypass -NoExit -File C:\NETGRID-TestInput\test-windows-updater-rollback-sandbox.ps1 -Stage Prepare'
if ($AllowPrerelease) { $command+=' -AllowPrerelease' }
@"
<Configuration>
  <vGPU>Disable</vGPU><Networking>Enable</Networking>
  <AudioInput>Disable</AudioInput><VideoInput>Disable</VideoInput>
  <PrinterRedirection>Disable</PrinterRedirection><ClipboardRedirection>Disable</ClipboardRedirection>
  <MemoryInMB>8192</MemoryInMB>
  <MappedFolders>
    <MappedFolder><HostFolder>$([Security.SecurityElement]::Escape($inputRoot))</HostFolder><SandboxFolder>C:\NETGRID-TestInput</SandboxFolder><ReadOnly>true</ReadOnly></MappedFolder>
    <MappedFolder><HostFolder>$([Security.SecurityElement]::Escape($resultRoot))</HostFolder><SandboxFolder>C:\NETGRID-TestResult</SandboxFolder><ReadOnly>false</ReadOnly></MappedFolder>
  </MappedFolders>
  <LogonCommand><Command>$command</Command></LogonCommand>
</Configuration>
"@ | Set-Content -LiteralPath (Join-Path $runRoot 'NETGRID-Updater.wsb') -Encoding utf8
# Deliberately never starts a guest, downloads a candidate or publishes anything.
Write-Output "F44_PREPARED_NOT_EXECUTED root=$runRoot"
