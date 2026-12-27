import type { CardDefinitionId, PublicEventPayload } from "@netgrid/shared";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { EventDetailContext } from "./event-detail-context";
import type { ChronicleDetail } from "./detail-types";
import { encounterAndSubroutineDetail } from "./event-details/encounters";
import type { ChronicleTranslate } from "./types";

type ReorderWindow = NonNullable<PublicEventPayload["runStartReorderWindow"]>;

export function runStartReorderWindow(
  window: ReorderWindow,
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
  subject: string,
  grouped: boolean,
) {
  const sources = [...new Set(window.sources.map(s => s.sourceDefinitionId))];
  const titles = sources.map(name);
  if (!titles.length || titles.some(title => !title))
    throw Error("chronicle_ice_reorder_source_missing");
  const destination = chronicleServerLabel(window.serverId, t);
  const key = window.decision === "offered"
    ? grouped ? "groupedIceReorderOffered" : "iceReorderOffered"
    : grouped ? "groupedIceReorderDeclined" : "iceReorderDeclined";
  const title = t("details." + key, { subject, source: titles.join(", "), destination, count: window.iceCount });
  return { title, destination, sourceId: sources.length === 1 ? sources[0] : undefined };
}

export function runStartReorderDetail(facts: EventDetailContext): ChronicleDetail | undefined {
  const { p, name, t, say, context } = facts;
  const reorder = p.runStartReorder;
  if (reorder) {
    const { sourceDefinitionId, serverId, stage, iceCount } = reorder;
    const source = name(sourceDefinitionId);
    if (!source) throw Error("chronicle_ice_reorder_source_missing");
    const destination = chronicleServerLabel(serverId, t);
    const grouped = context.runGroupServerId === serverId;
    const key = stage === "selecting"
      ? grouped ? "groupedIceReorderSelecting" : "iceReorderSelecting"
      : stage === "confirmed"
        ? grouped ? "groupedIceReorderConfirmed" : "iceReorderConfirmed"
        : grouped ? "groupedIceReorderInsufficient" : "iceReorderInsufficient";
    const detail = say(key, { source, count: iceCount, destination }, undefined, "run");
    return {
      ...detail,
      groupLabel: t("group.run", { server: destination }),
      replaceCardContext: true,
      ...(stage === "selecting"
        ? { cardDefinitionId: sourceDefinitionId, cardTitle: source }
        : { visibility: "redacted", publicTitleSource: { cardDefinitionId: sourceDefinitionId, title: source } }),
      chips: [],
    };
  }
  const window = p.runStartReorderWindow;
  if (window?.decision !== "declined") return;
  const { title, destination, sourceId } = runStartReorderWindow(
    window, name, t, facts.subject, context.runGroupServerId === window.serverId,
  );
  const cardTitle = sourceId && name(sourceId);
  return {
    title,
    category: "run", visibility: "public", replaceCardContext: true,
    groupLabel: t("group.run", { server: destination }),
    ...(sourceId && cardTitle ? { cardDefinitionId: sourceId, cardTitle } : {}),
    chips: [],
  };
}

function upgradeTitle(
  source: string,
  sourceRootPosition: number,
  kind: "move" | "swap",
  t: ChronicleTranslate,
) {
  return kind === "swap"
    ? t("details.namedRootSlot", { card: source, position: sourceRootPosition + 1 })
    : source;
}

export function runStartMoveWindow(
  p: PublicEventPayload,
  kind: "move" | "swap",
  name: (id: CardDefinitionId) => string | undefined,
  t: ChronicleTranslate,
  subject: string,
  grouped: boolean,
) {
  const movement = p.runStartIceMovement;
  const sources = movement?.sources?.filter(source => source.kind === kind);
  if (!movement || !sources?.length)
    throw Error("chronicle_fort_ice_move_window_missing");
  const destination = chronicleServerLabel(movement.serverId, t);
  const offered = (kind === "move" ? p.runStartIceMoveDecision : p.runStartIceSwapDecision) === "offered";
  const titles = sources.map(({ sourceDefinitionId, sourceRootPosition, creditCost }, index) => {
    const title = name(sourceDefinitionId);
    if (!title) throw Error("chronicle_fort_ice_move_source_missing");
    const source = upgradeTitle(title, sourceRootPosition, kind, t);
    const named = grouped || index > 0;
    const key = kind === "move"
      ? offered
        ? named ? "groupedFortIceMoveOffered" : "fortIceMoveOffered"
        : named ? "groupedFortIceMoveDeclined" : "fortIceMoveDeclined"
      : offered
        ? named ? "groupedFortIceSwapOffered" : "fortIceSwapOffered"
        : named ? "groupedFortIceSwapDeclined" : "fortIceSwapDeclined";
    return t("details." + key, { subject, source, destination, amount: creditCost });
  });
  const first = sources[0]!.sourceDefinitionId;
  return { title: titles.join(" "), destination,
    sourceId: sources.every(s => s.sourceDefinitionId === first) ? first : undefined };
}

