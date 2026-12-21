# Install only in the stable local checkout. No credentials, elevated rights or network access.
[CmdletBinding(SupportsShouldProcess)]
param([switch]$Ensure)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$name = 'NETGRID - Decklabor'
$node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$account = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
function Test-DeckLabUser([string]$Identity) {
    if (-not $Identity) { return $false }
    if ($Identity.StartsWith('S-1-')) { return $Identity -eq [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value }
    $sid = ([System.Security.Principal.NTAccount]::new($Identity)).Translate([System.Security.Principal.SecurityIdentifier])
    return $sid.Value -eq [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
}
$arguments = '--import tsx scripts/deck-lab/cli.mjs drain'
$present = Get-ScheduledTask | Where-Object { $_.TaskName -eq $name -and $_.TaskPath -eq '\' }
if ($present) {
    if ($Ensure -and $present.Actions.Count -eq 1 -and $present.Actions[0].Execute -eq $node -and
        $present.Actions[0].WorkingDirectory -eq $root -and $present.Actions[0].Arguments -eq $arguments -and
        $present.State -ne 'Disabled' -and (Test-DeckLabUser $present.Principal.UserId) -and
        $present.Triggers.Count -eq 1 -and $present.Triggers[0].CimClass.CimClassName -eq 'MSFT_TaskLogonTrigger' -and
        $present.Triggers[0].Enabled -and (Test-DeckLabUser $present.Triggers[0].UserId)) {
        return
    }
    throw 'Die Aufgabe NETGRID - Decklabor ist bereits vorhanden. Vor einer Änderung die Bindung prüfen.'
}
$action = New-ScheduledTaskAction -Execute $node -WorkingDirectory $root -Argument $arguments
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $account
$principal = New-ScheduledTaskPrincipal -UserId $account -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -Hidden
if ($PSCmdlet.ShouldProcess($name,'Beim Anmelden die lokale Decklabor-Warteschlange fortsetzen')) {
    Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'Offene NETGRID-Deckmessungen fortsetzen. Beendet sich bei leerer Warteschlange.'
}
