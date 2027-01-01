import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { updateMarker } from "./test-windows-updater-marker.mjs";

const marker = "1".repeat(32);
test("marker detects a changed value and only accepts the restored original", () => {
  const db = new DatabaseSync(":memory:");
  try {
    assert.equal(updateMarker(db, "seed", marker).observed, marker);
    assert.equal(updateMarker(db, "probe", marker).integrity, "ok");
    const fault = updateMarker(db, "mutate", marker);
    assert.notEqual(fault.observed, marker);
    assert.throws(
      () => updateMarker(db, "probe", marker),
      /rollback_marker_restore_failed/,
    );
    db.prepare("UPDATE netgrid_e2e_restore_marker SET value = ?").run(marker);
    assert.equal(updateMarker(db, "probe", marker).observed, marker);
    db.prepare("INSERT INTO netgrid_e2e_restore_marker VALUES (?)").run(marker);
    assert.throws(
      () => updateMarker(db, "probe", marker),
      /rollback_marker_restore_failed/,
    );
  } finally {
    db.close();
  }
});

test("invalid marker operations cannot create a table", () => {
  const db = new DatabaseSync(":memory:");
  try {
    for (const [mode, value] of [
      ["delete", marker],
      ["seed", "bad"],
    ]) {
      assert.throws(
        () => updateMarker(db, mode, value),
        /rollback_marker_arguments_invalid/,
      );
    }
    assert.equal(
      db
        .prepare(
          "SELECT count(*) AS n FROM sqlite_master WHERE name='netgrid_e2e_restore_marker'",
        )
        .get().n,
      0,
    );
  } finally {
    db.close();
  }
});

test("marker CLI rejects host execution before opening a database", () => {
  const result = spawnSync(
    process.execPath,
    [
      fileURLToPath(
        new URL("./test-windows-updater-marker.mjs", import.meta.url),
      ),
      "mutate",
      "C:\\ProgramData\\NETGRID-E2E-" +
        marker +
        "\\runtime\\multiplayer\\netgrid.sqlite",
      marker,
    ],
    { env: { ...process.env, USERNAME: "host-test" }, encoding: "utf8" },
  );
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /rollback_marker_scope_invalid/);
});

test(
  "Windows harness parses and rejects wrong candidates, parents and lease owners",
  { skip: process.platform !== "win32" },
  () => {
    const root = fileURLToPath(new URL("./", import.meta.url)).replaceAll(
      "'",
      "''",
    );
    const command = String.raw`
$ErrorActionPreference='Stop'
. '${root}windows-updater-harness.ps1'
foreach ($name in @('windows-updater-harness.ps1','test-windows-updater-rollback-sandbox.ps1','prepare-windows-updater-sandbox.ps1','run-windows-installer-sandbox.ps1','test-windows-installer-sandbox-guest.ps1')) {
  $tokens=$null; $errors=$null
  [Management.Automation.Language.Parser]::ParseFile(('${root}'+$name),[ref]$tokens,[ref]$errors) | Out-Null
  if ($errors.Count) { throw ($errors | Out-String) }
}
function Reject { param([scriptblock]$Action,[string]$Code)
  $rejected=$false
  try { & $Action } catch { if ($_.Exception.Message -ne $Code) { throw }; $rejected=$true }
  if (-not $rejected) { throw 'expected_rejection_missing' }
}
$hash='a'*64; $lease='b'*32; $session='c'*32
$metadata=[pscustomobject]@{ product=@{installerVersion='1.0.2'}; artifacts=@(@{name='NETGRID-Setup-1.0.2-x64.exe';sha256=$hash}) }
$candidate=@{Version='1.0.2';SetupName='NETGRID-Setup-1.0.2-x64.exe';SetupSha256=$hash;SetupUrl='https://github.com/LevelX2/NETGRID/releases/download/v1.0.2/NETGRID-Setup-1.0.2-x64.exe'}
Assert-F44Candidate $candidate $metadata
foreach ($field in @('Version','SetupName','SetupSha256','SetupUrl')) {
  $wrong=$candidate.Clone(); $wrong[$field]='wrong'
  Reject { Assert-F44Candidate $wrong $metadata } 'f44_published_candidate_binding_invalid'
}
Reject { Assert-F44Candidate $null $metadata } 'f44_published_candidate_binding_invalid'
$state=@{launcherId=123;launcherStart=456L;programRoot='C:\Program Files\NETGRID-E2E-test';environmentFile='C:\ProgramData\NETGRID-E2E-test\config\runtime.env'}
$line='"C:\staging\NETGRID.Updater.exe" --apply --parent-pid 123 --parent-start 456 --setup "C:\staging\setup.exe" --sha256 '+$hash+' --program-root "'+$state.programRoot+'" --environment-file "'+$state.environmentFile+'" --update-lease '+$lease+' --handoff-session '+$session+' --restart'
$request=Read-F44Command $line
$record='3|'+$lease+'|preparing|0|123|456|789|1011||'
Assert-F44Handoff $request $state $record 789 1011
Assert-F44Handoff $request $state ('3|'+$lease+'|stopping|0|0|0|789|1011||') 789 1011
foreach ($field in @('--parent-pid','--parent-start','--program-root','--environment-file','--update-lease','--handoff-session')) {
  $wrong=$request.Clone(); $wrong[$field]='wrong'
  Reject { Assert-F44Handoff $wrong $state $record 789 1011 } 'f44_actual_launcher_handoff_not_proven'
}
Reject { Assert-F44Handoff $request $state $record 999 1011 } 'f44_actual_launcher_handoff_not_proven'
Reject { Assert-F44Handoff $request $state $record 789 999 } 'f44_actual_launcher_handoff_not_proven'
foreach ($wrong in @($line.Replace('--handoff-session','--unknown'),$line.Replace('--parent-start','--parent-pid'),$line.Replace(' --restart',''))) {
  Reject { Read-F44Command $wrong } 'f44_handoff_arguments_invalid'
}
if ((Get-F44GateKey $state.programRoot) -ne (Get-F44GateKey $state.programRoot.ToLowerInvariant())) { throw 'gate_root_normalization_failed' }
Write-Output 'F44_CONTRACT_CHECKS_OK'
`;
    const result = spawnSync(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", command],
      { encoding: "utf8", timeout: 30_000 },
    );
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /F44_CONTRACT_CHECKS_OK/);
  },
);

test(
  "all rollback stages refuse the host; the retired matrix switch refuses early",
  { skip: process.platform !== "win32" },
  () => {
    for (const stage of ["Prepare", "Observe", "Finalize"]) {
      const result = spawnSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-ExecutionPolicy",
          "Bypass",
          "-File",
          fileURLToPath(
            new URL(
              "./test-windows-updater-rollback-sandbox.ps1",
              import.meta.url,
            ),
          ),
          "-Stage",
          stage,
        ],
        { encoding: "utf8", timeout: 10_000 },
      );
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /sandbox_guest_context_required/);
    }
    const result = spawnSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        fileURLToPath(
          new URL("./run-windows-installer-sandbox.ps1", import.meta.url),
        ),
        "-IncludeRollback",
      ],
      { encoding: "utf8", timeout: 10_000 },
    );
    assert.notEqual(result.status, 0);
    assert.match(
      result.stderr,
      /use_prepare_windows_updater_sandbox_for_actual_launcher_handoff/,
    );
  },
);
