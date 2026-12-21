import { prepareRecommendation } from "./review-recommendations.ts";
import { randomUUID } from "node:crypto";
import { rebindProductionRepository } from "./production-repository.ts";
import { relocateStudioStorage } from "./storage-relocation.ts";
import { designCards } from "./basic-design-cards.ts";
import { basicDesignControlHash, isProductionOrder } from "./basic-design.ts";
import type { Command, CommandResult } from "./contracts.ts";
import { hash } from "./sources.ts";
import { ensure, StudioError, textValue } from "./validation.ts";
import { applyRunCommand } from "./run-commands.ts";
import type { State, StudioStore } from "./store.ts";
type Context = Pick<
  StudioStore,
  | "basicDesignState"
  | "releaseBasicCard"
  | "writeMeta"
  | "workflow"
  | "basicDesignForRun"
  | "production"
  | "dataDirectory"
  | "iso"
  | "event"
  | "bundle"
  | "basicControl"
  | "createProject"
  | "projectControl"
  | "limits"
  | "enqueue"
> &
  Parameters<typeof applyRunCommand>[0];
export function applyStudioCommand(
  store: Context,
  state: State,
  input: Command,
  p: Record<string, unknown>,
  key: string,
): CommandResult["cardApproval"] {
  let boundControl = false;
  if (input.command === "start_basic_design" && p.versionHash !== undefined) {
    const selection = p.selection as
      | { kind?: unknown; targetIds?: unknown }
      | undefined;
    ensure(
      p.newSet === undefined &&
        typeof p.setId === "string" &&
        selection?.kind === "cards" &&
        Array.isArray(selection.targetIds) &&
        selection.targetIds.length === 1 &&
        typeof selection.targetIds[0] === "string",
      "BASIC_DESIGN_SCOPE_MISMATCH",
      "Ein Änderungswunsch zur Kartenfassung benötigt genau eine Karte im gewählten Set.",
      422,
    );
    const [targetId] = selection.targetIds;
    const data = store.basicDesignState();
    const card = designCards(data).find(
      (entry) => entry.setId === p.setId && entry.targetId === targetId,
    );
    ensure(
      typeof p.versionHash === "string" &&
        card?.current?.hash === p.versionHash &&
        card.status === "awaiting_approval" &&
        !card.approval &&
        data.sessions.some(
          (order) =>
            order.id === card.currentOrderId &&
            order.status === "awaiting_approval",
        ),
      "BASIC_DESIGN_STALE_REVISION",
      "Die Kartenfassung hat sich geändert oder steht nicht mehr zur Freigabe. Bitte den aktuellen Entwurf prüfen.",
      409,
    );
    textValue(p.directives, "Änderungswunsch", 12000);
    boundControl = true;
  }
  if (
    [
      "start",
      "pause",
      "cancel",
      "select_basic_design",
      "approve_basic_design",
    ].includes(input.command) &&
    p.expectedOrderHash !== undefined
  ) {
    const order = store
      .basicDesignState()
      .sessions.find((session) => session.id === p.sessionId);
    ensure(
      order && p.expectedOrderHash === basicDesignControlHash(order),
      "BASIC_DESIGN_CONTROL_CHANGED",
      "Die Fassung dieses Auftrags hat sich geändert. Arbeitsumfang und Freigabe erneut prüfen.",
      409,
    );
    boundControl = true;
  }
  if (
    input.command === "retry" &&
    (p.expectedInputHash !== undefined || p.expectedAttempt !== undefined)
  ) {
    const task = state.tasks.find((task) => task.id === p.taskId);
    ensure(
      task &&
        typeof p.expectedInputHash === "string" &&
        p.expectedInputHash === task.inputHash &&
        p.expectedAttempt === task.attempt,
      "TASK_RETRY_BINDING_CHANGED",
      "Der betroffene Arbeitsversuch oder seine Eingabefassung hat sich geändert. Ergebnis vor der Wiederholung erneut prüfen.",
      409,
    );
    boundControl = true;
  }
  ensure(
    input.command === "approve_basic_design_card" ||
      boundControl ||
      input.expectedRevision === state.revision,
    "REVISION_CONFLICT",
    "Der Studiostand hat sich geändert. Bitte aktualisieren und den Befehl erneut prüfen.",
    409,
  );
  const handoff =
    input.command === "decide_recommendation" ||
    p.recommendationId !== undefined
      ? prepareRecommendation(store, state, input.command, p)
      : undefined;
  if (input.command === "decide_recommendation") return;
  if (input.command === "approve_basic_design_card") {
    const data = store.basicDesignState();
    const order = store.releaseBasicCard(state, data, p);
    store.writeMeta("basic-design", data);
    const card = designCards(data).find(
      (entry) => entry.currentOrderId === order.id,
    );
    ensure(
      card?.approval,
      "APPROVAL_PROJECTION_MISSING",
      "Die freigegebene Karte fehlt im Arbeitsstand.",
      500,
    );
    const orders = data.sessions
      .filter(
        (entry) => entry.id === order.id || entry.id === order.sourceOrderId,
      )
      .map((entry) => ({
        ...entry,
        controlHash: basicDesignControlHash(entry),
      }));
    handoff?.(order.id);
    return { card, orders };
  }
  if (input.command === "start" || input.command === "retry") {
    const data = store.basicDesignState();
    if (data.productionPaused) {
      const runId =
        input.command === "retry"
          ? state.tasks.find((t) => t.id === p.taskId)?.runId
          : state.run?.id;
      const target = data.sessions.find((o) =>
        input.command === "start" && typeof p.sessionId === "string"
          ? o.id === p.sessionId
          : o.runId === runId,
      );
      ensure(
        !target || !isProductionOrder(target),
        "PRODUCTION_PAUSED",
        "Zuerst die zentrale Produktionspause aufheben.",
        409,
      );
    }
  }
  const workflow = store.workflow();
  const basic = store.basicDesignForRun(state.run?.id);
  const basicOwnsRun = Boolean(basic && basic.runId === state.run?.id);
  const targetBasic =
    typeof p.sessionId === "string" &&
    store
      .basicDesignState()
      .sessions.some((session) => session.id === p.sessionId);
  if (input.command === "relocate_studio_storage") {
    ensure(
      store.production,
      "PRODUCTION_NOT_CONFIGURED",
      "Produktionspfade fehlen.",
      409,
    );
    const data = store.basicDesignState();
    const result = relocateStudioStorage(
      data,
      state.tasks,
      {
        ...store.production,
        dataDirectory: store.dataDirectory,
        sharedRepository: store.bundle.repository,
      },
      p,
      store.iso(),
    );
    store.writeMeta("basic-design", data);
    store.event(
      "studio.storage_relocated",
      null,
      `${result.orders} Produktionsbindungen umgezogen: ${result.reason}`,
    );
  } else if (input.command === "rebind_production_repository") {
    const data = store.basicDesignState();
    const rebound = rebindProductionRepository(
      data,
      state.tasks,
      store.bundle.repository,
      p,
      store.iso(),
    );
    store.writeMeta("basic-design", data);
    store.event(
      "production.repository_rebound",
      null,
      `${rebound.orders.length} Kartenproduktionen → ${rebound.repository}: ${rebound.reason}`,
    );
  } else if (
    [
      "start_basic_design",
      "import_original_cards",
      "reconcile_basic_design",
      "select_basic_design",
      "add_basic_design_cards",
      "iterate_basic_design",
      "complete_basic_design_details",
      "revise_basic_design_card_text",
      "approve_basic_design",
    ].includes(input.command) ||
    ((basicOwnsRun || targetBasic) &&
      ["start", "pause", "cancel"].includes(input.command))
  ) {
    store.basicControl(state, input.command, p);
    handoff?.(store.basicDesignState().currentId);
  } else if (
    basicOwnsRun &&
    !["retry", "comment", "reconcile_usage"].includes(input.command)
  )
    throw new StudioError(
      "BASIC_DESIGN_OWNS_WORKSPACE",
      "Der Basisdesignzyklus besitzt diesen Arbeitsblock. Seine explizite Entwurfsfreigabe und Ausarbeitung verwenden die Basisdesignbefehle.",
      409,
    );
  else if (input.command === "create_project") store.createProject(state, p);
  else if (
    [
      "start_project",
      "pause_project",
      "cancel_project",
      "set_project_concurrency",
    ].includes(input.command)
  )
    store.projectControl(state, input.command, p);
  else if (
    workflow &&
    workflow.runId === state.run?.id &&
    ["start", "pause", "cancel"].includes(input.command) &&
    !["cancelled", "design_ready"].includes(workflow.status)
  )
    store.projectControl(state, `${input.command}_project`, p);
  else if (input.command === "create_run") {
    ensure(
      !workflow || ["cancelled", "design_ready"].includes(workflow.status),
      "PROJECT_OWNS_WORKSPACE",
      "Offener Setauftrag besitzt den Arbeitsbereich; zuerst pausieren/abbrechen und fachlich klären.",
      409,
    );
    ensure(
      !state.run || ["review_ready", "cancelled"].includes(state.run.status),
      "RUN_NOT_CLOSED",
      "Vor einem neuen Lauf den bisherigen Lauf abschließen oder abbrechen.",
      409,
    );
    if (state.run) {
      state.previousRuns ??= [];
      state.previousRuns.push(state.run);
    }
    state.run = {
      id: randomUUID(),
      name: textValue(p.name, "Laufname", 160),
      status: "ready",
      createdAt: store.iso(),
      startedAt: null,
      activeMs: 0,
      limits: store.limits(p.limits),
      usage: { input: 0, cached: 0, output: 0 },
      reason: null,
    };
    if (
      p.seedCardId !== undefined &&
      p.seedCardId !== null &&
      p.seedCardId !== ""
    ) {
      const id = textValue(p.seedCardId, "Pilotkarte", 80);
      const designers = [
        "designer-systems",
        "designer-experience",
        "designer-world",
      ].map(
        (roleId) =>
          store.enqueue(state, {
            roleId,
            cardId: id,
            objective:
              "Prüfe diesen bestehenden Kandidaten unabhängig aus deiner Designperspektive. Liefere konkrete Verbesserungen oder begründe seine Eignung.",
          }).id,
      );
      const rules = store.enqueue(state, {
        roleId: "rules-editor",
        cardId: id,
        objective:
          "Prüfe Regelpräzision und die unabhängigen Designbefunde. Benenne eine konkrete nächste Überarbeitung.",
        dependsOn: designers,
      });
      const names = store.enqueue(state, {
        roleId: "naming-editor",
        cardId: id,
        objective:
          "Prüfe Titel, Bedeutung, Motiv und lokale Namenskollisionen. Beurteile die Eignung für den Kartentyp.",
      });
      const lead = store.enqueue(state, {
        roleId: "coordinator",
        cardId: id,
        objective:
          "Führe die vorliegenden Reviews zu einer begründeten Überarbeitungsvorlage zusammen. Weise verbleibende Streitpunkte und fehlende Nachweise aus.",
        dependsOn: [rules.id, names.id],
      });
      const setReview = store.enqueue(state, {
        roleId: "set-reviewer",
        cardId: null,
        objective:
          "Prüfe den gesamten aktuellen Kandidatenpool gegen den Setbrief und die nicht überschriebenen globalen Designvorgaben: Motiv, Ergänzung, Funktionskarten, prägende Deckideen, Raritätsstruktur, Lücken, Dopplungen, Namen und Bildrichtung. Berücksichtige begründete konkrete Setabweichungen; erfinde keine zusätzlichen Quoten. Ordne die neue Einzelkartenarbeit in dieses Gesamtbild ein.",
        dependsOn: [lead.id],
      });
      store.enqueue(state, {
        roleId: "studio-quality",
        cardId: null,
        objective:
          "Prüfe diesen tatsächlichen Ablauf und die gelieferten Quellen der Studioimplementierung. Suche konkrete Fehler oder Verbesserungspotenzial in Übergaben, Revisionen, Monitoring und Aufwand. Liefere priorisierte, belegte Vorschläge.",
        dependsOn: [setReview.id],
      });
    }
    store.event("run.created", null, `Lauf angelegt: ${state.run.name}`);
  } else {
    applyRunCommand(store, state, input, p, workflow, key);
  }
}
