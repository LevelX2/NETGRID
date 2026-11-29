import type {
  CorpMaintenancePreparationQuote,
  LegalAction,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { validMaintenanceEntryFacts } from "./maintenance-entry-facts";
const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const closed = (v: unknown, keys: string[]): v is Record<string, unknown> =>
  typeof v === "object" &&
  v !== null &&
  !Array.isArray(v) &&
  Object.keys(v).length === keys.length &&
  Object.keys(v).every((k) => keys.includes(k));
const cost = (v: unknown): v is { clicks: number; credits: number } =>
  closed(v, ["clicks", "credits"]) && integer(v.clicks) && integer(v.credits);
const price = (v: unknown) =>
  closed(v, [
    "baseCost",
    "modifier",
    "totalCost",
    "sourceContribution",
    "canTrash",
  ]) &&
  integer(v.baseCost) &&
  integer(v.modifier) &&
  integer(v.totalCost) &&
  v.totalCost === v.baseCost + v.modifier &&
  integer(v.sourceContribution) &&
  typeof v.canTrash === "boolean";
const receiverFunction = (v: unknown): boolean => {
  if (!v || typeof v !== "object") return false;
  const f = v as Record<string, unknown>;
  const ids = (a: unknown): a is string[] =>
    Array.isArray(a) && a.every(text) && new Set(a).size === a.length;
  return (
    closed(f, [
      "cardInstanceId",
      "definitionId",
      "active",
      ...(f.kind === "fort_ice_swap"
        ? ["kind", "unrezzedFortIceIds", "hqIceIds"]
        : f.kind === "encounter_ice_strength_response"
          ? ["kind", "actionIds"]
          : f.kind === "fort_ice_install_and_postpass_move"
            ? ["kind", "installTargets", "postPassTargetIceIds"]
            : f.kind === "hosted_credit_income"
              ? ["kind", "hostedCredits"]
              : ["kind"]),
    ]) &&
    text(f.cardInstanceId) &&
    integer(f.definitionId) &&
    f.definitionId > 0 &&
    typeof f.active === "boolean" &&
    (f.kind === "unknown" ||
      (f.kind === "encounter_ice_strength_response" &&
        ids(f.actionIds) &&
        (f.active || f.actionIds.length === 0)) ||
      (f.kind === "hosted_credit_income" && integer(f.hostedCredits)) ||
      (f.kind === "fort_ice_swap" &&
        ids(f.unrezzedFortIceIds) &&
        ids(f.hqIceIds)) ||
      (f.kind === "fort_ice_install_and_postpass_move" &&
        ids(f.postPassTargetIceIds) &&
        Array.isArray(f.installTargets) &&
        f.installTargets.every(
          (target: unknown) =>
            closed(target, [
              "cardInstanceId",
              "creditsWithSource",
              "creditsWithoutSource",
            ]) &&
            text(target.cardInstanceId) &&
            integer(target.creditsWithSource) &&
            integer(target.creditsWithoutSource) &&
            target.creditsWithSource < target.creditsWithoutSource,
        ) &&
        new Set(f.installTargets.map((target) => target.cardInstanceId))
          .size === f.installTargets.length &&
        (f.active ||
          (f.installTargets.length === 0 &&
            f.postPassTargetIceIds.length === 0))))
  );
};
const frame = [
  "schemaVersion",
  "visibility",
  "condition",
  "projectionScope",
  "entryStatus",
  "context",
  "actionId",
  "actionType",
  "stateVersion",
  "runId",
  "sourceCardInstanceId",
  "sourceDefinitionId",
  "sourceServerId",
  "targetServerId",
  "sourceRezzed",
  "sourceInMaintenance",
  "rootOrder",
  "iceOrder",
  "currentReceiverIds",
  "currentReceiverFunctions",
  "currentPreparationExpenses",
  "currentCost",
  "complete",
];
const reasons = [
  "unproven_runner_visibility",
  "unsupported_maintenance_contract",
  "unmodeled_background_transition",
  "runner_payment_projection_required",
  "receiver_price_projection_required",
  "additional_preparation_costs",
  "preparation_not_funded",
  "unbound_preparation_window",
];
/** Closed Engine fact contract and original current-action binding only. */
export function validateMaintenancePreparationQuote(
  action: LegalAction,
): CorpMaintenancePreparationQuote | undefined {
  const q = action.corpMaintenancePreparationQuote;
  if (q === undefined) return;
  const fail = (): never => {
    throw Object.assign(
      new Error("invalid_corp_maintenance_preparation_quote"),
      {
        code: "invalid_corp_maintenance_preparation_quote",
        actionId: action.actionId,
      },
    );
  };
  if (
    !closed(q, [
      ...frame,
      ...(q?.complete === true
        ? [
            "remainingRezCredits",
            "corpCreditsAfterPreparation",
            "runnerCredits",
            "entryFacts",
            "runnerRigSnapshot",
            "repairCost",
            "targets",
          ]
        : ["reason"]),
    ])
  )
    return fail();
  const context =
    action.type === "install_card"
      ? "install"
      : action.type === "rez_card"
        ? "rez"
        : action.type === "repair_card"
          ? "repair"
          : undefined;
  if (
    !context ||
    q.schemaVersion !== "corp-maintenance-preparation-quote-v6" ||
    q.visibility !== "corp_private" ||
    q.condition !==
      "same_prepared_board_and_runner_cash_only_budget_on_matching_access" ||
    q.projectionScope !== "conditional_access_prices_and_static_entry_facts" ||
    q.entryStatus !== "not_evaluated" ||
    q.context !== context ||
    q.actionId !== action.actionId ||
    q.actionType !== action.type ||
    action.side !== "corp" ||
    !integer(q.stateVersion) ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !(q.runId === null || integer(q.runId)) ||
    !text(q.sourceCardInstanceId) ||
    q.sourceCardInstanceId !== action.source ||
    !integer(q.sourceDefinitionId) ||
    q.sourceDefinitionId === 0 ||
    !text(q.targetServerId) ||
    !(q.sourceServerId === null || text(q.sourceServerId)) ||
    typeof q.sourceRezzed !== "boolean" ||
    typeof q.sourceInMaintenance !== "boolean" ||
    !Array.isArray(q.rootOrder) ||
    !q.rootOrder.every(text) ||
    new Set(q.rootOrder).size !== q.rootOrder.length ||
    !Array.isArray(q.iceOrder) ||
    !q.iceOrder.every(text) ||
    new Set(q.iceOrder).size !== q.iceOrder.length ||
    (context === "install"
      ? q.sourceServerId !== null ||
        q.targetServerId !== action.payload?.serverId ||
        action.payload?.cardId !== action.source ||
        action.payload?.placement !== "root"
      : q.sourceServerId !== q.targetServerId ||
        action.payload?.cardId !== action.source ||
        (context === "repair" && action.payload?.serverId !== q.targetServerId))
  )
    return fail();
  if (
    (q.currentReceiverIds === null) !== (q.currentCost === null) ||
    (q.currentReceiverFunctions === null) !==
      (q.currentPreparationExpenses === null) ||
    (q.currentPreparationExpenses !== null &&
      (!closed(q.currentPreparationExpenses, [
        "clicks",
        "credits",
        "remainingRezCredits",
      ]) ||
        !integer(q.currentPreparationExpenses.clicks) ||
        !integer(q.currentPreparationExpenses.credits) ||
        !integer(q.currentPreparationExpenses.remainingRezCredits) ||
        q.currentPreparationExpenses.clicks !== q.currentCost?.clicks ||
        q.currentPreparationExpenses.credits !== q.currentCost?.credits)) ||
    (q.currentReceiverFunctions !== null &&
      (!Array.isArray(q.currentReceiverFunctions) ||
        q.currentReceiverFunctions.length !== q.currentReceiverIds?.length ||
        q.currentReceiverFunctions.some(
          (f, index) =>
            !receiverFunction(f) ||
            f.cardInstanceId !== q.currentReceiverIds?.[index],
        ))) ||
    (q.currentReceiverIds !== null &&
      (q.runId !== null ||
        action.timingPoint !== "corp_action.main" ||
        (context === "install" && (q.sourceRezzed || q.sourceInMaintenance)) ||
        (context === "rez" && (q.sourceRezzed || q.sourceInMaintenance)) ||
        (context === "repair" && !q.sourceInMaintenance) ||
        !Array.isArray(q.currentReceiverIds) ||
        !q.currentReceiverIds.every(text) ||
        new Set(q.currentReceiverIds).size !== q.currentReceiverIds.length ||
        q.currentReceiverIds.some(
          (id) => id === q.sourceCardInstanceId || !q.rootOrder.includes(id),
        ) ||
        !Array.isArray(action.costs) ||
        action.costs.some(
          (c) =>
            typeof c !== "object" ||
            c === null ||
            Array.isArray(c) ||
            Object.keys(c).some((k) => !["clicks", "credits"].includes(k)) ||
            (c.clicks !== undefined && !integer(c.clicks)) ||
            (c.credits !== undefined && !integer(c.credits)),
        ) ||
        !integer(action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0)) ||
        !integer(action.costs.reduce((n, c) => n + (c.credits ?? 0), 0)) ||
        !cost(q.currentCost) ||
        q.currentCost.clicks !==
          action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0) ||
        q.currentCost.credits !==
          action.costs.reduce((n, c) => n + (c.credits ?? 0), 0)))
  )
    return fail();
  if (q.complete === true) {
    if (
      q.currentReceiverIds === null ||
      q.currentReceiverFunctions === null ||
      q.currentPreparationExpenses === null ||
      !cost(q.repairCost) ||
      !integer(q.remainingRezCredits) ||
      q.currentPreparationExpenses.remainingRezCredits !==
        q.remainingRezCredits ||
      !integer(q.corpCreditsAfterPreparation) ||
      !integer(q.runnerCredits) ||
      !validMaintenanceEntryFacts(q.entryFacts) ||
      !Array.isArray(q.runnerRigSnapshot) ||
      q.runnerRigSnapshot.some(
        (c) =>
          !closed(c, ["instanceId", "definitionId"]) ||
          !text(c.instanceId) ||
          !integer(c.definitionId) ||
          c.definitionId === 0,
      ) ||
      new Set(q.runnerRigSnapshot.map((c) => c.instanceId)).size !==
        q.runnerRigSnapshot.length ||
      !Array.isArray(q.targets) ||
      q.targets.length !== q.currentReceiverIds.length ||
      q.targets.some(
        (t) =>
          !closed(t, [
            "cardInstanceId",
            "definitionId",
            "protectedHostedCredits",
            "before",
            "after",
          ]) ||
          !text(t.cardInstanceId) ||
          t.cardInstanceId === q.sourceCardInstanceId ||
          !q.rootOrder.includes(t.cardInstanceId) ||
          !q.currentReceiverIds!.includes(t.cardInstanceId) ||
          !integer(t.definitionId) ||
          t.definitionId === 0 ||
          !integer(t.protectedHostedCredits) ||
          !price(t.before) ||
          !price(t.after),
      ) ||
      new Set(q.targets.map((t) => t.cardInstanceId)).size !== q.targets.length
    )
      return fail();
  } else if (
    q.complete !== false ||
    !reasons.includes(q.reason) ||
    ([
      "unproven_runner_visibility",
      "unsupported_maintenance_contract",
      "unbound_preparation_window",
    ].includes(q.reason) &&
      q.currentReceiverIds !== null) ||
    ([
      "receiver_price_projection_required",
      "runner_payment_projection_required",
      "unmodeled_background_transition",
    ].includes(q.reason) &&
      q.currentReceiverIds === null)
  )
    return fail();
  return structuredClone(q);
}
export function applyMaintenancePreparationFacts(
  candidate: ActionSemanticCandidate,
  action: LegalAction,
): ActionSemanticCandidate {
  const q = validateMaintenancePreparationQuote(action);
  if (!q) return candidate;
  // A conditional price proves no current action effect. Only the independent
  // Engine receipt for this exact primitive repair can close its basic schema
  // gap; other current failures/statuses remain intact even with known prices.
  const repairKnown =
    q.context === "repair" &&
    q.currentCost !== null &&
    q.currentReceiverIds !== null &&
    q.sourceInMaintenance &&
    candidate.actionType === "repair_card" &&
    candidate.semanticActionType === "card_state.repair" &&
    candidate.sourceCardInstanceId === q.sourceCardInstanceId &&
    candidate.sourceDefinitionId === q.sourceDefinitionId &&
    candidate.stateVersion === q.stateVersion &&
    candidate.actorSide === "corp" &&
    candidate.costProfile.costKnownStatus === "known" &&
    candidate.costProfile.clickCost === q.currentCost.clicks &&
    candidate.costProfile.creditCost === q.currentCost.credits &&
    candidate.costProfile.additionalCosts.length === 0 &&
    candidate.primaryProjectionStatus === "schema_gap" &&
    candidate.projectionIssues.length <= 1 &&
    candidate.projectionIssues.every(
      (issue) => issue === "card_semantics_unavailable",
    );
  return {
    ...candidate,
    ...(repairKnown
      ? { primaryProjectionStatus: "projected" as const, projectionIssues: [] }
      : {}),
    evidence: [
      ...candidate.evidence,
      q.complete
        ? "Conditional matching-access prices bound; fort entry not evaluated"
        : `Conditional maintenance prices unavailable (${q.reason}); current action semantics retained`,
      ...(repairKnown
        ? ["Current Engine-bound primitive repair and cost certified"]
        : []),
    ],
  };
}
