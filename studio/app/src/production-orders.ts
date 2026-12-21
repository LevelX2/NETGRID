import { resetProductionObservation } from "./production-queue.ts";
import { readFileSync } from "node:fs";
import {
  assertSharedProductionRepository,
  type SavedProductionWork,
} from "./shared-production.ts";
import { stagesForProduction } from "./production-contract.ts";
import {
  normalCardImplementations,
  registeredCardDefinitionIds,
  registeredSetPrintings,
} from "./normal-card-implementations.ts";
import { designCards, syncDesignCardStatus } from "./basic-design-cards.ts";
import {
  basicDesignControlHash,
  isProductionOrder,
  assertBasicApproval,
  type BasicDesignSession,
  type BasicDesignState,
} from "./basic-design.ts";
import path from "node:path";
import { hash } from "./sources.ts";
import { ensure } from "./validation.ts";
import type { State, StudioStore } from "./store.ts";
type Context = Pick<
  StudioStore,
  | "readMeta"
  | "basicDesignState"
  | "projects"
  | "writeMeta"
  | "transaction"
  | "event"
  | "executionRun"
  | "basicTask"
  | "now"
  | "bundle"
  | "production"
  | "taskCard"
  | "iso"
  | "executionRuns"
  | "chargeTime"
  | "selectBasicOrder"
  | "validSubmissionCount"
