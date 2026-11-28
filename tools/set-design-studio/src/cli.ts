import path from "node:path";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { networkInterfaces } from "node:os";
import {
  createStudioNetworkAccess,
  type StudioLanAccess,
} from "./network-access.ts";
import { fileURLToPath } from "node:url";
import { hash, importSources, loadRoles, runtimeRevision } from "./sources.ts";
import type { Snapshot } from "./contracts.ts";
import { projectTargetFromBrief } from "./assignment.ts";
import { StudioStore } from "./store.ts";
import { CodexAdapter } from "./adapter.ts";
import { StudioController } from "./controller.ts";
import { createStudioServer } from "./server.ts";
import { ensure, StudioError } from "./validation.ts";
import { assertExecutionSupported, discoverModels } from "./execution.ts";
import { loadCardReferences } from "./reference-cards.ts";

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
  if (command === "inspect-sources") {
    const bundle = importSources(sourceRepository, repository);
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
        },
        null,
        2,
      ),
    );
  } else if (command === "models") {
    console.log(JSON.stringify(await discoverModels(), null, 2));
  } else if (command === "inspect-execution") {
    const roles = loadRoles(repository);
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
  } else if (command === "serve") {
    const port = Number(option("port", "4891"));
    ensure(
      Number.isInteger(port) &&
        port > 1023 &&
        port < 65536 &&
        ![3100, 8787].includes(port),
      "INVALID_PORT",
      "Freier Studioport zwischen 1024 und 65535 erforderlich; NETGRID-Standardports sind gesperrt.",
    );
    const file = path.resolve(
      option(
        "database",
        path.join(repository, "data/local/set-design-studio.sqlite"),
      ),
    );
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
      const keyFile = path.join(path.dirname(file), "lan-access.key");
      if (!existsSync(keyFile)) {
        mkdirSync(path.dirname(keyFile), { recursive: true });
        writeFileSync(keyFile, randomBytes(32).toString("hex") + "\n", {
          flag: "wx",
          mode: 0o600,
        });
      }
      const accessKey = readFileSync(keyFile, "utf8").trim();
      lan = { address: lanAddress, prefixLength, accessKey };
    }
    const network = createStudioNetworkAccess(port, lan);
    const bundle = importSources(sourceRepository, repository);
    const cardReferences = loadCardReferences(bundle);
    const roles = loadRoles(repository);
    const models = await discoverModels();
    for (const role of roles)
      assertExecutionSupported(role.execution, models, role.name);
    const store = new StudioStore(file, bundle, roles, {
      runtimeRevision: runtimeRevision(repository),
      cardReferences,
      projectTarget: projectTargetFromBrief(bundle.setBrief),
      designDefaults: (() => {
        const sourcePath = "docs/set-design/knowledge/set-design-defaults.md";
        const body = readFileSync(path.join(repository, sourcePath), "utf8");
        return { sourcePath, body, hash: hash(body) };
      })(),
    });
    const controller = new StudioController(
      store,
      new CodexAdapter(repository),
      repository,
    );
    const http = createStudioServer(
      controller,
      path.join(packageDirectory, "web"),
      port,
      { network },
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
    const currentTasks = state.tasks.filter(
      (task) => task.runId === state.run?.id,
    );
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
      `Unbekanntes Kommando ${command}. Verfügbar: serve, status, inspect-sources, models, inspect-execution.`,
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
