import { mkdtempSync, rmdirSync } from "node:fs";
import path from "node:path";
import { jobParent } from "../netgrid-work.mjs";

export function tempEnvironment(directory) {
  return { TEMP: directory, TMP: directory, TMPDIR: directory };
}

// Only reap the empty directory created by this invocation. Failed test data
// and other jobs must survive, even when a test process exits unexpectedly.
export function testEnvironment(cwd) {
  const parent = jobParent("Tests", cwd);
  if (!parent) return {};
  const directory = mkdtempSync(path.join(parent, "vitest-"));
  process.once("exit", () => {
    try {
      rmdirSync(directory);
    } catch (error) {
      if (error.code !== "ENOTEMPTY" && error.code !== "ENOENT") throw error;
      if (error.code === "ENOTEMPTY")
        console.warn("NETGRID_TEST_ARTIFACTS_RETAINED", directory);
    }
  });
  return tempEnvironment(directory);
}

export function playwrightOutput(args, env, cwd) {
  const parent = jobParent("Playwright", cwd);
  if (!parent) return;
  const explicitOutput = args.some(
    (a) => a === "--output" || a.startsWith("--output="),
  );
  const explicitHtml =
    env.PLAYWRIGHT_HTML_OUTPUT_DIR || env.PLAYWRIGHT_HTML_REPORT;
  if (explicitOutput && explicitHtml) return;
  const dir = mkdtempSync(path.join(parent, "e2e-"));
  return {
    dir,
    output: explicitOutput ? [] : ["--output", path.join(dir, "results")],
    html: explicitHtml
      ? {}
      : { PLAYWRIGHT_HTML_OUTPUT_DIR: path.join(dir, "report") },
  };
}

export function isolatedStorage(directory, file) {
  const database = path.join(directory, file);
  return {
    NETGRID_STORAGE_KIND: "sqlite",
    NETGRID_SQLITE_STORAGE_PATH: database,
    NETGRID_ACCOUNT_SQLITE_PATH: database,
    NETGRID_DECK_LIBRARY_PATH: path.join(directory, "decks"),
    NETGRID_STORAGE_BACKUP_DIR: path.join(directory, "backups"),
    NETGRID_CONNECTION_AUDIT_LOG_PATH: path.join(
      directory,
      "connection-audit.ndjson",
    ),
    NETGRID_MAINTENANCE_AUTH_PATH: path.join(
      directory,
      "maintenance-auth.json",
    ),
  };
}

export function configureSelfplay(env, root, port) {
  const host = "127.0.0.1";
  const url = "http://" + host + ":" + port;
  // Only the isolated server process receives these settings.
  for (const key of Object.keys(env)) {
    if (
      /^(?:NEXT_PUBLIC_)?NETGRID_/i.test(key) &&
      !/^NETGRID_(?:AI_|ENABLE_TEST_CARDS$|LAUNCHER_CONTROL$)/i.test(key)
    )
      delete env[key];
  }
  Object.assign(
    env,
    tempEnvironment(root),
    isolatedStorage(root, "matches.sqlite"),
    {
      NETGRID_DATA_ROOT: root,
      NETGRID_DEPLOYMENT_PROFILE: "local",
      NETGRID_RUNTIME_PROFILE: "development",
      NETGRID_PUBLIC_HOST: host,
      NETGRID_SERVER_HOST: host,
      NETGRID_SERVER_PORT: String(port),
      NETGRID_WEB_BASE_URL: url,
      NETGRID_SERVER_BASE_URL: url,
      NEXT_PUBLIC_NETGRID_SERVER_URL: url,
      NETGRID_ALLOWED_ORIGINS: url,
      NETGRID_MAINTENANCE_BASE_URL: url,
      NETGRID_MAINTENANCE_ALLOWED_ORIGINS: url,
    },
  );
}