// A paid action or joint pass belongs to the event's fort. The current
// board cannot identify the original physical copy by definition alone.
export function runStartDecision(p: PublicEventPayload) {
  if (p.runSpendLimitDeclaration) return p.runSpendLimitDeclaration;
  if (p.runSpendLimitRequest && p.runSpendLimitRequest.kind !== "automatic") return p.runSpendLimitRequest;
  if (p.runStartWindowPassed) return p.runStartWindowPassed;
  if (p.startOfRunRedirectDecision === "apply" || p.startOfRunRedirectDecision === "pass") {
    const serverId = p.startOfRunRedirectDecision === "apply" ? p.selectedServerId : p.originalServerId;
    if (typeof serverId !== "string" || p.runStartRedirectRunId === undefined)
      throw Error("chronicle_run_redirect_location_missing");
    return { runId: p.runStartRedirectRunId, serverId };
  }
  if (p.fortRunWindowAbility === "boost_other_fort_ice_at_run_start" || p.runStartStrengthDecision === "declined")
    return p.runStartStrength;
  if (p.runStartReorder) return p.runStartReorder;
  if (p.runStartReorderWindow?.decision === "declined") return p.runStartReorderWindow;
  if (p.runStartIceMovement?.payment || p.runStartIceMoveDecision === "declined" ||
      p.runStartIceSwapDecision === "declined") return p.runStartIceMovement;
}

// Multiple declines can share the same event. Present the encounter
// once, after all decisions, whichever one supplied the main title.
export function runStartEncounter(facts: EventDetailContext): string | undefined {
  const { p, name, t } = facts;
  const decision = runStartDecision(p);
  if (!decision) return;
  const roll = p.encounterStrengthRoll;
  let rollText: string | undefined;
  if (roll) {
    const source = name(roll.sourceDefinitionId);
    if (!source || roll.runId !== decision.runId)
      throw Error("chronicle_movement_encounter_roll_unbound");
    rollText = roll.outcome.kind === "strength"
      ? t("details.iceRollStrength", { source, roll: roll.roll, amount: roll.outcome.amount })
      : t("details.iceRollPassed", { source, roll: roll.roll });
  }
  const additional = p.encounterAugmentationOpened || p.encounterInstalledCardValue !== undefined ||
    p.encounterAgendaSubroutineCount !== undefined ? encounterAndSubroutineDetail(facts)?.title : undefined;
  return rollText && additional ? rollText + " " + additional : rollText ?? additional;
}

export function paidRunStartMove(facts: EventDetailContext): ChronicleDetail {
  const { p, t, n, d, name, say } = facts;
  const movement = p.runStartIceMovement;
  const payment = movement?.payment;
  const source = payment && name(payment.sourceDefinitionId);
  const swap = p.fortRunWindowAbility === "swap_rezzed_ice_between_forts_at_run_start";
  const ice = name(d("targetDefinitionId"));
  const other = swap ? name(d("exchangedDefinitionId")) : undefined;
  const from = n("sourceIceIndex");
  const to = n("targetIceIndex");
  if (!movement || !payment || !source || !ice || from === undefined || to === undefined ||
      n("movedIceCount") !== (swap ? 2 : 1) || (swap && !other))
    throw Error("chronicle_fort_ice_move_binding_missing");
  const destination = chronicleServerLabel(movement.serverId, t);
  const grouped = facts.context.runGroupServerId === movement.serverId;
  const key = swap
    ? grouped ? "groupedFortIceSwapped" : "fortIceSwapped"
    : grouped ? "groupedFortIceMoved" : "fortIceMoved";
  const detail = say(key, {
    source: upgradeTitle(source, payment.sourceRootPosition, swap ? "swap" : "move", t),
    ice, ...(other ? { other } : {}), origin: chronicleServerLabel(payment.originServerId, t), destination,
    firstPosition: from + 1, secondPosition: to + 1, amount: payment.creditCost,
  }, undefined, "run");
  return {
    ...detail,
    groupLabel: t("group.run", { server: destination }),
    replaceCardContext: true,
    cardDefinitionId: payment.sourceDefinitionId,
    cardTitle: source,
    chips: [],
  };
}
