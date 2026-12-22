import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { resolveServerRuntimePaths } from "./runtime-paths";

function fixturePath(name: string) {
  return path.join(tmpdir(), "netgrid-runtime-path-fixtures", name);
}

describe("server runtime paths", () => {
  it("keeps repository-relative defaults in the development profile", () => {
    const repositoryRoot = fixturePath("source");
    const paths = resolveServerRuntimePaths({ env: {}, repositoryRoot });

    expect(paths.matchSqlitePath).toBe(
      path.join(
        repositoryRoot,
        "data",
        "runtime",
        "multiplayer",
        "netgrid.sqlite",
      ),
    );
    expect(paths.accountSqlitePath).toBe(paths.matchSqlitePath);
    expect(paths.storageBackupDir).toBe(
      path.join(repositoryRoot, "data", "runtime", "backups"),
    );
  });

  it("resolves development defaults from a package-local start directory", () => {
    const repositoryRoot = fileURLToPath(new URL("../../../", import.meta.url));
    const paths = resolveServerRuntimePaths({
      env: {},
      startDirectory: path.join(repositoryRoot, "apps", "server"),
    });

    expect(paths.maintenanceAuthPath).toBe(
      path.join(repositoryRoot, "data", "runtime", "maintenance", "auth.json"),
    );
  });

  it("binds every default beneath an explicit external data root", () => {
    const dataRoot = fixturePath("data");
    const paths = resolveServerRuntimePaths({
      env: { NETGRID_DATA_ROOT: dataRoot },
      repositoryRoot: fixturePath("source"),
    });

    expect(paths).toEqual({
      dataRoot,
      matchSqlitePath: path.join(
        dataRoot,
        "runtime",
        "multiplayer",
        "netgrid.sqlite",
      ),
      accountSqlitePath: path.join(
        dataRoot,
        "runtime",
        "multiplayer",
        "netgrid.sqlite",
      ),
      storageBackupDir: path.join(dataRoot, "runtime", "backups"),
      connectionAuditLogPath: path.join(
        dataRoot,
        "runtime",
        "logs",
        "connection-audit.ndjson",
      ),
      maintenanceAuthPath: path.join(
        dataRoot,
        "runtime",
        "maintenance",
        "auth.json",
      ),
    });
  });

  it("normalizes overrides and leaves unrelated defaults under the data root", () => {
    const repositoryRoot = fixturePath("source");
    const dataRoot = fixturePath("data");
    const matchOverride = ["configured", "old", "..", "matches.sqlite"].join(
      path.sep,
    );
    const accountRoot = fixturePath("accounts");
    const accountOverride =
      accountRoot + path.sep + ["old", "..", "account.sqlite"].join(path.sep);
    const env = {
      NETGRID_DATA_ROOT: dataRoot,
      NETGRID_SQLITE_STORAGE_PATH: ` ${matchOverride} `,
      NETGRID_ACCOUNT_SQLITE_PATH: ` ${accountOverride} `,
    };

    const paths = resolveServerRuntimePaths({ env, repositoryRoot });
    expect(paths.dataRoot).toBe(dataRoot);
    expect(paths.matchSqlitePath).toBe(
      path.join(repositoryRoot, "configured", "matches.sqlite"),
    );
    expect(paths.accountSqlitePath).toBe(
      path.join(accountRoot, "account.sqlite"),
    );
    expect(paths.storageBackupDir).toBe(
      path.join(dataRoot, "runtime", "backups"),
    );

    const withSharedDatabase = resolveServerRuntimePaths({
      env: { ...env, NETGRID_ACCOUNT_SQLITE_PATH: " " },
      repositoryRoot,
    });
    expect(withSharedDatabase.accountSqlitePath).toBe(paths.matchSqlitePath);
  });

  it("requires an external data root and absolute overrides in release", () => {
    expect(() =>
      resolveServerRuntimePaths({
        env: { NETGRID_RUNTIME_PROFILE: "release" },
      }),
    ).toThrowError(
      expect.objectContaining({ code: "release_data_root_required" }),
    );
    expect(() =>
      resolveServerRuntimePaths({
        env: {
          NETGRID_RUNTIME_PROFILE: "release",
          NETGRID_DATA_ROOT: fixturePath("data"),
          NETGRID_STORAGE_BACKUP_DIR: "relative/backups",
        },
      }),
    ).toThrowError(
      expect.objectContaining({
        code: "release_runtime_path_must_be_absolute",
      }),
    );
  });

  it("allows two completely isolated release roots", () => {
    const first = resolveServerRuntimePaths({
      env: {
        NETGRID_RUNTIME_PROFILE: "release",
        NETGRID_DATA_ROOT: fixturePath("data-a"),
      },
    });
    const second = resolveServerRuntimePaths({
      env: {
        NETGRID_RUNTIME_PROFILE: "release",
        NETGRID_DATA_ROOT: fixturePath("data-b"),
      },
    });

    for (const paths of [first, second])
      for (const value of Object.values(paths)) {
        const relative = path.relative(paths.dataRoot, value);
        expect(path.isAbsolute(relative)).toBe(false);
        expect(relative.split(path.sep)[0]).not.toBe("..");
      }
    expect(first.matchSqlitePath).not.toBe(second.matchSqlitePath);
  });
});
