# Keep the shared status window responsive for normal and minimized shortcuts
# on its own STA thread even during synchronous HTTP requests and process stops.
function Start-NetgridStatusWindow {
  $state = [hashtable]::Synchronized(@{
    Message = 'NETGRID wird vorbereitet …'
    RestartPrompt = $null
    RestartApproved = $null
    Clock = [Diagnostics.Stopwatch]::StartNew()
    Shown = $false
    Done = $false
  })
  $runspace = [runspacefactory]::CreateRunspace()
  $runspace.ApartmentState = 'STA'
  $runspace.ThreadOptions = 'ReuseThread'
  $runspace.Open()
  $view = [powershell]::Create()
  $view.Runspace = $runspace
  [void]$view.AddScript({
    param($state)
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.Application]::EnableVisualStyles()
    $form = New-Object System.Windows.Forms.Form
    $timer = New-Object System.Windows.Forms.Timer
    try {
      $form.Text = 'NETGRID starten'
      $form.StartPosition = 'CenterScreen'
      $form.FormBorderStyle = 'FixedDialog'
      $form.ControlBox = $false
      $form.AutoScaleMode = 'Dpi'
      $form.AutoScaleDimensions = [Drawing.SizeF]::new(96, 96)
      $form.ClientSize = [Drawing.Size]::new(460, 148)
      $form.BackColor = [Drawing.Color]::FromArgb(19, 32, 45)
      $form.ForeColor = [Drawing.Color]::White
      $heading = New-Object System.Windows.Forms.Label
      $heading.SetBounds(22, 16, 410, 28)
      $heading.Font = [Drawing.Font]::new('Segoe UI', 11, [Drawing.FontStyle]::Bold)
      $heading.ForeColor = [Drawing.Color]::FromArgb(106, 225, 214)
      $message = New-Object System.Windows.Forms.Label
      $message.SetBounds(22, 50, 416, 54)
      $message.Font = [Drawing.Font]::new('Segoe UI', 10)
      $bar = New-Object System.Windows.Forms.ProgressBar
      $bar.SetBounds(24, 112, 412, 10)
      $bar.Style = 'Marquee'
      $restart = New-Object System.Windows.Forms.Button
      $restart.Text = 'Neu starten'
      $restart.SetBounds(196, 0, 116, 32)
      $restart.BackColor = $heading.ForeColor
      $restart.ForeColor = $form.BackColor
      $cancel = New-Object System.Windows.Forms.Button
      $cancel.Text = 'Abbrechen'
      $cancel.SetBounds(322, 0, 116, 32)
      $cancel.BackColor = [Drawing.Color]::FromArgb(45, 63, 80)
      foreach ($button in @($restart, $cancel)) {
        $button.Visible = $false
        $button.Font = $message.Font
        $button.FlatStyle = 'Flat'
        $button.FlatAppearance.BorderSize = 0
      }
      $form.Controls.AddRange(@($heading, $message, $bar, $restart, $cancel))
      $compact = @{}
      $answer = {
        param([bool]$approved)
        $form.CancelButton = $null
        $form.ControlBox = $false
        $restart.Visible = $cancel.Visible = $false
        $message.Height = $compact.MessageHeight
        $message.Text = $state.Message
        $form.ClientSize = $compact.Size
        $bar.Visible = $true
        $state.RestartPrompt = $null
        $state.RestartApproved = $approved
      }
      $restart.Add_Click({ & $answer $true })
      $cancel.Add_Click({ & $answer $false })
      $form.Add_FormClosing({
        if ($restart.Visible -and -not $state.Done) {
          $_.Cancel = $true
          & $answer $false
        }
      })
      $refresh = {
        if ($state.Done) { $form.Close(); return }
        $heading.Text = 'NETGRID     ·     {0:mm\:ss}' -f $state.Clock.Elapsed
        if ($restart.Visible) { return }
        if (-not $state.RestartPrompt) {
          $message.Text = $state.Message
          return
        }

        # Measure after DPI scaling and wrap the full warning above the buttons.
        $compact.Size = $form.ClientSize
        $compact.MessageHeight = $message.Height
        $bar.Visible = $false
        $message.Text = $state.RestartPrompt
        $message.Height = $message.GetPreferredSize([Drawing.Size]::new($message.Width, 0)).Height
        $restart.Top = $cancel.Top = $message.Bottom + $heading.Top
        $form.ControlBox = $true
        $form.ClientSize = [Drawing.Size]::new($compact.Size.Width, $cancel.Bottom + $heading.Top)
        $restart.Visible = $cancel.Visible = $true
        $form.CancelButton = $cancel
        $cancel.DialogResult = 'None'
        [void]$cancel.Focus()
      }
      $timer.Interval = 200
      $timer.Add_Tick($refresh)
      $form.Add_Shown({
        $form.WindowState = 'Normal'
        $form.Activate()
        & $refresh
        $state.Shown = $true
      })
      $timer.Start()
      [void]$form.ShowDialog()
    } finally {
      $timer.Dispose()
      $form.Dispose()
    }
  }).AddArgument($state)
  $window = [pscustomobject]@{ State = $state; View = $view; Task = $view.BeginInvoke() }
  try {
    Wait-NetgridStatusWindow -Window $window
    return $window
  } catch {
    Stop-NetgridStatusWindow -Window $window
    throw
  }
}

function Request-NetgridStartupRestart {
  param([Parameter(Mandatory = $true)][string]$Message)
  Write-Host "[NETGRID] $Message"
  Write-LauncherLog "Launcher restart requested: $Message"
  $statusWindow.State.RestartApproved = $null
  $statusWindow.State.RestartPrompt = $Message
  while ($null -eq $statusWindow.State.RestartApproved) {
    if ($statusWindow.Task.IsCompleted) { throw 'NETGRID_START_STATUS_CLOSED' }
    Start-Sleep -Milliseconds 50
  }
  return $statusWindow.State.RestartApproved
}

function Wait-NetgridStatusWindow {
  param($Window)
  # A warm restart can otherwise finish before the STA thread shows its form.
  while (-not $Window.State.Shown) {
    if ($Window.Task.IsCompleted) { throw 'NETGRID_START_STATUS_CLOSED' }
    if ($Window.State.Clock.Elapsed.TotalSeconds -ge 15) { throw 'NETGRID_START_STATUS_TIMEOUT' }
    Start-Sleep -Milliseconds 20
  }
}

function Stop-NetgridStatusWindow {
  param($Window)
  $Window.State.Done = $true
  try {
    [void]$Window.View.EndInvoke($Window.Task)
  } finally {
    $Window.View.Runspace.Dispose()
    $Window.View.Dispose()
  }
}

function Write-NetgridStatus {
  param([Parameter(Mandatory = $true)][string]$Message)
  $statusWindow.State.Message = $Message
  Write-Host "[NETGRID] $Message"
  Write-LauncherLog "Status $Message"
}
