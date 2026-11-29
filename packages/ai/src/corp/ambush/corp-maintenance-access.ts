import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import { readMaintenanceAccessQuote } from "./maintenance-access-quote";

/** Current access response, owned by the existing Ambush plan. */
export function corpMaintenanceAccessSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpAmbushSignal | undefined {
  const enter = input.legalActions.find((a) => a.type === "enter_maintenance");
  if (!enter) return;
  const q = readMaintenanceAccessQuote(input, enter);
  // Taking a source out of service incurs its printed repair investment. A
  // current price change alone is insufficient: require new actual denial.
  const deny = q.before.canTrash && !q.after.canTrash;
  const actionId = deny ? q.enterActionId : q.declineActionId;
  const selected = candidates.find((c) => c.actionId === actionId);
  if (!selected) throw Error("maintenance_access_action_candidate_missing");
  return {
    commitmentVersion: "corp_ambush_commitment_v1",
    ambushId: `maintenance-access:${q.accessId}:${q.sourceCardInstanceId}`,
    sourceDefinitionId: q.sourceDefinitionId,
    sourceInstanceId: q.sourceCardInstanceId,
    actionIds: [actionId],
    serverId: q.serverId,
    phase: "trigger",
    purposeCode: deny
      ? "deny_current_access_trash_with_maintenance"
      : "preserve_operational_source_without_new_trash_denial",
    assignedDomainPlanIds: ["corp.ambush_bluff"],
    duplicateAlreadyInstalled: false,
    affordableOrSupportable: true,
    plannedAtStateVersion: q.stateVersion,
    plannedAdvancementTarget: 0,
    value: 1000,
    evidenceCode: deny
      ? "corp_maintenance_new_current_trash_denial"
      : "corp_maintenance_no_new_current_trash_denial",
    decisionEvidenceCodes: [
      `current_trash_prices:${q.before.totalCost}:${q.after.totalCost}`,
      `repair_investment:${q.repairCost.clicks}:${q.repairCost.credits}`,
    ],
    maintenanceAccessBinding: {
      rejectedActionId: deny ? q.declineActionId : q.enterActionId,
      actionId,
      observedAtStateVersion: q.stateVersion,
      accessId: q.accessId,
      targetCardInstanceId: q.targetCardInstanceId,
    },
  };
}

/** Disposition of the exact paired alternative, already assessed by this owner. */
export function corpMaintenanceAccessDispositionEvidence(
  candidate: ActionSemanticCandidate,
  signals: readonly CorpAmbushSignal[],
): string | undefined {
  const signal = signals.find(
    (s) =>
      s.maintenanceAccessBinding?.rejectedActionId === candidate.actionId &&
      s.maintenanceAccessBinding.observedAtStateVersion ===
        candidate.stateVersion &&
      s.sourceInstanceId === candidate.sourceCardInstanceId,
  );
  return signal
    ? `${signal.evidenceCode}:paired_alternative_rejected`
    : undefined;
}
