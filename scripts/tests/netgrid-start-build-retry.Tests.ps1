# Exercise the real start loop with simulated endpoints. Never launch the
# desktop starter or touch any listener, browser or database from a test.
Describe "Versionswechsel während des NETGRID-Starts" {
  $ast = [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $PSScriptRoot '..\start-netgrid.ps1'), [ref]$null, [ref]$null)
  $startup = $ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Invoke-NetgridStartup' }, $true).Body
  $loop = $startup.EndBlock.Statements | Where-Object { $_ -is [System.Management.Automation.Language.WhileStatementAst] }
  $setup = $startup.EndBlock.Statements | Where-Object { $_ -is [System.Management.Automation.Language.AssignmentStatementAst] -and $_.Left.Extent.Text -in '$RestartServer', '$buildRetries', '$maxBuildRetries' }
  $attempts = ($setup.Extent.Text + $loop.Extent.Text) -join [Environment]::NewLine

  function Write-LauncherLog { param($Message) }
  function Write-NetgridStatus { param($Message) $script:messages += $Message }
  function Stop-PortListeners { param($Ports) $script:stopped += $Ports }
  function Stop-NetgridServerProcessTrees {}
  function Stop-NetgridWebProcessTrees {}
  function Request-NetgridStartupRestart { throw 'Unerwarteter Neustartdialog' }
  function Start-NetgridProcess {
    param($Command, $LogPath, $Environment, $WorkingDirectory)
    if ($Command -eq 'server') { $script:runningServer = $script:serverBuilds[$script:checks] }
    elseif ($Command -like '*@netgrid/web*') { $script:runningWeb = $script:webBuilds[$script:checks] }
    else { throw 'Unerwartetes Startkommando' }
  }
  function Test-NetgridLocalPortListener { param($Port) return $true }
  function Test-Endpoint { param($Url) return $true }
  function Wait-Endpoint { param($Url, $Service, $StartedProcess, $StartMessage, $Seconds) return $true }
  function Get-NetgridServerBuildIdentity { param($Url) return $script:runningServer }
  function Get-NetgridWebStartupStatus {
    param($ServerUrl, $WebUrl)
    return [pscustomobject]@{ BindingMatches = $true; BuildIdentity = $script:runningWeb }
  }
  function Test-NetgridBrowserConnection {
    param($ServerUrl, $WebUrl)
    $script:checks++
    if ($script:checks -gt 3) { throw 'Unbegrenzter Startversuch' }
    return $script:checks -ne $script:invalidOriginAt
  }
  function Get-NetgridCheckoutBuildIdentity {
    param($ProjectRoot)
    return $script:revisions[$script:checks - 1]
  }

  BeforeEach {
    $old = '1.0/11320/075869da3'
    $new = '1.0/11324/d6bb84688'
    $checkoutBuild = $old
    $script:revisions = @($new, $new, $new)
    $script:runningServer = $old
    $script:runningWeb = $old
    $script:serverBuilds = @($old, $new, $new)
    $script:webBuilds = @($new, $new, $new)
    $script:checks = 0
    $script:invalidOriginAt = 0
    $script:stopped = @()
    $script:messages = @()
    $serverReadyLanBefore = $true
    $serverModeMismatch = $false
    $RestartServer = $false
    $RestartWeb = $false
    $projectRoot = $TestDrive
    $serverLog = Join-Path $TestDrive 'server.log'
    $serverCommand = 'server'
    $serverEnvironment = @{ NETGRID_SERVER_BASE_URL = 'http://server.invalid' }
  }

  It "zieht bei 11320 auf dem Server und 11324 im Web nur den Server nach" {
    $RestartServer = $true
    $RestartWeb = $true
    # The initial server launch still sees 11320, the subsequent web launch 11324.
    Invoke-Expression $attempts
    $buildsMatch | Should Be $true
    $checkoutBuild | Should Be $new
    $script:checks | Should Be 2
    ($script:stopped -join ',') | Should Be '8787,3100,8787'
    ($script:messages -join ' ') | Should Match 'Aktualisiere Server automatisch'
  }

  It "erkennt auch zwei untereinander passende alte Dienste" {
    Invoke-Expression $attempts
    ($script:stopped -join ',') | Should Be '8787,3100'
    $script:checks | Should Be 2
    $buildsMatch | Should Be $true
  }

  It "verwendet den aktuellen Server bei veraltetem Webclient weiter" {
    $script:runningServer = $new
    $script:webBuilds = @($old, $new, $new)
    $RestartWeb = $true
    Invoke-Expression $attempts
    ($script:stopped -join ',') | Should Be '3100,3100'
    ($script:messages -join ' ') | Should Match 'Aktualisiere Webclient automatisch'
    $script:checks | Should Be 2
    $buildsMatch | Should Be $true
  }

  It "akzeptiert zwei bereits aktuelle Dienste ohne weiteren Neustart" {
    $script:runningServer = $new
    $script:runningWeb = $new
    Invoke-Expression $attempts
    $script:checks | Should Be 1
    $script:stopped.Count | Should Be 0
    $buildsMatch | Should Be $true
  }

  It "ermittelt die Zielversion auch nach einem zweiten Wechsel neu" {
    $third = '1.0/11325/123456789'
    $script:revisions = @($new, $third, $third)
    $script:serverBuilds = @($old, $new, $third)
    $script:webBuilds = @($old, $new, $third)
    Invoke-Expression $attempts
    $script:checks | Should Be 3
    $checkoutBuild | Should Be $third
    $buildsMatch | Should Be $true
  }

  It "begrenzt wiederholte Abweichungen und gibt keinen alten Stand frei" {
    $script:serverBuilds = @($old, $old, $old)
    Invoke-Expression $attempts
    ($script:stopped -join ',') | Should Be '8787,3100,8787'
    $script:checks | Should Be 3
    $buildsMatch | Should Be $false
  }

  It "verweigert bei ungültiger Browserfreigabe auch im zweiten Durchlauf den Start" {
    $script:invalidOriginAt = 2
    Invoke-Expression $attempts
    $script:checks | Should Be 2
    $browserReady | Should Be $false
    $buildsMatch | Should Be $false
  }

  It "holt nach einem Kaltstart mit Moduswechsel nur den alten Webclient nach" {
    $serverModeMismatch = $true
    $RestartWeb = $true
    $script:serverBuilds = @($new, $new, $new)
    $script:webBuilds = @($old, $new, $new)
    Invoke-Expression $attempts
    ($script:stopped -join ',') | Should Be '8787,3100,3100'
    $buildsMatch | Should Be $true
  }

  It "verweigert eine fehlende Webkennung nach dem Start ohne Wiederholung" {
    $RestartWeb = $true
    $script:webBuilds = @('', $new, $new)
    Invoke-Expression $attempts
    $script:checks | Should Be 1
    $buildsMatch | Should Be $false
    $buildRetries | Should Be 0
  }

  It "startet bei fehlender Serverkennung keinen Dienst neu" {
    $script:runningServer = $null
    Invoke-Expression $attempts
    $script:stopped.Count | Should Be 0
    $buildsMatch | Should Be $false
  }
}
