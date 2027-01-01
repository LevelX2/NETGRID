param([ValidateSet('Prepare','Observe','Finalize')][string]$Stage='Prepare',[switch]$AllowPrerelease)
$ErrorActionPreference='Stop'
if ($env:USERNAME -ne 'WDAGUtilityAccount' -or $PSScriptRoot -ne 'C:\NETGRID-TestInput') { throw 'sandbox_guest_context_required' }
. (Join-Path $PSScriptRoot 'windows-updater-harness.ps1')
$resultRoot='C:\NETGRID-TestResult'
$statePath=Join-Path $resultRoot 'rollback-state.json'
$resultPath=Join-Path $resultRoot 'rollback-result.json'
function Save-F44 { param($Value,[string]$Path) $Value | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $Path -Encoding utf8 }
function Quote-F44 { param([string]$Value) '"'+$Value.Replace('"','\"')+'"' }
function Invoke-F44Executable {
  param([string]$Path,[string[]]$Arguments)
  $process=Start-Process -FilePath $Path -ArgumentList @($Arguments | ForEach-Object { Quote-F44 $_ }) -Wait -PassThru -WindowStyle Hidden
  Assert-F44 ($process.ExitCode -eq 0) "f44_executable_failed:$([IO.Path]::GetFileName($Path)):$($process.ExitCode)"
}
function Invoke-F44Marker {
  param([string]$Mode)
  $output=& $node (Join-Path $PSScriptRoot 'test-windows-updater-marker.mjs') $Mode $database $state.marker
  Assert-F44 ($LASTEXITCODE -eq 0) "f44_marker_failed:$Mode"
  $value=$output | ConvertFrom-Json
  Assert-F44 ([bool]$value.ok) "f44_marker_failed:$Mode"
  return $value
}
function Assert-F44NoProduct {
  $items=@(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($state.programRoot+'\',[StringComparison]::OrdinalIgnoreCase) })
  Assert-F44 ($items.Count -eq 0) 'f44_product_processes_remain'
}
if ($Stage -eq 'Prepare') {
  Assert-F44 (-not (Test-Path -LiteralPath $statePath)) 'f44_existing_run_must_remain_untouched'
  Assert-F44 (-not (Test-Path -LiteralPath 'HKLM:\SOFTWARE\LevelX2\NETGRID')) 'existing_netgrid_registration'
  $tools=@(foreach ($name in @('node','npm','pnpm','dotnet','git','wix')) { if (Get-Command $name -ErrorAction SilentlyContinue) { $name } })
  Assert-F44 ($tools.Count -eq 0) 'sandbox_not_clean'
  Assert-F44 (@(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object LocalPort -in 32141,32142).Count -eq 0) 'rollback_ports_busy'
  $base=Read-F44Metadata (Join-Path $PSScriptRoot 'base')
  $target=Read-F44Metadata (Join-Path $PSScriptRoot 'update')
  $plan=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'f44-plan.json') -Raw | ConvertFrom-Json
  Assert-F44 ($plan.schemaVersion -ceq 'netgrid-f44-launcher-plan-v1' -and $plan.baseVersion -ceq $base.product.installerVersion -and
    $plan.updateVersion -ceq $target.product.installerVersion -and $plan.allowPrerelease -eq [bool]$AllowPrerelease) 'f44_prepared_plan_mismatch'
  foreach ($name in @('base\release-metadata.json','update\release-metadata.json','windows-updater-harness.ps1','test-windows-updater-rollback-sandbox.ps1','test-windows-updater-marker.mjs')) {
    $entry=@($plan.inventory | Where-Object path -CEQ $name)
    Assert-F44 ($entry.Count -eq 1 -and (Get-F44Hash (Join-Path $PSScriptRoot $name)) -ceq $entry[0].sha256) 'f44_prepared_input_changed'
  }
  Assert-F44 ([version]$target.product.installerVersion -gt [version]$base.product.installerVersion) 'two_ordered_product_versions_required'
  foreach ($artifact in $base.artifacts) { Assert-F44 ((Get-F44Hash (Join-Path $PSScriptRoot "base\$($artifact.name)")) -ceq $artifact.sha256) 'f44_baseline_artifact_hash_mismatch' }
  $testId=[guid]::NewGuid().ToString('N')
  $state=[ordered]@{ testId=$testId; programRoot="C:\Program Files\NETGRID-E2E-$testId"; dataRoot="C:\ProgramData\NETGRID-E2E-$testId"; marker=[guid]::NewGuid().ToString('N'); base=$base; target=$target; inputs=$plan; allowPrerelease=[bool]$AllowPrerelease; startedUtc=[DateTime]::UtcNow.ToString('O'); phase='preparing' }
  $state.environmentFile=Join-Path $state.dataRoot 'config\runtime.env'
  Save-F44 $state $statePath
  $msi=@($base.artifacts | Where-Object name -like '*.msi')[0]
  $setup=@($base.artifacts | Where-Object name -like '*.exe')[0]
  $arguments=@('/i',(Quote-F44 (Join-Path $PSScriptRoot "base\$($msi.name)")),'/qn','/norestart',('INSTALLFOLDER='+(Quote-F44 $state.programRoot)),('NETGRID_DATA_ROOT='+(Quote-F44 $state.dataRoot)),('NETGRID_SETUP_SOURCE='+(Quote-F44 (Join-Path $PSScriptRoot "base\$($setup.name)"))),"NETGRID_SETUP_SHA256=$($setup.sha256)",'NETGRID_WEB_PORT=32141','NETGRID_SERVER_PORT=32142','INSTALLDESKTOPSHORTCUT=0','/l*v',(Quote-F44 (Join-Path $resultRoot 'rollback-baseline-msi.log')))
  $installer=Start-Process msiexec.exe -ArgumentList $arguments -PassThru -Wait -WindowStyle Hidden
  Assert-F44 ($installer.ExitCode -in 0,3010) "f44_baseline_install_failed:$($installer.ExitCode)"
  $launcher=Join-Path $state.programRoot 'NETGRID.exe'
  foreach ($binding in @(@('NETGRID.exe',$base.runtime.launcherSha256),@('NETGRID.Updater.exe',$base.runtime.updaterSha256))) {
    Assert-F44 ((Get-F44Hash (Join-Path $state.programRoot $binding[0])) -ceq $binding[1]) 'f44_installed_native_hash_mismatch'
  }
  $contractPath=Join-Path $resultRoot 'rollback-contract.json'
  Invoke-F44Executable (Join-Path $state.programRoot 'NETGRID.Updater.exe') @('--audit-contract',$contractPath)
  $contract=Get-Content -LiteralPath $contractPath -Raw | ConvertFrom-Json
  Assert-F44 ($contract.requiresBoundParentAndProceed -and $contract.source -ceq 'github-releases-only') 'f44_baseline_handoff_contract_required'
  $candidatePath=Join-Path $resultRoot 'rollback-candidate.json'
  $checkArguments=@('--check-update-api','https://api.github.com/repos/LevelX2/NETGRID/releases','--check-update-output',$candidatePath,'--current-version',$base.product.installerVersion)
  if ($AllowPrerelease) { $checkArguments+='--allow-prerelease' }
  Invoke-F44Executable $launcher $checkArguments
  Assert-F44Candidate (Get-Content -LiteralPath $candidatePath -Raw | ConvertFrom-Json) $target
  Invoke-F44Executable $launcher @('--headless-verify','--program-root',$state.programRoot,'--environment-file',$state.environmentFile)
  $node=Join-Path $state.programRoot 'runtime\node\node.exe'
  $database=Join-Path $state.dataRoot 'runtime\multiplayer\netgrid.sqlite'
  Assert-F44NoProduct
  $state.seed=Invoke-F44Marker 'seed'
  $state.configurationHash=Get-F44Hash $state.environmentFile
  $state.phase='awaiting-real-launcher'
  Save-F44 $state $statePath
  Write-Host 'Prepared, not accepted. Start Observe before opening NETGRID normally. Explicitly consent to the bound update; enable prereleases in the tray if needed. Do not create a match.'
  return
}
$state=Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
Assert-F44 ($state.testId -cmatch '^[a-f0-9]{32}$' -and $state.programRoot -ceq "C:\Program Files\NETGRID-E2E-$($state.testId)" -and $state.dataRoot -ceq "C:\ProgramData\NETGRID-E2E-$($state.testId)" -and $state.environmentFile -ceq "$($state.dataRoot)\config\runtime.env") 'f44_saved_scope_invalid'
if ($Stage -eq 'Finalize') {
  $result=Get-Content -LiteralPath $resultPath -Raw | ConvertFrom-Json
  Assert-F44 ($result.transactionVerified -and $result.testId -ceq $state.testId) 'f44_transaction_proof_required'
  $result.ok=$false; $result.cleanupVerified=$false; $result.status='transaction-verified-cleanup-pending'
  Save-F44 $result $resultPath
  Assert-F44NoProduct
  foreach ($path in @('HKLM:\SOFTWARE\LevelX2\NETGRID',$state.programRoot,$state.dataRoot)) { Assert-F44 (-not (Test-Path -LiteralPath $path)) "f44_cleanup_pending:$path" }
  Assert-F44 (@(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object LocalPort -in 32141,32142).Count -eq 0) 'f44_cleanup_ports_busy'
  $result.ok=$true; $result.cleanupVerified=$true; $result.status='passed'; $result.finishedUtc=[DateTime]::UtcNow.ToString('O')
  Save-F44 $result $resultPath
  return
}
Assert-F44 ($state.phase -ceq 'awaiting-real-launcher') 'f44_observe_phase_invalid'
$node=Join-Path $state.programRoot 'runtime\node\node.exe'
$database=Join-Path $state.dataRoot 'runtime\multiplayer\netgrid.sqlite'
$blocker=$null
$result=[ordered]@{ schemaVersion='netgrid-f44-launcher-result-v1'; ok=$false; status='running'; transactionVerified=$false; cleanupVerified=$false; testId=$state.testId; baseVersion=$state.base.product.installerVersion; updateVersion=$state.target.product.installerVersion; inputs=$state.inputs; baseProduct=$state.base.product; targetProduct=$state.target.product; startedUtc=$state.startedUtc; finishedUtc=$null }
$state.phase='observing'
Save-F44 $state $statePath
try {
  $deadline=[DateTime]::UtcNow.AddMinutes(40)
  $launcher=$null; $worker=$null; $fault=$null; $rollbackStarted=$false; $verified=$false; $transactionLog=''
  Write-Host 'Observer armed. Open NETGRID normally now and explicitly confirm the update and Windows consent in this guest.'
  while ([DateTime]::UtcNow -lt $deadline) {
    $processes=@(Get-CimInstance Win32_Process)
    if (-not $launcher) {
      $items=@($processes | Where-Object ExecutablePath -eq (Join-Path $state.programRoot 'NETGRID.exe'))
      if ($items.Count) {
        Assert-F44 ($items.Count -eq 1) 'f44_launcher_ambiguous'
        $launcher=Get-Process -Id $items[0].ProcessId
        $words=Split-F44Command $items[0].CommandLine
        Assert-F44 ($words.Count -eq 1 -and (Get-F44Hash $launcher.Path) -ceq $state.base.runtime.launcherSha256) 'f44_normal_launcher_required'
        $state | Add-Member -NotePropertyName launcherId -NotePropertyValue $launcher.Id
        $state | Add-Member -NotePropertyName launcherStart -NotePropertyValue $launcher.StartTime.ToUniversalTime().Ticks
      }
    }
    if ($launcher -and -not $worker) {
      $items=@($processes | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($state.dataRoot+'\runtime\updates\staging\',[StringComparison]::OrdinalIgnoreCase) -and $_.Name -eq 'NETGRID.Updater.exe' })
      if ($items.Count) {
        Assert-F44 ($items.Count -eq 1) 'f44_worker_ambiguous'
        $gateKey=Get-F44GateKey $state.programRoot
        $lease=if (Test-Path -LiteralPath $gateKey) { (Get-ItemProperty -LiteralPath $gateKey -Name Lease -ErrorAction SilentlyContinue).Lease }
        if ($lease) {
          $request=Read-F44Command $items[0].CommandLine
          $worker=Get-Process -Id $items[0].ProcessId
          Assert-F44Handoff $request $state $lease $worker.Id $worker.StartTime.ToUniversalTime().Ticks
          Assert-F44 ($request.image -eq $worker.Path -and (Get-F44Hash $worker.Path) -ceq $state.base.runtime.updaterSha256) 'f44_baseline_updater_required'
          $setup=@($state.target.artifacts | Where-Object name -like '*.exe')[0]
          Assert-F44 ($request['--setup'] -ceq "$($state.dataRoot)\runtime\updates\staging\$($setup.name)" -and $request['--sha256'] -ceq $setup.sha256 -and (Get-F44Hash $request['--setup']) -ceq $setup.sha256) 'f44_downloaded_candidate_mismatch'
          $result.handoff=$request; $result.workerId=$worker.Id; $result.workerStart=$worker.StartTime.ToUniversalTime().Ticks
        }
      }
    }
    $logs=@(Get-ChildItem -LiteralPath (Join-Path $state.dataRoot 'runtime\logs') -Filter 'updater-*.log' -File -ErrorAction SilentlyContinue)
    Assert-F44 ($logs.Count -le 1) 'f44_transaction_log_ambiguous'
    if ($logs.Count) {
      Assert-F44 ($null -ne $worker) 'f44_handoff_missed'
      $transactionLog=Get-Content -LiteralPath $logs[0].FullName -Raw
      Assert-F44 ($transactionLog -notmatch 'update_verified|transaction_failed:|install_failed:') 'f44_expected_health_rollback_missing'
      if (-not $fault -and $transactionLog -match 'backup_verified:([a-f0-9]{32}):([a-f0-9]{64})') {
        $backupId=$Matches[1]; $manifestHash=$Matches[2]
        Assert-F44 $launcher.HasExited 'f44_original_launcher_not_stopped'
        Assert-F44NoProduct
        $manifestPath=Join-Path $state.dataRoot "config\update-backups\$backupId\manifest.json"
        Assert-F44 ((Get-F44Hash $manifestPath) -ceq $manifestHash) 'f44_backup_manifest_mismatch'
        $manifest=Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
        $entry=@($manifest.Entries | Where-Object Path -eq 'runtime\multiplayer\netgrid.sqlite')
        Assert-F44 ($manifest.Version -eq 2 -and $manifest.DataRoot -ceq $state.dataRoot -and $entry.Count -eq 1 -and
          (Get-F44Hash $database) -ceq $entry[0].Sha256) 'f44_snapshot_database_binding_invalid'
        $result.markerBeforeFault=Invoke-F44Marker 'probe'
        # Own guest port only; no replacement Setup, handoff response or registry write.
        $blocker=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Any,32141)
        $blocker.Server.ExclusiveAddressUse=$true
        $blocker.Start()
        $fault=Invoke-F44Marker 'mutate'
        $result.fault=$fault; $result.backupManifestSha256=$manifestHash
        $result.faultObservedUtc=[DateTime]::UtcNow.ToString('O')
      }
      if (-not $rollbackStarted -and $transactionLog -match 'post_install_health_failed:rollback_started') {
        Assert-F44 ($null -ne $fault -and $null -ne $blocker) 'f44_fault_not_applied'
        # A full data restore can replace this live log with its snapshot.
        # Keep the observed transition as evidence before releasing the port.
        $result.rollbackStartedLog=$transactionLog
        # Inspect the committed candidate at the health-failure boundary,
        # never partially copied product files during Windows Installer.
        $candidateLayout=Get-Content -LiteralPath (Join-Path $state.programRoot 'product-layout.json') -Raw | ConvertFrom-Json
        Assert-F44 ($candidateLayout.product.installerVersion -ceq $state.target.product.installerVersion -and $candidateLayout.product.commit -ceq $state.target.product.commit) 'f44_candidate_not_observed'
        foreach ($binding in @(@('NETGRID.exe',$state.target.runtime.launcherSha256),@('NETGRID.Updater.exe',$state.target.runtime.updaterSha256))) {
          Assert-F44 ((Get-F44Hash (Join-Path $state.programRoot $binding[0])) -ceq $binding[1]) 'f44_candidate_native_hash_mismatch'
        }
        $blocker.Stop(); $blocker=$null; $rollbackStarted=$true
      }
      if ($transactionLog -match 'rollback_verified') { $verified=$true; break }
    }
    if ($worker) { $worker.Refresh(); Assert-F44 (-not $worker.HasExited) 'f44_updater_exited_without_rollback' }
    Start-Sleep -Milliseconds 100
  }
  Assert-F44 ($verified -and $rollbackStarted) 'f44_rollback_timeout'
  $layout=Get-Content -LiteralPath (Join-Path $state.programRoot 'product-layout.json') -Raw | ConvertFrom-Json
  Assert-F44 ($layout.product.installerVersion -ceq $state.base.product.installerVersion -and $layout.product.commit -ceq $state.base.product.commit) 'f44_program_rollback_mismatch'
  foreach ($binding in @(@('NETGRID.exe',$state.base.runtime.launcherSha256),@('NETGRID.Updater.exe',$state.base.runtime.updaterSha256))) {
    Assert-F44 ((Get-F44Hash (Join-Path $state.programRoot $binding[0])) -ceq $binding[1]) 'f44_restored_native_hash_mismatch'
  }
  Assert-F44 ((Get-F44Hash $state.environmentFile) -ceq $state.configurationHash) 'f44_configuration_changed'
  $result.restoredMarker=Invoke-F44Marker 'probe'
  $result.transactionLog=$transactionLog; $result.candidateObserved=$candidateLayout.product; $result.transactionVerified=$true; $result.status='transaction-verified-cleanup-pending'
  $result.notificationDialog='separate UI acceptance; not counted by this helper'
  Write-Host 'Transaction verified; not yet accepted. Dismiss the notice, check restart, exit via the tray and uninstall only this test installation normally. Then run Finalize. Never stop an active updater.'
} catch { $result.status='failed'; $result.error=$_.Exception.Message }
finally {
  if ($blocker) { $blocker.Stop() }
  # Never kill the launcher/updater or uninstall across an active lease.
  Save-F44 $result $resultPath
}
if (-not $result.transactionVerified) { exit 2 }
