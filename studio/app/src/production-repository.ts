import path from "node:path";
import {
  basicDesignControlHash,
  type BasicDesignState,
} from "./basic-design.ts";
import type { Task } from "./contracts.ts";
import { ensure, textValue } from "./validation.ts";

/** Change only the execution target of explicitly bound, paused productions.
 * Drafts, human approvals and previous inputs remain their original evidence. */
export function rebindProductionRepository(
  data: BasicDesignState,
  tasks: Task[],
  configuredRepository: string,
  payload: Record<string, unknown>,
  at: string,
): { orders: string[]; repository: string; reason: string } {
  const repository = textValue(
    payload.repository,
    "Produktionsrepository",
    6000,
  );
  const reason = textValue(payload.reason, "Grund des Zielwechsels", 6000);
  ensure(
    path.resolve(repository) === path.resolve(configuredRepository),
    "PRODUCTION_REPOSITORY_NOT_CONFIGURED",
    "Das Produktionsziel muss dem ausdrücklich gestarteten Quellrepository entsprechen.",
    409,
  );
  ensure(
    Array.isArray(payload.orders) &&
      payload.orders.length > 0 &&
      payload.orders.length <= 80,
    "INVALID_INPUT",
    "Gebundene Produktionsaufträge fehlen.",
    422,
  );
  const seen = new Set<string>();
  const sessions = payload.orders.map((raw: unknown) => {
    ensure(
      raw && typeof raw === "object" && !Array.isArray(raw),
      "INVALID_INPUT",
      "Auftragsbindung fehlt.",
    );
    const binding = raw as Record<string, unknown>;
    const id = textValue(binding.sessionId, "Auftrag", 160);
    ensure(
      !seen.has(id),
      "INVALID_INPUT",
      "Ein Auftrag wurde mehrfach angegeben.",
    );
    seen.add(id);
    const session = data.sessions.find((entry) => entry.id === id);
    ensure(
      session?.production &&
        session.status === "paused" &&
        session.production.results.length === 0,
      "PRODUCTION_REPOSITORY_CHANGE_NOT_READY",
      "Nur pausierte, noch nicht übernommene Kartenproduktionen können das Ziel wechseln.",
      409,
    );
    ensure(
      binding.expectedOrderHash === basicDesignControlHash(session) &&
        typeof binding.expectedRepository === "string" &&
        path.resolve(binding.expectedRepository) ===
          path.resolve(session.production.sourceRepository) &&
        path.resolve(session.production.sourceRepository) !==
          path.resolve(repository),
      "PRODUCTION_REPOSITORY_BINDING_CHANGED",
      "Auftrag oder bisheriges Produktionsziel wurde inzwischen verändert.",
      409,
    );
    ensure(
      session.latestDraft &&
        session.approval?.decisionHash &&
        session.approval.draftHash === session.latestDraft.hash &&
        !tasks.some(
          (task) => task.runId === session.runId && task.status === "running",
        ),
      "PRODUCTION_REPOSITORY_CHANGE_NOT_READY",
      "Freigabe und Entwurf müssen unverändert sein; aktive Arbeit muss vor dem Zielwechsel beendet werden.",
      409,
    );
    return session;
  });
  for (const session of sessions) {
    session.production!.sourceRepository = repository;
    delete session.production!.sourceIntegration;
    session.reason = reason;
    delete session.resumeRequested;
    for (const card of data.cards ?? [])
      if (card.currentOrderId === session.id && card.production)
        card.production = structuredClone(session.production!);
    for (const task of tasks)
      if (
        task.runId === session.runId &&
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
          code: "PRODUCTION_REPOSITORY_REBOUND",
          message: `${reason}${previous}`,
        };
      }
  }
  return { orders: sessions.map((session) => session.id), repository, reason };
}
