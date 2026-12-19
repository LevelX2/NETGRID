import { randomUUID } from "node:crypto";
import {
  basicDesignRoles,
  basicDesignControlHash,
  type BasicDesignState,
  type BasicDesignSession,
} from "./basic-design.ts";
import { basicTargets } from "./basic-design-orders.ts";
import { projectSets } from "./card-editions.ts";
import { ensure, textValue } from "./validation.ts";
import type { State, StudioStore } from "./store.ts";

type ReviewContext = Pick<
  StudioStore,
  | "catalog"
  | "bindReview"
  | "saveEdition"
  | "workflow"
  | "basicDesignState"
  | "event"
  | "iso"
  | "now"
  | "enqueue"
>;
type WorkspaceContext = ReviewContext &
  Pick<StudioStore, "snapshot" | "editions" | "reviewEdits"> &
  Parameters<typeof basicTargets>[0];

export function canReview(
  store: ReviewContext,
  state: Pick<State, "run" | "previousRuns" | "tasks">,
  sessions: BasicDesignSession[],
) {
  return (
    ![state.run, ...(state.previousRuns ?? [])].some(
      (r) => r?.status === "running",
    ) &&
    !state.tasks.some((t) => t.status === "running") &&
    store.workflow()?.status !== "active" &&
    !sessions.some(
      (s) =>
        [
          "designing",
          "elaborating",
          "producing",
          "queued",
          "design_queued",
        ].includes(s.status) || s.resumeRequested,
    )
  );
}
export function startSetReview(
  store: ReviewContext,
  state: State,
  p: Record<string, unknown>,
) {
  ensure(
    canReview(store, state, store.basicDesignState().sessions),
    "SET_REVIEW_BUSY",
    "Laufende Arbeiten zuerst abschließen oder pausieren.",
    409,
  );
  const edition = store.catalog(p.mode ?? "main");
  ensure(
    p.edition === undefined || edition.digest === p.edition,
    "CARD_EDITION_CHANGED",
    "Der Kartenstand hat sich geändert. Auswahl aktualisieren.",
    409,
  );
  const set = edition.sets.find((s) => s.id === p.setId),
    count = edition.cards.filter((c) => c.setId === p.setId).length;
  ensure(
    set && count,
    "SET_REVIEW_EMPTY",
    "Kein prüfbares Set ausgewählt.",
    422,
  );
  const objective = p.objective
    ? textValue(p.objective, "Prüffrage", 3000)
    : "Prüft Balance, überstarke Karten, funktionale Duplikate, Gegenspiel und Zusammenhalt des Sets.";
  store.saveEdition(edition);
  store.bindReview(edition, set.id);
  if (state.run) (state.previousRuns ??= []).push(state.run);
  state.run = {
    id: randomUUID(),
    name: set.title + " · Setprüfung",
    status: "running",
    createdAt: store.iso(),
    startedAt: store.iso(),
    activeMs: 0,
    limits: {
      concurrency: 3,
      maxTasks: 4,
      maxMinutes: null,
      tokenBudget: null,
    },
    usage: { input: 0, cached: 0, output: 0 },
    reason: null,
    assessment: {
      edition: edition.digest,
      main: edition.main,
      mode: edition.mode,
      setId: set.id,
      title: set.title,
      count,
      objective,
    },
  };
  state.chargedAt = store.now();
  const perspectives = [
    "Kosten, Stärke, Kombinationen, funktionale Duplikate und Antworten",
    "Entscheidungen, Lesbarkeit, Spielrhythmus und frustrierende Sperren",
    "Identität, Motivüberschneidungen und Zusammenhalt",
  ];
  const tasks = basicDesignRoles.map((roleId, i) =>
    store.enqueue(state, {
      roleId,
      cardId: null,
      objective: perspectives[i] + ". " + objective,
    }),
  );
  store.enqueue(state, {
    roleId: "coordinator",
    cardId: null,
    dependsOn: tasks.map((t) => t.id),
    objective:
      "Führe die drei Berichte zusammen. Priorisiere Befunde, nenne widersprüchliche Urteile, offene Prüfungen und konkrete Empfehlungen. " +
      objective,
  });
  store.event(
    "run.set_review",
    null,
    state.run.name + " · " + count + " Karten · " + edition.main.slice(0, 10),
  );
}
export function workspace(store: WorkspaceContext) {
  const snapshot = store.snapshot();
  if (!store.editions) return snapshot;
  const history = (order: BasicDesignSession) =>
    ["implemented", "superseded", "elaborated"].includes(order.status);
  const completed = snapshot.basicDesignCards.filter(
    (c) => c.status === "implemented",
  );
  const orders = snapshot.basicDesignOrders.filter(history);
  const designSets = new Map(
    snapshot.basicDesignOrders.map((s) => [
      s.set.id,
      {
        id: s.set.id,
        title: s.set.title,
        originalImport: !!s.set.originalImport,
      },
    ]),
  );
  const active = snapshot.basicDesignCards.filter(
    (c) => c.status !== "implemented",
  );
  const archive = { cards: completed.length, orders: orders.length };
  return {
    ...snapshot,
    catalogEnabled: true,
    recommendations: snapshot.recommendations?.map((row) =>
      store.reviewEdits[row.id]
        ? { ...row, edited: store.reviewEdits[row.id] }
        : row,
    ),
    runOwnedByDesign: snapshot.basicDesignOrders.some(
      (s) => s.runId === snapshot.run?.id,
    ),
    archive,
    designSets: [...designSets.values()],
    reviewProjects: Object.fromEntries(
      projectSets(
        { sessions: snapshot.basicDesignOrders, currentId: null },
        snapshot.setProject?.project.id,
      ),
    ),
    designEditions: snapshot.basicDesignOrders.flatMap((order) =>
      order.edition && !order.sourceOrderId
        ? [{ edition: order.edition, title: order.title ?? order.set.title }]
        : [],
    ),
    basicDesign:
      snapshot.basicDesign && !history(snapshot.basicDesign)
        ? snapshot.basicDesign
        : null,
    basicDesignCards: active,
    basicDesignOrders: snapshot.basicDesignOrders.filter((o) => !history(o)),
    canReview: canReview(store, snapshot, snapshot.basicDesignOrders),
  };
}
export function archive(
  data: BasicDesignState,
  kind: string | null,
  page: number,
) {
  ensure(
    (kind === "cards" || kind === "orders") &&
      Number.isSafeInteger(page) &&
      page >= 0,
    "INVALID_INPUT",
    "Archivseite ungültig.",
    422,
  );
  const completed = (data.cards ?? [])
    .filter((c) => c.status === "implemented")
    .reverse();
  const slice = <T>(items: T[]) => items.slice(page * 12, (page + 1) * 12);
  const selected = kind === "cards" ? slice(completed) : [];
  const orders =
    kind === "orders"
      ? slice(
          data.sessions
            .filter((o) =>
              ["implemented", "superseded", "elaborated"].includes(o.status),
            )
            .reverse(),
        )
      : data.sessions.filter((o) =>
          selected.some((c) => c.orderIds.includes(o.id)),
        );
  const cards =
    kind === "cards"
      ? selected
      : (data.cards ?? [])
          .filter((c) => orders.some((o) => c.orderIds.includes(o.id)))
          .map((c) => ({
            setId: c.setId,
            targetId: c.targetId,
            target: { title: c.current?.sketch.workingTitle ?? c.target.title },
            status: c.status,
            orderIds: c.orderIds,
            currentOrderId: c.currentOrderId,
            ...(c.status === "implemented"
              ? { archivePage: Math.floor(completed.indexOf(c) / 12) }
              : {}),
          }));
  return {
    cards,
    orders: orders.map((o) => ({
      ...o,
      controlHash: basicDesignControlHash(o),
    })),
  };
}
export function designOptions(store: WorkspaceContext) {
  const data = store.basicDesignState(),
    workflowId = store.workflow()?.projectId;
  const mapped = projectSets(data, workflowId);
  ensure(
    store.editions,
    "CARD_CATALOG_UNAVAILABLE",
    "Kein Kartenregister eingerichtet.",
    409,
  );
  const pool = store.editions.current(data, workflowId);
  const projects = new Set([
    ...mapped.keys(),
    ...data.sessions.map((s) => s.set.id),
  ]);
  return [...projects]
    .filter(
      (id) =>
        !data.sessions.some((s) => s.set.id === id && s.set.originalImport),
    )
    .map((id) => {
      const setId = mapped.get(id);
      const registered = setId && pool.sets.some((s) => s.id === setId);
      const targets = registered
        ? pool.cards.filter((c) => c.setId === setId)
        : basicTargets(store, id).targets;
      return {
        id,
        ...(registered ? { edition: pool.digest } : {}),
        targets: targets.map((target) => ({
          id: target.id,
          title: target.title,
          side: target.side,
          cardType: target.cardType,
          ...("number" in target ? { number: target.number } : {}),
        })),
      };
    });
}
