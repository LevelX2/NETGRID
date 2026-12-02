$starterAst = [System.Management.Automation.Language.Parser]::ParseFile((Join-Path $PSScriptRoot '..\start-netgrid.ps1'), [ref]$null, [ref]$null)
foreach ($functionName in @('Stop-ProcessTrees', 'Stop-NetgridWebProcessTrees')) {
  $definition = $starterAst.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq $functionName }, $true)
  Invoke-Expression $definition.Extent.Text
}
function Write-LauncherLog { param($Message) throw 'Log must be mocked' }

Describe "Webneustart beendet auch verwaiste Konsolenprozesse" {
  BeforeEach {
    $script:processSnapshot = @(
      [pscustomobject]@{ ProcessId = 101; ParentProcessId = 1; Name = 'cmd.exe'; CommandLine = 'cmd.exe /d /c corepack pnpm --filter @netgrid/web exec next dev --webpack --hostname 0.0.0.0 --port 3100 >> web.log 2>&1' },
      [pscustomobject]@{ ProcessId = 201; ParentProcessId = 1; Name = 'cmd.exe'; CommandLine = 'cmd.exe /d /c corepack pnpm --filter @netgrid/web exec next dev --webpack --port 3100 >> web.log 2>&1' },
      [pscustomobject]@{ ProcessId = 202; ParentProcessId = 201; Name = 'node.exe'; CommandLine = 'node corepack.js pnpm --filter @netgrid/web exec next dev --webpack --port 3100' },
      [pscustomobject]@{ ProcessId = 203; ParentProcessId = 202; Name = 'node.exe'; CommandLine = 'node next dev --port 3100' },
      [pscustomobject]@{ ProcessId = 204; ParentProcessId = 203; Name = 'node.exe'; CommandLine = 'node next/dist/server/lib/start-server.js' },
      [pscustomobject]@{ ProcessId = 301; ParentProcessId = 1; Name = 'cmd.exe'; CommandLine = 'cmd.exe /d /c corepack pnpm --filter @netgrid/server dev' },
      [pscustomobject]@{ ProcessId = 401; ParentProcessId = 1; Name = 'cmd.exe'; CommandLine = 'cmd.exe /d /c corepack pnpm --filter @netgrid/web exec next dev --port 3101' },
      [pscustomobject]@{ ProcessId = 402; ParentProcessId = 401; Name = 'node.exe'; CommandLine = 'node next dev --port 3101' },
      [pscustomobject]@{ ProcessId = 501; ParentProcessId = 1; Name = 'node.exe'; CommandLine = 'node corepack.js pnpm --filter @netgrid/web exec vitest run' },
      [pscustomobject]@{ ProcessId = 601; ParentProcessId = 1; Name = 'powershell.exe'; CommandLine = 'powershell -Command "corepack pnpm --filter @netgrid/web exec next dev --port 3100"' },
      [pscustomobject]@{ ProcessId = 701; ParentProcessId = 1; Name = 'cmd.exe'; CommandLine = 'cmd.exe /d /c corepack pnpm --filter @netgrid/web exec next dev --port 31000' }
    )
    Mock Get-CimInstance { $script:processSnapshot }
    Mock Stop-Process {}
    Mock Start-Sleep {}
    Mock Write-LauncherLog {}
  }

  It "beendet den Batch-Elternprozess auch ohne laufenden Weblistener oder Kindprozess" {
    $script:processSnapshot = @($script:processSnapshot | Where-Object { $_.ProcessId -eq 101 })
    Stop-NetgridWebProcessTrees
    Assert-MockCalled Stop-Process -Scope It -Times 1 -Exactly -ParameterFilter { $Id -eq 101 -and $Force }
    Assert-MockCalled Write-LauncherLog -Scope It -Times 1 -Exactly -ParameterFilter { $Message -match 'pid=101 reason=web-restart' }
  }

  It "beendet alle Webnachfahren genau einmal und erhält Server, Worktrees und Tests" {
    Stop-NetgridWebProcessTrees
    foreach ($expectedId in @(101, 201, 202, 203, 204)) {
      Assert-MockCalled Stop-Process -Scope It -Times 1 -Exactly -ParameterFilter { $Id -eq $expectedId -and $Force }
    }
    Assert-MockCalled Stop-Process -Scope It -Times 5 -Exactly
    Assert-MockCalled Stop-Process -Scope It -Times 0 -Exactly -ParameterFilter { $Id -in @(301, 401, 402, 501, 601, 701) }
  }

  It "benötigt ohne passende Prozesse keinen Stopp und keine Wartezeit" {
    $script:processSnapshot = @()
    Stop-NetgridWebProcessTrees
    Assert-MockCalled Stop-Process -Scope It -Times 0 -Exactly
    Assert-MockCalled Start-Sleep -Scope It -Times 0 -Exactly
  }
}
