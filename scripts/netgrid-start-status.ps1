# Keep the shared status window responsive for normal and minimized shortcuts
# on its own STA thread even during synchronous HTTP requests and process stops.
function Start-NetgridStatusWindow {
  $state = [hashtable]::Synchronized(@{
    Message = 'NETGRID wird vorbereitet …'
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
      $form.Controls.AddRange(@($heading, $message, $bar))
      $refresh = {
        if ($state.Done) { $form.Close(); return }
        $heading.Text = 'NETGRID     ·     {0:mm\:ss}' -f $state.Clock.Elapsed
        $message.Text = $state.Message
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
