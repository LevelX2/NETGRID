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

  function Write-LauncherLog { param($Message) }

  It 'waits for a fresh decision in the status window for each restart' {
    $script:state = @{}
    $statusWindow = @{ State = $script:state; Task = @{ IsCompleted = $false } }
    Mock Start-Sleep {
      $script:state.RestartApproved = $script:state.RestartPrompt -eq 'Restart both?'
    }
    Request-NetgridStartupRestart 'Restart both?' | Should Be $true
    Request-NetgridStartupRestart 'Restart web?' | Should Be $false
    Assert-MockCalled Start-Sleep -Scope It -Times 2 -Exactly
  }

  It 'stops waiting if the window closes before a restart decision' {
    $statusWindow = @{ State = @{}; Task = @{ IsCompleted = $true } }
    { Request-NetgridStartupRestart 'Restart?' } | Should Throw 'NETGRID_START_STATUS_CLOSED'
  }
}
