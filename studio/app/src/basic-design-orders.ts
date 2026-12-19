import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { type ProductionStage } from "./production-contract.ts";
import { designCards, syncDesignCardStatus } from "./basic-design-cards.ts";
import {
  basicDesignRoles,
  basicDraft,
  type BasicDesignSession,
  type BasicDesignState,
  type BasicTarget,
  type BasicTask,
} from "./basic-design.ts";
import type { Run, Task } from "./contracts.ts";
import { hash } from "./sources.ts";
import { ensure } from "./validation.ts";
import type { State, StudioStore } from "./store.ts";
type Context = Pick<
  StudioStore,
  | "workflow"
  | "basicDesignState"
  | "projects"
  | "projectHeads"
  | "bundle"
  | "event"
  | "chargeTime"
  | "executionRuns"
  | "iso"
  | "now"
  | "enqueue"
  | "executionRun"
>;
export function basicTargets(
  store: Context,
  setId?: string,
): {
  set: BasicDesignSession["set"];
  targets: BasicTarget[];
} {
  const workflow = store.workflow();
  const data = store.basicDesignState();
  const known = data.sessions.filter((session) => session.set.id === setId);
  if (setId && known[0]?.set.kind === "new") {
    const targets = new Map<string, BasicTarget>();
    for (const card of designCards(data).filter(
      (card) => card.setId === setId,
    )) {
      targets.set(card.targetId, structuredClone(card.target));
      const sketch = card.current?.sketch;
      if (sketch) {
        const elaboration = card.elaboration;
        const seed = JSON.stringify({
          sketch,
          elaboration: elaboration ?? null,
        });
        targets.set(sketch.targetId, {
          id: sketch.targetId,
          title:
            elaboration?.kind === "card"
              ? elaboration.texts.de.title
              : sketch.workingTitle,
          side: sketch.side,
          cardType: sketch.cardType,
          seed,
          sourceHash: hash(seed),
        });
      }
    }
    return { set: known[0].set, targets: [...targets.values()] };
  }
  ensure(
    workflow && (!setId || workflow.projectId === setId),
    "BASIC_DESIGN_SET_UNKNOWN",
    "Das gewählte Set ist nicht vorhanden.",
    404,
  );
  const project = store.projects.getProject(workflow.projectId);
  const heads = store.projectHeads(workflow);
  const skeleton = heads.find(
    (head) => head.content.kind === "set_skeleton",
  )?.content;
  ensure(
    skeleton?.kind === "set_skeleton",
    "BASIC_DESIGN_EMPTY_SELECTION",
    "Für diesen Setauftrag fehlt ein aktives Kartengerüst.",
    422,
  );
  const targets = skeleton.slots
    .filter((slot) => slot.state === "active")
    .map((slot): BasicTarget => {
      const card = heads.find((head) => head.artifactId === `card:${slot.id}`);
      return {
        id: `card:${slot.id}`,
        title:
          card?.content.kind === "card" ? card.content.texts.de.title : slot.id,
        side: slot.side,
        cardType: slot.cardType,
        seed: JSON.stringify({ slot, card: card?.content ?? null }),
        sourceHash: hash(
          JSON.stringify({ slot, cardHash: card?.hash ?? null }),
        ),
      };
    });
  const canonicalSeeds = new Map(
    targets.map((target) => [target.id, target.seed]),
  );
  for (const record of designCards(data).filter(
    (card) => card.setId === project.id,
  )) {
    if (!targets.some((target) => target.id === record.targetId))
      targets.push(structuredClone(record.target));
    const sketch = record.current?.sketch;
    if (!sketch) continue;
    const target = targets.find((entry) => entry.id === sketch.targetId);
    if (!target) continue;
    const elaboration = record.elaboration;
    const seed = JSON.stringify({
      canonical: canonicalSeeds.get(target.id),
      sketch,
      elaboration: elaboration ?? null,
    });
    Object.assign(target, {
      title:
        elaboration?.kind === "card"
          ? elaboration.texts.de.title
          : sketch.workingTitle,
      seed,
      sourceHash: hash(seed),
      side: sketch.side,
      cardType: sketch.cardType,
    });
  }
  return {
    set: {
      kind: "existing",
      id: project.id,
      title: project.title.de,
      brief: store.bundle.setBrief.body,
    },
    targets,
  };
}
export function invalidateBasicApprovals(
  data: BasicDesignState,
  session: BasicDesignSession,
): void {
  const selected = new Set(session.scope.targetIds);
  for (const prior of data.sessions)
    if (prior.set.id === session.set.id && prior.approval)
      prior.approval.activeTargetIds = prior.approval.activeTargetIds.filter(
        (id) => !selected.has(id),
      );
  for (const card of designCards(data))
    if (card.setId === session.set.id && selected.has(card.targetId))
      card.approval = null;
}
export function reconcileBasicScopes(
  state: State,
  data: BasicDesignState,
): void {
  for (const order of data.sessions) {
    if (order.status === "implemented") continue;
    order.linkedTargetIds ??= [...order.scope.targetIds];
    const remaining = order.scope.targetIds.filter((id) =>
      designCards(data).some(
        (card) =>
          card.setId === order.set.id &&
          card.targetId === id &&
          card.currentOrderId === order.id,
      ),
    );
    if (remaining.length === order.scope.targetIds.length) continue;
    delete order.resumeRequested;
    const oldDraft = order.latestDraft;
    order.scope = {
      selector: { kind: "cards", targetIds: remaining },
      targetIds: remaining,
      targets: order.scope.targets.filter((target) =>
        remaining.includes(target.id),
      ),
    };
    order.latestDraft =
      oldDraft && remaining.length
        ? basicDraft(
            oldDraft.iteration,
            oldDraft.summary,
            oldDraft.cards.filter((card) => remaining.includes(card.targetId)),
          )
        : null;
    if (order.approval) {
      order.approval.activeTargetIds = order.approval.activeTargetIds.filter(
        (id) => remaining.includes(id),
      );
      if (order.latestDraft) {
        order.approval.sourceDraftHash ??= order.approval.draftHash;
        order.approval.draftHash = order.latestDraft.hash;
      }
    }
    for (const entry of order.elaborations.filter(
      (entry) => entry.draftHash === oldDraft?.hash,
    )) {
      entry.sourceDraftHash ??= entry.draftHash;
      entry.draftHash = order.latestDraft?.hash ?? entry.draftHash;
      entry.cards = entry.cards.filter(
        (card) =>
          card.kind === "card" && remaining.includes(`card:${card.slotId}`),
      );
    }
    const unfinished = state.tasks.filter(
      (task) =>
        task.runId === order.runId &&
        !["accepted", "cancelled"].includes(task.status),
    );
    for (const task of unfinished) {
      task.status = "cancelled";
      task.attemptToken = null;
      task.leaseUntil = null;
    }
    if (!remaining.length) {
      order.status = "superseded";
      order.reason =
        "Alle Karten werden inzwischen in neueren Aufträgen bearbeitet. Verknüpfungen und frühere Fassungen bleiben an den Karten erhalten.";
    } else if (unfinished.length) {
      if (
        order.approval &&
        order.latestDraft &&
        remaining.every((id) => order.approval!.activeTargetIds.includes(id))
      ) {
        order.needsElaboration = true;
        order.status = "paused";
        order.reason =
          "Die übrigen Karten bleiben freigegeben. Ihre Ausarbeitung kann mit dem verkleinerten Arbeitsumfang direkt fortgesetzt werden.";
      } else {
        order.needsIteration = true;
        order.status = "attention";
        order.reason =
          "Der Arbeitsumfang wurde geändert. Die verbleibenden Karten benötigen eine neue Designrunde auf ihrem gemeinsamen aktuellen Stand.";
      }
    }
    syncDesignCardStatus(data, order);
  }
}
export function selectBasicOrder(
  state: State,
  data: BasicDesignState,
  order: BasicDesignSession,
  activate = true,
): void {
  ensure(
    order.status !== "superseded",
    "BASIC_DESIGN_ORDER_CLOSED",
    "Dieser Auftrag hat keine aktuell zu bearbeitenden Karten mehr.",
    409,
  );
  if (activate && order.runId && state.run?.id !== order.runId) {
    ensure(
      state.run?.status !== "running",
      "BASIC_DESIGN_BUSY",
      "Laufende Arbeit vor dem Auftragswechsel pausieren.",
      409,
    );
    const selected = state.previousRuns?.find((run) => run.id === order.runId);
    ensure(
      selected,
      "BASIC_DESIGN_RUN_MISSING",
      "Der Arbeitsblock dieses Designauftrags fehlt.",
      409,
    );
    state.previousRuns = (state.previousRuns ?? []).filter(
      (run) => run.id !== order.runId && run.id !== state.run?.id,
    );
    if (state.run) state.previousRuns.push(structuredClone(state.run));
    state.run = structuredClone(selected);
  }
  data.currentId = order.id;
}
export function assertBasicTargetsIdle(
  state: State,
  data: BasicDesignState,
  setId: string,
  targetIds: string[],
): void {
  ensure(
    !state.tasks.some(
      (task) =>
        task.status === "running" &&
        task.basicDesign &&
        data.sessions.some(
          (order) =>
            order.id === task.basicDesign!.sessionId && order.set.id === setId,
        ) &&
        task.basicDesign.targetIds.some((id) => targetIds.includes(id)),
    ),
    "BASIC_DESIGN_CARD_BUSY",
    "Für mindestens eine ausgewählte Karte läuft bereits ein Auftrag. Andere Grunddesignkarten bleiben bearbeitbar; diese Karte erst nach dessen Ergebnis überarbeiten.",
    409,
  );
}
export function requestBasicIteration(
  store: Context,
  state: State,
  session: BasicDesignSession,
  directives: string,
  data: BasicDesignState,
): void {
  delete session.resumeRequested;
  assertBasicTargetsIdle(state, data, session.set.id, session.scope.targetIds);
  const activeWork =
    state.run?.status === "running" ||
    state.tasks.some((task) => task.status === "running");
  if (!activeWork || state.run?.id === session.runId) {
    basicIteration(store, state, session, directives, data);
    return;
  }
  if (session.status !== "design_queued")
    basicRun(store, state, session, "designing", true);
  session.status = "design_queued";
  session.directives = directives;
  session.needsIteration = true;
  session.needsElaboration = false;
  session.approval = null;
  session.returnToBasic = null;
  delete session.production;
  session.reason =
    "Grunddesignrunde eingeplant; die laufende Arbeit an anderen Karten wird fortgesetzt.";
  store.event(
    "basic_design.iteration_queued",
    null,
    `${session.title}: neue Grunddesignrunde mit ihren Direktiven gespeichert und eingereiht.`,
  );
}
export function basicRun(
  store: Context,
  state: State,
  session: BasicDesignSession,
  phase: "designing" | "elaborating",
  queued = false,
): void {
  store.chargeTime(state);
  const replaced = store
    .executionRuns(state)
    .find((run) => run.id === session.runId);
  if (replaced?.status === "running") {
    ensure(
      !state.tasks.some(
        (task) => task.runId === replaced.id && task.status === "running",
      ),
      "BASIC_DESIGN_CARD_BUSY",
      "Die vorherige Kartenrunde besitzt noch einen laufenden Worker.",
      409,
    );
    replaced.status = "cancelled";
    replaced.reason = "Durch eine neue gebundene Kartenrunde ersetzt.";
  }
  const background = !queued && state.run?.status === "running";
  if (state.run && !queued && !background) {
    state.previousRuns ??= [];
    state.previousRuns = state.previousRuns.filter(
      (run) => run.id !== state.run!.id,
    );
    state.previousRuns.push(structuredClone(state.run));
  }
  session.runId = randomUUID();
  session.status = queued ? "queued" : phase;
  if (!queued) session.reason = null;
  const run: Run = {
    id: session.runId,
    name: `${session.set.title} · ${phase === "designing" ? "Basisdesign" : "Ausarbeitung"}`,
    status: queued ? "paused" : "running",
    createdAt: store.iso(),
    startedAt: queued ? null : store.iso(),
    activeMs: 0,
    limits: {
      concurrency: 3,
      maxTasks: 100,
      maxMinutes: null,
      tokenBudget: null,
    },
    usage: { input: 0, cached: 0, output: 0 },
    reason: null,
  };
  if (queued || background) {
    state.previousRuns ??= [];
    state.previousRuns.push(run);
    return;
  }
  state.run = run;
  state.chargedAt = store.now();
}
export function basicTask(
  store: Context,
  state: State,
  session: BasicDesignSession,
  kind: BasicTask["kind"],
  roleId: string,
  targetIds: string[],
  dependsOn: string[] = [],
  productionStage?: ProductionStage,
): Task {
  const binding: BasicTask = {
    sessionId: session.id,
    iteration: session.iteration,
    kind,
    ...(productionStage ? { productionStage } : {}),
    targetIds,
    draftHash: ["elaboration", "specialist", "production"].includes(kind)
      ? session.latestDraft!.hash
      : null,
    ...(session.approval?.decisionHash &&
    ["elaboration", "specialist", "production"].includes(kind)
      ? { approvalHash: session.approval.decisionHash }
      : {}),
  };
  const task = store.enqueue(
    state,
    {
      roleId,
      cardId: null,
      objective: productionStage
        ? {
            implementation: "Regelumsetzung und Tests",
            illustration: "Motiv und Illustration",
            layout: "Kartenlayout und Sichtprüfung",
          }[productionStage]
        : {
            perspective: "Grundentwurf",
            integration: "Entwürfe zusammenführen",
            elaboration: "Freigabe ausarbeiten",
            specialist: "Fachprüfung",
            production: "Umsetzung",
          }[kind] +
          " · " +
          roleId +
          " · " +
          targetIds.length +
          " Karten",
      dependsOn,
    },
    false,
    store.executionRun(state, session.runId),
  );
  task.basicDesign = binding;
  return task;
}
export function basicIteration(
  store: Context,
  state: State,
  session: BasicDesignSession,
  directives: string,
  data: BasicDesignState,
): void {
  const cards = designCards(data);
  const sketches = session.scope.targetIds.map(
    (id) =>
      cards.find(
        (card) => card.setId === session.set.id && card.targetId === id,
      )?.current?.sketch,
  );
  const inputDraft =
    sketches.length && sketches.every(Boolean)
      ? session.latestDraft &&
        isDeepStrictEqual(session.latestDraft.cards, sketches)
        ? structuredClone(session.latestDraft)
        : basicDraft(
            session.iteration,
            "Gemeinsamer aktueller Kartenstand vor dieser Designrunde.",
            sketches as NonNullable<(typeof sketches)[number]>[],
          )
      : null;
  session.iteration++;
  session.directives = directives;
  session.approval = null;
  session.returnToBasic = null;
  session.needsIteration = false;
  session.needsElaboration = false;
  delete session.resumeRequested;
  delete session.production;
  basicRun(store, state, session, "designing");
  const designers = basicDesignRoles.map((role) =>
    basicTask(
      store,
      state,
      session,
      "perspective",
      role,
      session.scope.targetIds,
    ),
  );
  const coordinator = basicTask(
    store,
    state,
    session,
    "integration",
    "coordinator",
    session.scope.targetIds,
    designers.map((task) => task.id),
  );
  session.iterations.push({
    number: session.iteration,
    directives,
    taskIds: [...designers.map((task) => task.id), coordinator.id],
    perspectives: [],
    draft: null,
    decision: null,
    inputDraft,
  });
  store.event(
    "basic_design.iteration_started",
    null,
    `${session.set.title}: Iteration ${session.iteration}, ${session.scope.targetIds.length} fixierte Kartenziele. ${directives}`,
  );
}
export function needsArtBrief(order: BasicDesignSession) {
  if (order.set.originalImport) return false;
  const sketch = order.latestDraft?.cards[0];
  return (
    !sketch?.nameRationale?.trim() ||
    !sketch.workingTitleEn?.trim() ||
    order.latestDraft?.cards.length !== 1 ||
    !!order.approval?.note
  );
}
export function enqueueBasicElaboration(
  store: Context,
  state: State,
  order: BasicDesignSession,
): void {
  for (let offset = 0; offset < order.scope.targetIds.length; offset += 3) {
    const targets = order.scope.targetIds.slice(offset, offset + 3);
    const author = basicTask(
      store,
      state,
      order,
      "elaboration",
      "coordinator",
      targets,
    );
    for (const role of [
      "rules-editor",
      "naming-editor",
      ...(order.purpose === "card_elaboration"
        ? needsArtBrief(order)
          ? ["art-director", "implementation"]
          : ["implementation"]
        : []),
    ])
      basicTask(store, state, order, "specialist", role, targets, [author.id]);
  }
}
