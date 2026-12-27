[CmdletBinding(DefaultParameterSetName='New')]
param(
  [Parameter(Mandatory, ParameterSetName='New')]
  [string]$Name,
  [Parameter(ParameterSetName='New')]
  [string]$Base = 'main',
  [Parameter(Mandatory, ParameterSetName='Expand')]
  [switch]$Expand,
  [ValidateSet('Standard','AI','Web','Full')]
  [string]$Profile = 'Standard',
  [Parameter(ParameterSetName='New')]
  [ValidateSet('Git','Packages')]
  [string]$AssetSource = 'Packages'
)
$ErrorActionPreference = 'Stop'
if ($Expand) {
  & node (Join-Path $PSScriptRoot 'netgrid-worktree.mjs') expand $Profile
} else {
  & node (Join-Path $PSScriptRoot 'netgrid-worktree.mjs') new $Profile $Name $Base ($AssetSource.ToLowerInvariant())
}
if ($LASTEXITCODE -ne 0) { throw "NETGRID_WORKTREE_FAILED ($LASTEXITCODE)" }