>;
export function assertProductionCurrent(
  store: Context,
  taskId: string,
  token: string,
): void {
  const state = store.readMeta<State>("state")!;
  const task = state.tasks.find((task) => task.id === taskId);
  const data = store.basicDesignState();
  const session = data.sessions.find(
    (order) => order.id === task?.basicDesign?.sessionId,
  );
  ensure(
    task?.status === "running" &&
      task.attemptToken === token &&
      session &&
      session.runId === task.runId &&
      session.production &&
      designCards(data).some(
        (card) =>
          card.currentOrderId === session.id &&
          card.approval?.decisionHash === task.basicDesign?.approvalHash,
      ),
    "PRODUCTION_TASK_STALE",
    "Die Produktionsfreigabe wurde inzwischen ersetzt oder der Auftrag angehalten.",
    409,
  );
  assertBasicApproval(
    session,
    task.basicDesign!.draftHash,
    task.basicDesign!.approvalHash,
  );
}
export function bindProductionDefinition(
  store: Context,
  session: BasicDesignSession,
): void {
  const production = session.production!;
  const data = store.basicDesignState();
  const sourceCard = session.set.production?.cards.find(
    (card) => card.targetId === production.artifact.artifactId,
  );
  if (!production.setId) {
    const sets = new Set(
      normalCardImplementations(
        production.sourceRepository,
        store.projects
          .catalog()
          .find((entry) => entry.project.id === session.set.id)?.artifacts ??
          [],
        { kind: "all_studio_sets" },
      ).records.map((card) => card.setId),
    );
    ensure(
      session.set.production || sets.size === 1,
      "PRODUCTION_SET_UNBOUND",
      "Produktion benötigt eine eindeutige registrierte Setbindung.",
      409,
    );
    production.setId = session.set.production?.setId ?? [...sets][0]!;
  }
  ensure(
    !session.set.production ||
      (sourceCard && production.setId === session.set.production.setId),
    "PRODUCTION_SET_UNBOUND",
    "Originalkarte gehört nicht zur gebundenen Setdruckfassung.",
    409,
  );
  const definition = session.scope.targets.find(
    (t) => t.id === production.artifact.artifactId,
  )?.definitionId;
  const existingStudio = normalCardImplementations(
    production.sourceRepository,
    [production.artifact],
    { kind: "set", setId: production.setId },
  ).records[0];
  const printings = registeredSetPrintings(
    production.sourceRepository,
    production.setId,
  );
  const external =
    definition &&
    printings.some(
      (p) =>
        p.definitionId === definition &&
        (production.artifact.artifactId === "card:definition-" + definition ||
          production.artifact.artifactId ===
            "card:" + p.collectorNumber.toLowerCase()),
    );
  const existing =
    existingStudio ?? (external ? { cardDefinitionId: definition } : undefined);
  ensure(
    !definition || existing?.cardDefinitionId === definition,
    "PRODUCTION_DEFINITION_CONFLICT",
    "Die aktuelle Karte ist in der Produktionsquelle nicht eindeutig gebunden. Vor der Umsetzung mit main abgleichen.",
    409,
  );
  const originalReservations = data.sessions
    .filter(
      (order) =>
        !order.sourceOrderId &&
        order.set.originalImport?.repository === production.sourceRepository,
    )
    .flatMap((order) => {
      const scope = order.set.production!;
      return scope.cards
        .filter(
          (card) =>
            order.set.id !== session.set.id ||
            card.targetId !== production.artifact.artifactId,
        )
        .map((card) => ({ setId: scope.setId, card }));
    });
  const reserved = [
    ...data.sessions.flatMap((other) =>
      other.id !== session.id &&
      other.production?.sourceRepository === production.sourceRepository &&
      (other.set.id !== session.set.id ||
        other.production.artifact.artifactId !==
          production.artifact.artifactId) &&
      other.production.definitionId !== undefined
        ? [other.production.definitionId]
        : [],
    ),
    ...originalReservations.map(({ card }) => card.definitionId),
  ];
  if (production.definitionId === undefined)
    production.definitionId =
      existing?.cardDefinitionId ??
      sourceCard?.definitionId ??
      Math.max(
        ...registeredCardDefinitionIds(production.sourceRepository),
        ...reserved,
      ) + 1;
  ensure(
    Number.isSafeInteger(production.definitionId) &&
      production.definitionId > 0 &&
      !reserved.includes(production.definitionId) &&
      (!sourceCard || sourceCard.definitionId === production.definitionId) &&
      (existing ||
        !registeredCardDefinitionIds(production.sourceRepository).includes(
          production.definitionId,
        )) &&
      (!existing || existing.cardDefinitionId === production.definitionId),
    "PRODUCTION_DEFINITION_CONFLICT",
    `Definition-ID ${production.definitionId} ist nicht eindeutig an diese Karte gebunden.`,
    409,
  );
  const registeredPrinting = printings.find(
    (printing) => printing.definitionId === existing?.cardDefinitionId,
  );
  const otherPrintings = data.sessions
    .filter(
      (other) =>
        other.id !== session.id &&
        other.production?.sourceRepository === production.sourceRepository &&
        other.production.artifact.artifactId !== production.artifact.artifactId,
    )
    .flatMap((other) =>
      other.production!.printing ? [other.production!.printing!] : [],
    );
  if (!production.printing) {
    if (registeredPrinting)
      production.printing = {
        printingId: registeredPrinting.printingId,
        collectorNumber: registeredPrinting.collectorNumber,
      };
    else if (sourceCard)
      production.printing = structuredClone(sourceCard.printing);
    else {
      ensure(
        production.setId === "maintenance-window",
        "PRODUCTION_PRINTING_UNBOUND",
        "Neue Karten anderer Sets benötigen eine ausdrücklich gebundene Druckfassung.",
        409,
      );
      ensure(
        production.artifact.content.kind === "card",
        "PRODUCTION_BINDING_MISSING",
        "Druckfassung benötigt eine gebundene Karte.",
        409,
      );
      const prefix =
        production.artifact.content.side === "corp" ? "MW-C" : "MW-R";
      const numbers = [...printings, ...otherPrintings].flatMap((printing) => {
        const number = new RegExp(`^${prefix}(\\d+)$`).exec(
          printing.collectorNumber,
        );
        return number ? [Number(number[1])] : [];
      });
      const collectorNumber =
        prefix + String(Math.max(0, ...numbers) + 1).padStart(2, "0");
      production.printing = {
        collectorNumber,
        printingId: "maintenance_window_" + collectorNumber.toLowerCase(),
      };
    }
  }
  ensure(
    ![
      ...printings.filter(
        (printing) => printing.definitionId !== production.definitionId,
      ),
      ...otherPrintings,
      ...originalReservations
        .filter(({ setId }) => setId === production.setId)
        .map(({ card }) => card.printing),
    ].some(
      (printing) =>
        printing.printingId === production.printing!.printingId ||
        printing.collectorNumber === production.printing!.collectorNumber,
    ),
    "PRODUCTION_PRINTING_CONFLICT",
    "Printing-ID oder Sammlernummer ist bereits an eine andere Karte gebunden.",
    409,
  );
  const storedProduction = data.sessions.find(
    (other) => other.id === session.id,
  )!.production!;
  storedProduction.definitionId = production.definitionId;
  storedProduction.printing = production.printing;
  storedProduction.setId = production.setId;
  store.writeMeta("basic-design", data);
}
export function productionCleanupProblem(
  store: Context,
  sessionId: string,
  message: string,
): void {
  store.transaction(() => {
    const data = store.basicDesignState(),
      session = data.sessions.find((order) => order.id === sessionId)!;
    ensure(
      session?.production,
      "PRODUCTION_BINDING_MISSING",
      "Produktionsauftrag für die Bereinigung fehlt.",
      409,
    );
    session.production.cleanupProblem = message;
    syncDesignCardStatus(data, session);
    store.writeMeta("basic-design", data);
    store.event(
      "basic_design.cleanup_failed",
      null,
      `Produktionsdateien sind übernommen; Arbeitskopie bleibt wegen eines konkreten Bereinigungsfehlers erhalten: ${message}`,
    );
  });
}
/** A preparation report can identify shared owners well before a checkout exists. */
export function productionPaths(order: BasicDesignSession): Set<string> {
  const paths = new Set<string>();
  const include = (file: string) => {
    const normalized = file.replaceAll("\\", "/");
    if (
      !normalized.includes("/generated/") &&
      !normalized.includes("/specs/") &&
      !normalized.includes("/assets/")
    )
      paths.add(normalized);
  };
  for (const report of order.specialistReports.filter(
    (r) => r.roleId === "implementation",
  )) {
    const text = JSON.stringify(report.result);
    for (const file of text.match(
      /(?:packages|apps|docs|scripts)\/[a-zA-Z0-9_./-]+\.(?:tsx?|mjs|js|md|json|css)\b/g,
    ) ?? [])
      include(file);
  }
  for (const file of order.production?.conflictFiles ?? []) include(file);
  for (const step of order.production?.results ?? [])
    if (step.stage === "implementation")
      for (const file of step.files) include(file);
  return paths;
}
export function beginBasicProduction(
  store: Context,
  state: State,
  session: BasicDesignSession,
): void {
  const run = store.executionRun(state, session.runId);
  const production = session.production!;
  const reviewer = state.tasks.find(
    (task) =>
      task.runId === session.runId &&
      task.roleId === "rules-editor" &&
      task.status === "accepted",
  )!;
  const project = store.projects.getProject(session.set.id);
  store.projects.applyDesignDecisions(
    project.id,
    project.setRevision,
    [
      ...(production.skeletonRevision ? [production.skeletonRevision] : []),
      production.artifact,
    ].map((revision) => ({
      kind: "design_revision_commit",
      revisionId: revision.id,
      revisionHash: revision.hash,
      authorInputHash: revision.author.inputHash,
      reviewer: {
        taskId: reviewer.id,
        inputHash: reviewer.inputHash,
        roleId: reviewer.roleId,
        sessionId: reviewer.sessionId,
      },
      decision: "commit",
      reason:
        "Menschlich freigegebene Karte samt Hinweis nach konkreter Regelprüfung zur automatischen Umsetzung übernommen.",
    })),
  );
  let dependencies = state.tasks
    .filter((task) => task.runId === session.runId)
    .map((task) => task.id);
  for (const stage of stagesForProduction(production)) {
    const task = store.basicTask(
      state,
      session,
      "production",
      stage === "implementation" ? "implementation" : "art-director",
      session.scope.targetIds,
      dependencies,
      stage,
    );
    dependencies = [task.id];
  }
  session.status = "producing";
  session.reason = production.personalImage
    ? "Regelumsetzung einschließlich KI und persönlichem Originalbild läuft automatisch weiter."
    : "Regelumsetzung, Illustration und Kartenlayout laufen automatisch weiter.";
  run.status = "running";
  run.name = `${session.set.title} · Umsetzung`;
  state.chargedAt = store.now();
  store.event(
    "basic_design.production_started",
    null,
    `${session.title}: automatische Produktion der gebundenen Kartenrevision ${production.artifact.hash} gestartet.`,
  );
}
export function adoptSharedProductionOrders(
  store: Context,
  orderIds: string[],
): string[] {
  assertSharedProductionRepository(store.bundle.repository);
  ensure(
    store.production?.sharedWorkspace,
    "PRODUCTION_NOT_CONFIGURED",
    "Gemeinsame Produktion fehlt.",
    409,
  );
  const runtimeRepository = store.production.runtimeRepository;
  return store.transaction((state) => {
    ensure(
      orderIds.length &&
        new Set(orderIds).size === orderIds.length &&
        !state.tasks.some((task) => task.status === "running"),
      "PRODUCTION_ADOPTION_BUSY",
      "Eindeutige Aufträge und ein untätiger Controller sind für den Wechsel erforderlich.",
      409,
    );
    const data = store.basicDesignState();
    const titles: string[] = [];
    for (const id of orderIds) {
      const session = data.sessions.find((order) => order.id === id);
      const production = session?.production;
      ensure(
        session &&
          production &&
          !production.sharedWorkspace &&
          ["paused", "attention"].includes(session.status) &&
          !production.results.length,
        "PRODUCTION_ADOPTION_INVALID",
        `Auftrag ${id} besitzt keinen offenen Produktionsstand für die Übernahme.`,
        409,
      );
      assertBasicApproval(
        session,
        session.latestDraft?.hash,
        session.approval?.decisionHash,
      );
      const pending = state.tasks.filter(
        (task) =>
          task.runId === session.runId &&
          task.basicDesign?.kind === "production" &&
          task.status !== "accepted",
      );
      ensure(
        pending.length,
        "PRODUCTION_ADOPTION_INVALID",
        `Auftrag ${id} besitzt keine offenen Produktionsstufen.`,
        409,
      );
      const oldRecord = JSON.parse(
        readFileSync(path.join(production.jobDirectory, "job.json"), "utf8"),
      ) as {
        artifactHash: string;
        approvalHash: string;
        workspace: string;
        headMergeConflict?: { from: string; originalTree: string };
      };
      const conflict = oldRecord.headMergeConflict;
      ensure(
        conflict &&
          oldRecord.artifactHash === production.artifact.hash &&
          oldRecord.approvalHash === session.approval?.decisionHash &&
          path.resolve(oldRecord.workspace) ===
            path.resolve(production.workspace),
        "PRODUCTION_ADOPTION_EVIDENCE",
        `Auftrag ${id} benötigt seinen unveränderten gesicherten Autorenbaum.`,
        409,
      );
      const savedWork: SavedProductionWork = {
        base: conflict.from,
        tree: conflict.originalTree,
      };
      production.savedWork = savedWork;
      production.workspace = store.bundle.repository;
      production.sourceRepository = store.bundle.repository;
      production.runtimeRepository = runtimeRepository;
      production.sharedWorkspace = true;
      delete production.sourceIntegration;
      for (const task of pending) {
        task.status = "queued";
        task.sourceRevision = state.sourceRevision;
        task.roleRevision = state.roles.find(
          (role) => role.id === task.roleId,
        )!.revision;
        task.inputCardHash = store.taskCard(state, task)?.hash ?? null;
        task.sessionId = null;
        task.attemptToken = null;
        task.leaseUntil = null;
        task.error = null;
        task.updatedAt = store.iso();
        delete task.leadRetry;
        delete task.submissionBlock;
        if (task.execution) task.execution.observed = null;
      }
      const run = store.executionRun(state, session.runId);
      session.status = "producing";
      run.status = "running";
      const reason =
        "Gesicherte Vorarbeit für die gemeinsame Produktion eingereiht.";
      run.reason = session.reason = reason;
      syncDesignCardStatus(data, session);
      store.event(
        "production.saved_work_queued",
        null,
        `${session.title}: ${reason}`,
      );
      titles.push(session.title ?? id);
    }
    store.writeMeta("basic-design", data);
    return titles;
  });
}
export function productionControlHash(data: BasicDesignState) {
  return hash(
    JSON.stringify([
      !!data.productionPaused,
      data.sessions
        .filter(isProductionOrder)
        .map((o) => [basicDesignControlHash(o), o.status, !!o.resumeRequested]),
    ]),
  );
}
export function controlProduction(
  store: Context,
  state: State,
  data: BasicDesignState,
  pause: boolean,
) {
  const orders = data.sessions.filter(isProductionOrder);
  const runs = new Map(store.executionRuns(state).map((r) => [r.id, r]));
  const work = (order: BasicDesignSession) =>
    state.tasks.filter((t) => t.runId === order.runId);
  if (pause) {
    store.chargeTime(state);
    data.productionPaused = true;
    for (const order of orders) {
      const run = runs.get(order.runId);
      delete order.resumeRequested;
      if (
        !run ||
        run.status !== "running" ||
        !["producing", "elaborating"].includes(order.status)
      )
        continue;
      order.status = run.status = "paused";
      run.reason = order.reason =
        "Produktion pausiert. Laufende Schritte dürfen ihre Ergebnisse speichern.";
      syncDesignCardStatus(data, order);
    }
    resetProductionObservation(store);
  } else {
    ensure(
      !orders.some((o) => work(o).some((t) => t.status === "running")),
      "PRODUCTION_DRAINING",
      "Die laufenden Produktionsschritte zuerst abschließen lassen.",
      409,
    );
    delete data.productionPaused;
    for (const order of orders) {
      const run = runs.get(order.runId);
      const tasks = work(order);
      if (
        order.status !== "paused" ||
        run?.status !== "paused" ||
        order.needsIteration ||
        order.needsElaboration ||
        order.returnToBasic ||
        !tasks.length ||
        tasks.some((t) => !["queued", "accepted"].includes(t.status))
      )
        continue;
      resumeBasicOrder(store, state, data, order);
      syncDesignCardStatus(data, order);
    }
  }
  store.writeMeta("basic-design", data);
  store.event(
    pause ? "production.paused" : "production.resumed",
    null,
    pause
      ? "Neue Produktionsschritte gesperrt."
      : "Produktion freigegeben. Fehler bleiben zur Einzelprüfung gesperrt.",
  );
}
export function assertBasicResumable(
  state: State,
  session: BasicDesignSession,
): void {
  const tasks = state.tasks.filter((task) => task.runId === session.runId);
  ensure(
    !session.needsIteration &&
      !session.needsElaboration &&
      ["paused", "attention"].includes(session.status) &&
      tasks.length > 0 &&
      tasks.every(
        (task) =>
          ["queued", "accepted"].includes(task.status) ||
          ((session.production?.workerSlot || session.production?.parallel) &&
            task.status === "running" &&
            task.basicDesign?.kind === "production" &&
            task.basicDesign.productionStage !== "layout"),
      ),
    "BASIC_DESIGN_BUSY",
    "Offene Fehler zuerst ausdrücklich wiederholen; nur pausierte Arbeit fortsetzen.",
    409,
  );
}
export function resumeBasicOrder(
  store: Context,
  state: State,
  data: BasicDesignState,
  session: BasicDesignSession,
): void {
  assertBasicResumable(state, session);
  store.selectBasicOrder(state, data, session, state.run?.status !== "running");
  const run = store.executionRun(state, session.runId);
  const tasks = state.tasks.filter((task) => task.runId === session.runId);
  session.status = tasks.some((task) => task.basicDesign?.kind === "production")
    ? "producing"
    : tasks.some((task) =>
          ["elaboration", "specialist"].includes(task.basicDesign?.kind ?? ""),
        )
      ? "elaborating"
      : "designing";
  for (const task of tasks.filter((task) => task.status === "queued")) {
    const role = state.roles.find((role) => role.id === task.roleId)!;
    const lead = task.leadRetry;
    if (lead)
      ensure(
        lead.taskId === task.id &&
          lead.from?.attempt === task.attempt &&
          lead.from.inputHash === task.inputHash &&
          lead.from.validSubmissions === store.validSubmissionCount(task.id) &&
          lead.to?.attempt === task.attempt + 1 &&
          lead.to.sourceRevision === task.sourceRevision &&
          lead.to.roleRevision === task.roleRevision &&
          lead.to.inputCardHash === task.inputCardHash,
        "LEAD_RETRY_BINDING_CHANGED",
        "Die noch nicht ausgeführte Leitungsentscheidung besitzt widersprüchliche Ursprungs- oder Zielbindungen.",
        409,
      );
    task.sourceRevision = state.sourceRevision;
    task.roleRevision = role.revision;
    // Bind the new attempt only. Completed attempts retain their execution evidence.
    if (
      task.execution?.requested.model !== role.execution?.model ||
      task.execution?.requested.reasoningEffort !==
        role.execution?.reasoningEffort
    )
      task.sessionId = null;
    if (role.execution)
      task.execution = {
        requested: structuredClone(role.execution),
        observed: null,
      };
    else delete task.execution;
    // Explicit resumption adopts current inputs for the still unclaimed
    // next attempt. Keep the original decision and prior attempt intact.
    if (lead)
      task.leadRetry = {
        ...lead,
        to: {
          ...lead.to,
          sourceRevision: task.sourceRevision,
          roleRevision: task.roleRevision,
        },
      };
  }
  run.status = "running";
  state.chargedAt = store.now();
  session.reason = null;
  run.reason = null;
  delete session.resumeRequested;
  store.event(
    "basic_design.resumed",
    null,
    `${session.title}: Arbeit fortgesetzt.`,
  );
}
