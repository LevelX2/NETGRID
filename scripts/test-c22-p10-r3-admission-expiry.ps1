param([string]$OutputPath)
$ErrorActionPreference = 'Stop'
$starter = Join-Path $PSScriptRoot 'start-c22-p10-r3-countertrial.ps1'
$tokens = $null; $parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($starter, [ref]$tokens, [ref]$parseErrors)
if ($parseErrors.Count -ne 0) { throw 'Starter syntax errors' }
$function = @($ast.FindAll({ param($node)
  $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and
  $node.Name -eq 'Read-C22CountertrialAdmission'
}, $false))
if ($function.Count -ne 1) { throw 'Expected one actual admission reader' }
# Load only the exact production reader. The launcher body is never executed.
. ([scriptblock]::Create($function[0].Extent.Text))
$oldCulture = [Threading.Thread]::CurrentThread.CurrentCulture
$results = [Collections.Generic.List[object]]::new()
try {
  foreach ($culture in @('de-DE', 'en-US')) {
    [Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::GetCultureInfo($culture)
    $future = [DateTimeOffset]::UtcNow.AddHours(1).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", [Globalization.CultureInfo]::InvariantCulture)
    $expired = [DateTimeOffset]::UtcNow.AddHours(-1).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", [Globalization.CultureInfo]::InvariantCulture)
    foreach ($case in @(
      @{ name = 'future'; value = $future; expected = 'accepted' },
      @{ name = 'expired'; value = $expired; expected = 'Admission expired' },
      @{ name = 'invalid'; value = 'not-an-iso-timestamp'; expected = 'Invalid admission expiresAt:' }
    )) {
      $json = @{ expiresAt = $case.value } | ConvertTo-Json -Compress
      $projected = ConvertFrom-Json -InputObject $json -DateKind String
      if ($projected.expiresAt -isnot [string] -or $projected.expiresAt -cne $case.value) { throw 'Actual JSON projection changed date bytes/type' }
      $failure = $null; $actual = $null
      try { $actual = Read-C22CountertrialAdmission -Json $json } catch { $failure = $_.Exception.Message }
      if ($case.expected -eq 'accepted') {
        if ($null -ne $failure -or $actual.expiresAt -isnot [string] -or $actual.expiresAt -cne $case.value) { throw "Future timestamp rejected or changed under $culture : $failure" }
      } elseif ($null -eq $failure -or -not $failure.StartsWith($case.expected, [StringComparison]::Ordinal)) {
        throw "Wrong fail-closed result for $($case.name) under $culture : $failure"
      }
      $results.Add([ordered]@{ culture = $culture; case = $case.name; projectedType = $projected.expiresAt.GetType().FullName; sourceValue = $case.value; result = $case.expected; passed = $true })
    }
  }
} finally { [Threading.Thread]::CurrentThread.CurrentCulture = $oldCulture }
$proof = [ordered]@{
  schemaVersion = 'netgrid.c22-p10-r3-admission-expiry-check.v1'
  powerShellVersion = $PSVersionTable.PSVersion.ToString()
  actualConvertFromJsonDateKindString = $true
  actualProductionReaderLoadedFromAst = $true
  starterSHA256 = (Get-FileHash -LiteralPath $starter -Algorithm SHA256).Hash.ToLowerInvariant()
  passed = $results.Count; failed = 0; cases = $results.ToArray()
  launcherBodyExecuted = $false; gamesStarted = 0; registryOperations = 0
}
$text = ($proof | ConvertTo-Json -Depth 10) + [Environment]::NewLine
if ($OutputPath) {
  $bytes = [Text.UTF8Encoding]::new($false).GetBytes($text)
  $stream = [IO.File]::Open([IO.Path]::GetFullPath($OutputPath), [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
  try { $stream.Write($bytes, 0, $bytes.Length) } finally { $stream.Dispose() }
}
$text
