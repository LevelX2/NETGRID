import path from "node:path";
import {
  basicDesignControlHash,
  type BasicDesignState,
} from "./basic-design.ts";
import type { Task } from "./contracts.ts";
import { ensure, textValue } from "./validation.ts";

export function relocateStudioStorage(
  data: BasicDesignState,
  tasks: Task[],
  configured: {
    runtimeRepository: string;
    dataDirectory: string;
    workspaceRoot: string;
    sharedRepository?: string;
  },
  payload: Record<string, unknown>,
  at: string,
) {
  const reason = textValue(payload.reason, "Grund des Speicherumzugs", 6000);
  ensure(
    !tasks.some((task) => task.status === "running"),
    "STUDIO_STORAGE_BUSY",
    "Laufende Arbeit muss vor dem Speicherumzug beendet sein.",
    409,
  );
  const sessions = data.sessions.filter((session) => session.production);
  ensure(
    Array.isArray(payload.orders) && payload.orders.length === sessions.length,
    "STUDIO_STORAGE_BINDING",
    "Der Umzug benötigt die vollständige aktuelle Produktionsbindung.",
    409,
  );
  const seen = new Set<string>();
  const bindings = payload.orders.map((raw: unknown) => {
    ensure(
      raw && typeof raw === "object" && !Array.isArray(raw),
      "INVALID_INPUT",
      "Auftragsbindung fehlt.",
    );
    const binding = raw as Record<string, unknown>;
    const id = textValue(binding.sessionId, "Auftrag", 160);
    ensure(
      !seen.has(id),
      "STUDIO_STORAGE_BINDING",
      "Auftrag ist doppelt gebunden.",
      409,
    );
    seen.add(id);
    const session = sessions.find((entry) => entry.id === id);
    ensure(
      session?.production &&
        [
          "paused",
          "attention",
          "implemented",
          "cancelled",
          "superseded",
        ].includes(session.status),
      "STUDIO_STORAGE_BUSY",
      `Produktionsauftrag ${id} muss ruhen oder abgeschlossen sein; aktueller Status: ${session?.status ?? "fehlt"}.`,
      409,
    );
    ensure(
      binding.expectedOrderHash === basicDesignControlHash(session) &&
        binding.expectedWorkspace === session.production.workspace &&
        binding.expectedRuntimeRepository ===
          session.production.runtimeRepository &&
        binding.expectedArtifactHash === session.production.artifact.hash,
      "STUDIO_STORAGE_BINDING",
      "Der zu verschiebende Auftragsstand wurde verändert.",
      409,
    );
    ensure(
      !session.production.sharedWorkspace ||
        (configured.sharedRepository &&
          path.isAbsolute(configured.sharedRepository)),
      "STUDIO_STORAGE_BINDING",
      "Gemeinsamer Produktionsworktree fehlt.",
      409,
    );
    const workspace = session.production.sharedWorkspace
      ? path.resolve(configured.sharedRepository!)
      : path.join(
          path.resolve(configured.workspaceRoot),
          `studio-production-${id}`,
        );
    const jobDirectory = path.join(
      path.resolve(configured.dataDirectory),
      "jobs",
      id,
    );
    ensure(
      binding.workspace === workspace && binding.jobDirectory === jobDirectory,
      "STUDIO_STORAGE_BINDING",
      "Zielpfade entsprechen nicht dem ausdrücklich gestarteten Studiostand.",
      409,
    );
    return {
      session,
      workspace,
      jobDirectory,
      previousWorkspace: session.production.workspace,
      artifactHash: session.production.artifact.hash,
    };
  });
  const cardBindings = (data.cards ?? [])
    .filter((card) => card.production)
    .map((card) => {
      const binding = bindings.find(
        (entry) =>
          entry.previousWorkspace === card.production!.workspace &&
          entry.artifactHash === card.production!.artifact.hash,
      );
      ensure(
        binding,
        "STUDIO_STORAGE_BINDING",
        "Eine aktuelle Kartenproduktion ist nicht im Umzug enthalten.",
        409,
      );
      return { card, binding };
    });
  const update = (
    production: NonNullable<BasicDesignState["sessions"][number]["production"]>,
    binding: (typeof bindings)[number],
  ) => {
    production.workspace = binding.workspace;
    production.jobDirectory = binding.jobDirectory;
    production.dataDirectory = path.resolve(configured.dataDirectory);
    production.runtimeRepository = path.resolve(configured.runtimeRepository);
  };
  for (const binding of bindings) update(binding.session.production!, binding);
  for (const { card, binding } of cardBindings)
    update(card.production!, binding);
  const runIds = new Set(sessions.map((session) => session.runId));
  for (const task of tasks)
    if (
      runIds.has(task.runId) &&
      task.basicDesign?.kind === "production" &&
      ["queued", "failed", "stale"].includes(task.status)
    ) {
      const previous = task.error
        ? ` Vorherige Diagnose: ${task.error.code}: ${task.error.message}`
        : "";
      task.status = "stale";
      task.attemptToken = null;
      task.leaseUntil = null;
      task.updatedAt = at;
      task.error = {
        code: "STUDIO_STORAGE_RELOCATED",
        message: reason + previous,
      };
    }
  return { orders: sessions.length, reason };
}
