Describe 'NETGRID Startstatus' {
  . (Join-Path $PSScriptRoot '..\netgrid-start-status.ps1')

  It 'waits for the visible window before a warm start can finish' {
    $script:state = @{ Shown = $false; Clock = [Diagnostics.Stopwatch]::StartNew() }
    Mock Start-Sleep { $script:state.Shown = $true }
    Wait-NetgridStatusWindow -Window @{ State = $script:state; Task = @{ IsCompleted = $false } }
    Assert-MockCalled Start-Sleep -Scope It -Times 1 -Exactly
  }

  It 'reports early window termination' {
    { Wait-NetgridStatusWindow -Window @{ State = @{ Shown = $false }; Task = @{ IsCompleted = $true } } } | Should Throw 'NETGRID_START_STATUS_CLOSED'
  }

  It 'reports a stalled window' {
    $state = @{ Shown = $false; Clock = @{ Elapsed = [TimeSpan]::FromSeconds(16) } }
    { Wait-NetgridStatusWindow -Window @{ State = $state; Task = @{ IsCompleted = $false } } } | Should Throw 'NETGRID_START_STATUS_TIMEOUT'
  }
}
