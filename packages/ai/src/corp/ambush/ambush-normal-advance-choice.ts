import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { previousNormalAdvanceExecutor } from "../normal-advance-choice";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  normalAdvanceChoiceFacts,
  normalAdvanceChoiceCandidate,
  bindNormalAdvanceChoice,
} from "../normal-advance-choice";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { currentCorpCreditObligation } from "../../plans/corp-credit-obligation";
import { corpCardRoutePreservesScoreReserve } from "../defense/defense-discovery-support";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";

export function ambushNormalAdvanceChoiceSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  previous?: ResidentPlanPortfolio,
): CorpAmbushSignal[] {
  const f = normalAdvanceChoiceFacts(input);
  if (
    !f ||
    f.target.type === "agenda" ||
    !f.canonical.engine.accessEffects?.length ||
    f.canonical.engine.abilities?.some((a) =>
      a.effects.some((e) => e.kind === "move_advancement_counters"),
    )
  )
    return [];
  const candidate = normalAdvanceChoiceCandidate(f, candidates);
  const rez = f.target.rezzed ? 0 : f.pay.metadata?.targetRezCredits;
  const afterCredits =
    input.playerView.own.credits -
    (input.playerView.own.installRezOnlyCredits ?? 0) -
    f.reward.creditCost;
  const reserve = Math.max(
    currentCorpCreditObligation(input) ?? 0,
    corpFundedCentralProtectionReserve(input),
  );
  const assessment =
    typeof rez === "number"
      ? (() => {
          const projectedInput = {
            ...input,
            playerView: {
              ...input.playerView,
              own: {
                ...input.playerView.own,
                credits: afterCredits - rez,
              },
            },
          };
          const card = { ...f.target, rezzed: true };
          return {
            before: projectKnownCorpCardAccessEffect({
              input: projectedInput,
              sourceDefinitionId: f.target.definitionId!,
              sourceCard: card,
            }),
            after: projectKnownCorpCardAccessEffect({
              input: projectedInput,
              sourceDefinitionId: f.target.definitionId!,
              sourceCard: {
                ...card,
                advancementCounters:
                  card.advancementCounters! + f.reward.amount,
              },
            }),
          };
        })()
      : undefined;
  const preservesScore = corpCardRoutePreservesScoreReserve(
    input,
    candidate,
    f.server.id,
    scoreProjects,
    "P3",
  ).preservesReserve;
  const pay =
    f.pay.selectable !== false &&
    !f.target.maintenance &&
    typeof rez === "number" &&
    assessment !== undefined &&
    assessment.before.status !== "unknown" &&
    assessment.after.status === "complete" &&
    assessment.after.threatValue > assessment.before.threatValue &&
    afterCredits >=
      reserve + rez + (assessment.after.activationCreditCost ?? 0) &&
    preservesScore;
  const prior = previousNormalAdvanceExecutor(
    input,
    f,
    previous,
    "corp.ambush_and_bluff",
  );
  const binding = bindNormalAdvanceChoice(
    input,
    f,
    pay ? "pay" : "decline",
    prior,
  );
  return [
    {
      commitmentVersion: "corp_ambush_commitment_v1",
      ambushId: prior
        ? prior.dedupeKey
        : `normal-advance:${f.target.instanceId}`,
      sourceDefinitionId: f.target.definitionId!,
      sourceInstanceId: f.target.instanceId,
      actionIds: [f.action.actionId],
      serverId: f.server.id,
      phase: "trigger",
      purposeCode: "resolve_current_advancement_bonus",
      assignedDomainPlanIds: ["corp.ambush_bluff"],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      plannedAtStateVersion: input.playerView.stateVersion,
      plannedAdvancementTarget:
        f.target.advancementCounters! + (pay ? f.reward.amount : 0),
      value: 100,
      evidenceCode: pay
        ? "corp_current_normal_advance_bonus"
        : "corp_current_normal_advance_decline_preserves_budget_or_has_no_marginal_value",
      normalAdvanceChoice: binding,
    },
  ];
}
