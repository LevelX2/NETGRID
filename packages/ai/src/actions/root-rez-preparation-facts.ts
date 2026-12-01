import type {
  AiDecisionInput,
  CorpRootRezPreparationQuote,
  LegalAction,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

const integer = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
const closed = (v: object, keys: string[]) =>
  Object.keys(v).every((key) => keys.includes(key));

/** Conditional Engine facts, never a choice of preparation or future action. */
export function currentRootRezPreparationFacts(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const raw = action.payload?.corpRootRezPreparationQuoteJson;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "rules_contract",
      removalCondition:
        "Bind the current root preparation to the exact source, fort geometry, conditional receiver prices, action and state version.",
    });
  };
  if (raw === undefined) {
    const source = input.playerView.servers
      .flatMap((s) => s.root)
      .find((c) => c.instanceId === action.source);
    const engine =
      source?.definitionId &&
      planningCardByDefinitionId(source.definitionId)?.engine;
    const discount =
      engine &&
      closed(engine, [
        "schemaVersion",
        "characteristics",
        "installTargetBinding",
        "modifiers",
      ]) &&
      engine.modifiers?.length &&
      engine.modifiers.every(
        (m) =>
          m.kind === "rez_cost" &&
          m.operation === "reduce" &&
          m.activeWhile === "rezzed" &&
          m.sourceZone === "corp_root" &&
          m.visibility === "public" &&
          m.appliesTo?.cardType === "ice" &&
          m.appliesTo.sameServerAsSource === true &&
          integer(m.amount) &&
          m.amount > 0,
      );
    const movement =
      engine &&
      closed(engine, ["schemaVersion", "characteristics", "fortRunWindows"]) &&
      engine.fortRunWindows?.length === 1 &&
      engine.fortRunWindows[0]?.kind ===
        "move_rezzed_ice_from_other_fort_to_outermost_at_run_start";
    const protection =
      engine &&
      closed(engine, ["schemaVersion", "characteristics", "modifiers"]) &&
      engine.modifiers?.length &&
      engine.modifiers.every(
        (m) =>
          m.kind === "trash_cost" &&
          m.operation === "increase" &&
          m.activeWhile === "rezzed" &&
          m.sourceZone === "corp_root" &&
          m.visibility === "public" &&
          m.sameServerAsSource === true &&
          ["asset", "upgrade"].includes(m.appliesTo?.cardType ?? "") &&
          integer(m.amount) &&
          m.amount > 0,
      );
    if (
      action.type === "rez_card" &&
      source?.known &&
      !source.maintenance &&
      !source.rezzed &&
      (discount || movement || protection)
    )
      return fail();
    return;
  }
  let q: CorpRootRezPreparationQuote;
  try {
    q = JSON.parse(String(raw));
  } catch {
    return fail();
  }
  const server = input.playerView.servers.find(
    (s) => s.id === q?.sourceServerId,
  );
  const source = server?.root.find((c) => c.instanceId === action.source);
  const keys = [
    "schemaVersion",
    "condition",
    "actionId",
    "stateVersion",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "sourceServerId",
    "sourceRezCredits",
    "rootOrder",
    "iceOrder",
    "kind",
  ];
  if (
    !q ||
    !closed(q, [
      ...keys,
      ...(q.kind === "local_ice_rez_discount" ||
      q.kind === "local_root_trash_tax"
        ? ["receivers"]
        : ["capabilityKey", "activationCredits", "donors"]),
    ]) ||
    !input.legalActions.includes(action) ||
    !actionMatchesCurrentDecision(input, action) ||
    input.side !== "corp" ||
    action.type !== "rez_card" ||
    !server ||
    !source?.known ||
    source.rezzed ||
    source.maintenance ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    q.schemaVersion !== "corp-root-rez-preparation-v1" ||
    q.condition !== "same_board_after_source_rez" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.sourceCardInstanceId !== source.instanceId ||
    q.sourceDefinitionId !== source.definitionId ||
    !integer(q.sourceRezCredits) ||
    !Array.isArray(q.rootOrder) ||
    JSON.stringify(q.rootOrder) !==
      JSON.stringify(server.root.map((c) => c.instanceId)) ||
    !Array.isArray(q.iceOrder) ||
    JSON.stringify(q.iceOrder) !==
      JSON.stringify(server.ice.map((c) => c.instanceId)) ||
    action.costs.some((c) => !closed(c, ["credits"]) || !integer(c.credits)) ||
    q.sourceRezCredits !==
      action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)
  )
    return fail();
  if (
    q.kind === "local_ice_rez_discount" ||
    q.kind === "local_root_trash_tax"
  ) {
    if (
      !Array.isArray(q.receivers) ||
      q.receivers.some(
        (r) => !r || typeof r !== "object" || Array.isArray(r),
      ) ||
      new Set(q.receivers.map((r) => r.cardInstanceId)).size !==
        q.receivers.length
    )
      return fail();
    for (const r of q.receivers) {
      const target = (
        q.kind === "local_ice_rez_discount" ? server.ice : server.root
      ).find((c) => c.instanceId === r.cardInstanceId);
      if (
        !closed(r, [
          "cardInstanceId",
          "definitionId",
          "beforeCredits",
          "afterCredits",
        ]) ||
        !target?.known ||
        target.owner !== "corp" ||
        target.controller !== "corp" ||
        target.definitionId !== r.definitionId ||
        !integer(r.beforeCredits) ||
        !integer(r.afterCredits) ||
        (q.kind === "local_ice_rez_discount"
          ? target.rezzed ||
            target.maintenance ||
            r.afterCredits >= r.beforeCredits ||
            target.effectiveRezCostQuote?.complete !== true ||
            target.effectiveRezCostQuote.finalCredits !== r.beforeCredits
          : target.instanceId === source.instanceId ||
            !["asset", "upgrade"].includes(target.type ?? "") ||
            r.afterCredits <= r.beforeCredits ||
            !integer(target.trashCost) ||
            r.beforeCredits < target.trashCost)
      )
        return fail();
    }
  } else if (q.kind === "run_start_ice_move") {
    const expected = input.playerView.servers.flatMap((s) =>
      s.id === server.id
        ? []
        : s.ice
            .filter((c) => c.known && c.rezzed && c.controller === "corp")
            .map((c) => c.instanceId),
    );
    if (
      !integer(q.activationCredits) ||
      typeof q.capabilityKey !== "string" ||
      !Array.isArray(q.donors) ||
      q.donors.some((d) => !d || typeof d !== "object" || Array.isArray(d)) ||
      new Set(q.donors.map((d) => d.cardInstanceId)).size !== q.donors.length ||
      q.donors.length !== expected.length
    )
      return fail();
    for (const d of q.donors) {
      const origin = input.playerView.servers.find((s) => s.id === d.serverId),
        ice = origin?.ice[d.icePosition];
      if (
        !closed(d, [
          "cardInstanceId",
          "definitionId",
          "serverId",
          "icePosition",
        ]) ||
        !integer(d.icePosition) ||
        !expected.includes(d.cardInstanceId) ||
        !ice?.known ||
        !ice.rezzed ||
        ice.definitionId !== d.definitionId ||
        ice.instanceId !== d.cardInstanceId
      )
        return fail();
    }
  } else return fail();
  return { quote: q, source, server };
}
