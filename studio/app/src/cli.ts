import path from "node:path";
import { networkInterfaces } from "node:os";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import {
  createStudioNetworkAccess,
  type StudioLanAccess,
} from "./network-access.ts";
import { fileURLToPath } from "node:url";
import { importSources, loadRoles } from "./sources.ts";
import type { Snapshot } from "./contracts.ts";
import { CodexAdapter } from "./adapter.ts";
import { StudioController } from "./controller.ts";
import { createStudioServer } from "./server.ts";
import { ensure, StudioError } from "./validation.ts";
import { assertExecutionSupported, discoverModels } from "./execution.ts";
import { loadAuthoringSources } from "./authoring-sources.ts";
import { resolveStudioPaths } from "./paths.ts";
import { openStudioStore } from "./bootstrap.ts";
import { assertSharedProductionRepository } from "./shared-production.ts";

const packageDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const repository = path.resolve(packageDirectory, "../..");
const args = process.argv.slice(2);
const command = args.shift() ?? "serve";
function option(name: string, defaultValue: string): string {
  const at = args.indexOf(`--${name}`);
  if (at === -1) return defaultValue;
  ensure(args[at + 1], "INVALID_OPTION", `--${name} benötigt einen Wert.`);
  return args[at + 1]!;
}
try {
  const sourceRepository = path.resolve(
    option("source-repository", repository),
  );
  const storage = resolveStudioPaths(repository, {
    studioRoot: option("studio-root", path.join(repository, "studio")),
    ...(args.includes("--database")
      ? { database: option("database", "") }
      : {}),
    ...(args.includes("--workspace-root")
      ? { workspaceRoot: option("workspace-root", "") }
      : {}),
  });
  if (command === "inspect-authoring") {
    console.log(
      JSON.stringify(loadAuthoringSources(sourceRepository), null, 2),
    );
  } else if (command === "inspect-sources") {
    const bundle = importSources(sourceRepository);
    console.log(
      JSON.stringify(
        {
          repository: bundle.repository,
          cards: bundle.cards.map((c) => ({
            id: c.id,
            title: c.title,
            hash: c.hash,
          })),
          registryTitles: bundle.titles.length,
          manifestFiles: bundle.manifest.length,
          authoringSources: bundle.authoringSources.map(
            ({ group, sourcePath, hash }) => ({ group, sourcePath, hash }),
          ),
        },
        null,
        2,
      ),
    );
  } else if (command === "models") {
    console.log(JSON.stringify(await discoverModels(), null, 2));
  } else if (command === "inspect-execution") {
    const roles = loadRoles(repository, { sourceRepository });
    console.log(
      JSON.stringify(
        roles.map((role) => ({
          id: role.id,
          name: role.name,
          execution: role.execution,
        })),
        null,
        2,
      ),
    );
  } else if (command === "relocate-storage") {
    const bindingFile = option("bindings", "");
    ensure(
      bindingFile,
      "INVALID_OPTION",
      "Der Speicherumzug benötigt seine geprüften Auftragsbindungen.",
      422,
    );
    const { store } = openStudioStore(repository, sourceRepository, storage);
    try {
      store.command({
        idempotencyKey: randomUUID(),
        expectedRevision: store.executionState().revision,
        command: "relocate_studio_storage",
        payload: JSON.parse(readFileSync(path.resolve(bindingFile), "utf8")),
      });
      console.log(
        JSON.stringify({
          event: "studio.storage_relocated",
          database: storage.database,
          orders: store
            .basicDesignState()
            .sessions.filter((session) => session.production).length,
        }),
      );
    } finally {
      store.close();
    }
  } else if (command === "adopt-production-worktree") {
    const orders = option("orders", "").split(",").filter(Boolean);
    assertSharedProductionRepository(sourceRepository);
    const { store } = openStudioStore(repository, sourceRepository, storage);
    try {
      console.log(
        JSON.stringify(
          {
            repository: sourceRepository,
            orders: store.adoptSharedProductionOrders(orders),
          },
          null,
          2,
        ),
      );
    } finally {
      store.close();
    }
  } else if (command === "serve") {
    assertSharedProductionRepository(sourceRepository);
    const port = Number(option("port", "4891"));
    ensure(
      Number.isInteger(port) &&
        port > 1023 &&
        port < 65536 &&
        ![3100, 8787].includes(port),
      "INVALID_PORT",
      "Freier Studioport zwischen 1024 und 65535 erforderlich; NETGRID-Standardports sind gesperrt.",
    );
    const file = storage.database;
    const lanAddress = option("lan-address", "");
    const lanPrefix = option("lan-prefix-length", "");
    let lan: StudioLanAccess | undefined;
    if (lanAddress || lanPrefix) {
      const prefixLength = Number(lanPrefix);
      ensure(
        lanAddress && lanPrefix && Number.isInteger(prefixLength),
        "INVALID_LAN_CONFIG",
        "LAN-Adresse und tatsächliche Präfixlänge gemeinsam angeben.",
        422,
      );
      ensure(
        Object.values(networkInterfaces())
          .flat()
          .some(
            (item) =>
              item?.family === "IPv4" &&
              !item.internal &&
              item.address === lanAddress &&
              item.cidr?.split("/")[1] === String(prefixLength),
          ),
        "LAN_INTERFACE_MISMATCH",
        "Die gewählte LAN-Adresse und Präfixlänge gehören nicht zu einem aktiven lokalen IPv4-Adapter.",
        422,
      );
      lan = { address: lanAddress, prefixLength };
    }
    const network = createStudioNetworkAccess(port, lan);
    const { store, bundle, roles } = openStudioStore(
      repository,
      sourceRepository,
      storage,
    );
    const models = await discoverModels();
    for (const role of roles)
      assertExecutionSupported(role.execution, models, role.name);
    ensure(
      store
        .basicDesignState()
        .sessions.every(
          (session) =>
            !session.production ||
            (session.production.dataDirectory === storage.dataDirectory &&
              session.production.runtimeRepository === repository &&
              session.production.workspace ===
                (session.production.sharedWorkspace
                  ? sourceRepository
                  : path.join(
                      storage.workspaceRoot,
                      `studio-production-${session.id}`,
                    )) &&
              session.production.jobDirectory ===
                path.join(storage.dataDirectory, "jobs", session.id)),
        ),
      "STUDIO_STORAGE_RELOCATION_REQUIRED",
      "Gespeicherte Produktionspfade müssen vor dem Start ausdrücklich an das Studio-Datenverzeichnis gebunden werden.",
      409,
    );
    const controller = new StudioController(
      store,
      new CodexAdapter(repository, storage.dataDirectory),
      repository,
    );
    const http = createStudioServer(
      controller,
      path.join(packageDirectory, "web"),
      port,
      {
        network,
        ...(args.includes("--art-directory")
          ? { artDirectory: path.resolve(option("art-directory", "")) }
          : {}),
        ...(args.includes("--card-preview-directory")
          ? {
              cardPreviewDirectory: path.resolve(
                option("card-preview-directory", ""),
              ),
            }
          : {}),
      },
    );
    let stopping = false;
    const stop = async () => {
      if (stopping) return;
      stopping = true;
      http.closeClients();
      http.server.close();
      await controller.stop();
      process.exitCode = 0;
    };
    process.on("SIGINT", () => void stop());
    process.on("SIGTERM", () => void stop());
    http.server.on("error", (error) => {
      console.error(
        JSON.stringify({ code: "SERVER_START_FAILED", message: error.message }),
      );
      store.close();
      process.exitCode = 1;
    });
    http.server.listen(port, network.listenHost, () => {
      console.log(
        JSON.stringify({
          event: "studio.ready",
          url: network.lanUrl ?? `http://localhost:${port}`,
          localUrl: `http://localhost:${port}`,
          lanEnabled: network.lanEnabled,
          pid: process.pid,
          database: file,
          sourceRepository,
          cards: bundle.cards.length,
          roles: roles.length,
          configuredModels: [
            ...new Set(roles.map((role) => role.execution!.model)),
          ],
        }),
      );
      controller.start();
    });
  } else if (command === "status") {
    const port = Number(option("port", "4891"));
    const origin = `http://127.0.0.1:${port}`;
    const session = await fetch(`${origin}/api/session`);
    ensure(
      session.ok,
      "STATUS_UNAVAILABLE",
      `Studio antwortet mit HTTP ${session.status}.`,
    );
    const cookie = session.headers.get("set-cookie")?.split(";")[0];
    ensure(cookie, "SESSION_MISSING", "Sitzung fehlt.");
    const response = await fetch(`${origin}/api/state`, {
      headers: { cookie },
    });
    ensure(
      response.ok,
      "STATUS_UNAVAILABLE",
      `Studio antwortet mit HTTP ${response.status}.`,
    );
    const state = (await response.json()) as Snapshot;
    const currentTasks = state.tasks;
    const compact = {
      controller: state.controller,
      run: state.run,
      setProject: state.setProject
        ? {
            projectId: state.setProject.project.id,
            title: state.setProject.project.title,
            status: state.setProject.status,
            action: state.setProject.action,
            reason: state.setProject.reason,
            setRevision: state.setProject.project.setRevision,
            counts: state.setProject.counts,
          }
        : null,
      usageCoverage: state.usageCoverage,
      taskCounts: Object.fromEntries(
        [...new Set(currentTasks.map((task) => task.status))].map((status) => [
          status,
          currentTasks.filter((task) => task.status === status).length,
        ]),
      ),
      active: currentTasks
        .filter((task) => task.status === "running")
        .map((task) => ({
          id: task.id,
          runId: task.runId,
          roleId: task.roleId,
          attempt: task.attempt,
          requested: task.execution?.requested,
          observed: task.execution?.observed,
          lastActivityAt: task.lastActivityAt,
        })),
    };
    console.log(
      JSON.stringify(
        args.includes("--compact")
          ? compact
          : {
              controller: state.controller,
              run: state.run,
              setProject: state.setProject,
              usageCoverage: state.usageCoverage,
              tasks: state.tasks,
            },
        null,
        2,
      ),
    );
  } else
    throw new Error(
      `Unbekanntes Kommando ${command}. Verfügbar: serve, status, inspect-sources, inspect-authoring, models, inspect-execution, relocate-storage, adopt-production-worktree.`,
    );
} catch (error) {
  console.error(
    JSON.stringify({
      code: error instanceof StudioError ? error.code : "STUDIO_CLI_FAILED",
      error: error instanceof Error ? error.message : String(error),
    }),
  );
  process.exitCode = 1;
}
