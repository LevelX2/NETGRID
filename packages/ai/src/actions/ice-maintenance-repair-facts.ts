import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import {
  isCardDefinitionId,
  type CorpIceMaintenanceRepairQuote,
  type CorpRepairedActiveIceFact,
  type LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { sanitizeVisibleEffectiveIceRunQuote } from "./visible-effective-ice-run-quote";

const natural = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const exact = (v: unknown, keys: string[]): v is Record<string, unknown> =>
  record(v) && Object.keys(v).sort().join() === [...keys].sort().join();
const ids = (v: unknown): v is string[] =>
  Array.isArray(v) &&
  v.length <= 128 &&
  v.every((x) => typeof x === "string" && !!x) &&
  new Set(v).size === v.length;
function iceFacts(value: unknown): CorpRepairedActiveIceFact[] | undefined {
  if (!Array.isArray(value) || value.length > 128) return;
  const rows: CorpRepairedActiveIceFact[] = [];
  for (const ice of value) {
    if (
      !exact(ice, [
        "instanceId",
        "definitionId",
        "strength",
        "subtypes",
        "effectiveRunQuote",
      ]) ||
      typeof ice.instanceId !== "string" ||
      !ice.instanceId ||
      !isCardDefinitionId(ice.definitionId) ||
      typeof ice.strength !== "number" ||
      !Number.isSafeInteger(ice.strength) ||
      !Array.isArray(ice.subtypes) ||
      !ice.subtypes.every((x) => typeof x === "string" && !!x)
    )
      return;
    const quote = sanitizeVisibleEffectiveIceRunQuote(ice.effectiveRunQuote);
    if (
      !quote ||
      quote.iceInstanceId !== ice.instanceId ||
      quote.iceDefinitionId !== ice.definitionId
    )
      return;
    rows.push({
      instanceId: ice.instanceId,
      definitionId: ice.definitionId,
      strength: ice.strength,
      subtypes: ice.subtypes.slice() as string[],
      effectiveRunQuote: quote,
    });
  }
  return new Set(rows.map((r) => r.instanceId)).size === rows.length
    ? rows
    : undefined;
}
export function validateIceMaintenanceRepairQuote(
  action: LegalAction,
): CorpIceMaintenanceRepairQuote | undefined {
  const q = action.corpIceMaintenanceRepairQuote;
  if (q === undefined) return;
  const fail = (): never => {
    throw Error("invalid_corp_ice_maintenance_repair_quote");
  };
  const base = [
    "schemaVersion",
    "actionId",
    "stateVersion",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "targetCardInstanceId",
    "targetDefinitionId",
    "serverId",
    "targetRezzed",
    "iceOrder",
    "rootOrder",
    "currentCost",
    "creditsBeforeRepair",
    "actionsBeforeRepair",
    "complete",
  ];
  if (
    !record(q) ||
    !exact(q, [
      ...base,
      ...(q.complete === true
        ? [
            "creditsAfterRepair",
            "actionsAfterRepair",
            "activeIceBefore",
            "activeIceAfter",
          ]
        : ["reason"]),
    ]) ||
    q.schemaVersion !== "corp-ice-maintenance-repair-v2" ||
    action.side !== "corp" ||
    (action.type !== "repair_card" &&
      !(
        action.type === "play_operation" &&
        action.payload?.cardImplementationEffectKind ===
          "repair_maintained_cards"
      )) ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !natural(q.stateVersion) ||
    q.sourceCardInstanceId !== action.source ||
    action.payload?.cardId !== action.source ||
    !isCardDefinitionId(q.sourceDefinitionId) ||
    typeof q.targetCardInstanceId !== "string" ||
    q.targetCardInstanceId !==
      (action.type === "repair_card"
        ? action.source
        : action.payload?.targetCardId) ||
    !isCardDefinitionId(q.targetDefinitionId) ||
    (action.type === "repair_card" &&
      q.targetDefinitionId !== q.sourceDefinitionId) ||
    typeof q.serverId !== "string" ||
    !q.serverId ||
    String(q.serverId) === "new_remote" ||
    (action.type === "repair_card" &&
      action.payload?.serverId !== q.serverId) ||
    typeof q.targetRezzed !== "boolean" ||
    !ids(q.iceOrder) ||
    !q.iceOrder.includes(q.targetCardInstanceId) ||
    !ids(q.rootOrder) ||
    !exact(q.currentCost, ["clicks", "credits"]) ||
    !natural(q.currentCost.clicks) ||
    !natural(q.currentCost.credits) ||
    action.costs.some((c) =>
      Object.keys(c).some((k) => !["clicks", "credits"].includes(k)),
    ) ||
    q.currentCost.clicks !==
      actionClickCost(action) ||
    q.currentCost.credits !==
      actionCreditCost(action) ||
    !natural(q.creditsBeforeRepair) ||
    !natural(q.actionsBeforeRepair)
  )
    return fail();
  if (q.complete === false) {
    if (q.reason !== "hidden_runner_background") return fail();
    return structuredClone(q);
  }
  if (
    q.complete !== true ||
    !natural(q.creditsAfterRepair) ||
    !natural(q.actionsAfterRepair) ||
    q.creditsAfterRepair !== q.creditsBeforeRepair - q.currentCost.credits ||
    q.actionsAfterRepair !== q.actionsBeforeRepair - q.currentCost.clicks
  )
    return fail();
  const before = iceFacts(q.activeIceBefore),
    after = iceFacts(q.activeIceAfter);
  if (
    !before ||
    !after ||
    [...before, ...after].some((i) => !q.iceOrder.includes(i.instanceId))
  )
    return fail();
  return {
    ...q,
    currentCost: { ...q.currentCost },
    iceOrder: [...q.iceOrder],
    rootOrder: [...q.rootOrder],
    activeIceBefore: before,
    activeIceAfter: after,
  };
}
export function applyIceMaintenanceRepairFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const q = validateIceMaintenanceRepairQuote(action);
  if (!q?.complete) return candidate;
  return {
    ...candidate,
    semanticActionType: "card_state.repair",
    confidence: "high",
    primaryProjectionStatus: "projected",
    projectionIssues: candidate.projectionIssues.filter(
      (i) =>
        ![
          "ability_unresolved",
          "card_semantics_unavailable",
          "schema_gap",
        ].includes(i),
    ),
    evidence: [
      ...candidate.evidence,
      "Engine binds the actual ICE repair payment and before/after active fort; later play requires fresh offers.",
    ],
  };
}
