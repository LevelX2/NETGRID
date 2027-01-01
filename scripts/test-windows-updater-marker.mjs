import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { existsSync, lstatSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Testable SQL operation; the CLI below owns the disposable-guest file boundary.
export function updateMarker(database, mode, marker) {
  if (
    !["seed", "probe", "mutate"].includes(mode) ||
    !/^[a-f0-9]{32}$/.test(marker ?? "")
  )
    throw new Error("rollback_marker_arguments_invalid");
  if (mode === "seed") {
    database.exec(
      "CREATE TABLE netgrid_e2e_restore_marker (value TEXT NOT NULL)",
    );
    database
      .prepare("INSERT INTO netgrid_e2e_restore_marker (value) VALUES (?)")
      .run(marker);
    database.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  }
  const values = database
    .prepare("SELECT value FROM netgrid_e2e_restore_marker")
    .all();
  if (values.length !== 1 || values[0].value !== marker)
    throw new Error("rollback_marker_restore_failed");
  let observed = marker;
  if (mode === "mutate") {
    observed = randomUUID().replaceAll("-", "");
    database
      .prepare(
        "UPDATE netgrid_e2e_restore_marker SET value = ? WHERE value = ?",
      )
      .run(observed, marker);
    database.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    const changed = database
      .prepare("SELECT value FROM netgrid_e2e_restore_marker")
      .all();
    if (
      changed.length !== 1 ||
      changed[0].value !== observed ||
      observed === marker
    )
      throw new Error("rollback_marker_mutation_failed");
  }
  const integrity = database.prepare("PRAGMA integrity_check").all();
  if (integrity.length !== 1 || integrity[0].integrity_check !== "ok")
    throw new Error("rollback_integrity_failed");
  return { ok: true, mode, marker, observed, integrity: "ok" };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const [mode, filename, marker] = process.argv.slice(2);
  const expected =
    /^C:\\ProgramData\\NETGRID-E2E-[a-f0-9]{32}\\runtime\\multiplayer\\netgrid\.sqlite$/i;
  if (
    process.env.USERNAME !== "WDAGUtilityAccount" ||
    !expected.test(filename ?? "") ||
    !["seed", "probe", "mutate"].includes(mode) ||
    !/^[a-f0-9]{32}$/.test(marker ?? "") ||
    !existsSync(filename)
  ) {
    throw new Error("rollback_marker_scope_invalid");
  }
  for (let current = filename; ; current = path.dirname(current)) {
    if (lstatSync(current).isSymbolicLink())
      throw new Error("rollback_marker_reparse_path");
    if (path.dirname(current) === current) break;
  }
  const database = new DatabaseSync(filename, { readOnly: mode === "probe" });
  try {
    console.log(JSON.stringify(updateMarker(database, mode, marker)));
  } finally {
    database.close();
  }
}
