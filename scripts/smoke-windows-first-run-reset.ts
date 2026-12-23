// Local Windows integration only; no installation, registry access or real credentials.
// Run with pnpm exec tsx scripts/smoke-windows-first-run-reset.ts <dotnet.exe> <release-node.exe> <built-maintenance-auth.mjs>
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { JsonFileMaintenanceCredentialStore, MaintenanceAuthService } from "../apps/server/src/maintenance-auth";

if (process.platform !== "win32" || process.argv.length !== 5) {
  throw new Error("Windows required; supply dotnet, release Node, built maintenance-auth.mjs");
}
const [dotnet, node, cli] = process.argv.slice(2).map((value) => path.resolve(value));
const scratch = mkdtempSync(path.join(tmpdir(), "ng-first-run-reset-"));
const programRoot = path.join(scratch, "program");
const dataRoot = path.join(scratch, "data");
try {
  mkdirSync(programRoot);
  mkdirSync(dataRoot);
  writeFileSync(path.join(scratch, "synthetic-only"), "no real installation");
  const files = ["games/game.json", "decks/deck.json", "profiles/player.json", "config/settings.json"];
  const originals = new Map<string, Buffer>();
  for (const relative of files) {
    const file = path.join(dataRoot, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    const data = Buffer.from(JSON.stringify({ fixture: relative }));
    writeFileSync(file, data);
    originals.set(file, data);
  }
  const store = new JsonFileMaintenanceCredentialStore(path.join(dataRoot, "runtime", "maintenance", "auth.json"));
  const auth = new MaintenanceAuthService(store);
  const oldPassword = "synthetic-existing-password-2026";
  const newPassword = "synthetic-reset-password-2026";
  await auth.bootstrapPassword(oldPassword);
  const oldSession = await auth.createSession(oldPassword);
  assert.ok(oldSession);
  assert.equal((await auth.authenticateSession(oldSession.sessionToken)).ok, true);
  const child = spawnSync(dotnet, [
    "run", "--project", "tests/windows/Netgrid.FirstRun.Tests/Netgrid.FirstRun.Tests.csproj",
    "-c", "Release", "--", "--reset-integration", node, cli, programRoot, dataRoot,
  ], { encoding: "utf8", windowsHide: true, timeout: 180_000 });
  if (child.error) throw child.error;
  assert.equal(child.status, 0, child.stderr);
  assert.match(child.stdout, /FIRST_RUN_RESET_INTEGRATION_OK actualCli=true/);
  assert.equal(await auth.verifyPassword(oldPassword), false);
  assert.equal(await auth.verifyPassword(newPassword), true);
  assert.deepEqual(await auth.authenticateSession(oldSession.sessionToken), { ok: false, errorCode: "maintenance_session_revoked" });
  assert.ok(await auth.createSession(newPassword));
  for (const [file, original] of originals) assert.deepEqual(readFileSync(file), original);
  console.log("WINDOWS_FIRST_RUN_RESET_SMOKE_OK newLogin=true oldLogin=false oldSessionRevoked=true syntheticDataUnchanged=true");
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
