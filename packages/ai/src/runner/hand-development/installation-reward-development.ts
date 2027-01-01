import {
  runnerDrawTaxCreditsRequired,
  visibleRunnerDrawTaxSourceCosts,
} from "@netgrid/engine";
import type {
  AiDecisionInput,
  LegalAction,
  RunnerInstallationRewardOption,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { currentRunnerInstallationRewardOptions } from "../../actions/runner-installation-reward-facts";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
import type { RunnerDevelopmentSignal } from "./development-types";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

function usefulReward(
  input: AiDecisionInput,
  o: RunnerInstallationRewardOption,
) {
  return (
    o.draw.projectedNetHandDelta > 0 &&
    runnerDrawTaxCreditsRequired(
      o.draw.projectedGrossDrawCount,
      visibleRunnerDrawTaxSourceCosts(input.playerView.servers),
    ) <= o.creditsAfterInstall &&
    o.handCountAfterInstall + o.draw.projectedNetHandDelta <=
      o.handLimitAfterInstall
  );
}

export function installationRewardEvaluation(
  input: AiDecisionInput,
  action: LegalAction | undefined,
  evaluation: RunnerHandDevelopmentEvaluation,
): RunnerHandDevelopmentEvaluation {
  const reward =
    evaluation.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(evaluation.definitionId)?.engine
          .runnerInstallationReward;
  if (!reward) return evaluation;
  if (
    action &&
    input.playerView.timingPoint === "runner_action.main" &&
    !input.playerView.run &&
    !input.playerView.pendingChoice &&
    !action.runnerInstallationRewardQuote
  )
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Supply the bound Engine installation-reward quote before valuing setup.",
    });
  const option =
    action &&
    currentRunnerInstallationRewardOptions(input, action).find((o) =>
      usefulReward(input, o),
    );
  const admitted =
    !!option &&
    evaluation.availability !== "missing_mu" &&
    (evaluation.persistentInstallEvaluation?.reservePenalty ?? 0) > -900;
  const value = admitted
    ? 560 +
      option.draw.projectedNetHandDelta * 30 -
      option.installCost.credits * 10
    : 0;
  return {
    ...evaluation,
    ...(admitted
      ? {
          installPreparation: {
            kind: "runner_installation_reward" as const,
            actionId: action!.actionId,
            receiverCardIds: [option.targetCardId],
            priorityClass: "P4" as const,
            value:
              option.draw.projectedNetHandDelta * 100 -
              ((evaluation.persistentInstallEvaluation?.installCost ?? 0) +
                option.installCost.credits) *
                10,
          },
        }
      : {}),
    currentNeed: admitted ? "useful_now" : "none",
    deferReason: admitted ? "none" : "no_current_need",
    priority: value,
    ...(evaluation.persistentInstallEvaluation
      ? {
          persistentInstallEvaluation: {
            ...evaluation.persistentInstallEvaluation,
            finalInstallFit: admitted ? value : -900,
            evidence: [
              ...evaluation.persistentInstallEvaluation.evidence,
              admitted
                ? "installation_reward_funded_receiver"
                : "installation_reward_no_funded_receiver",
            ],
          },
        }
      : {}),
    evidence: [
      ...evaluation.evidence,
      admitted
        ? "installation_reward_funded_receiver"
        : "installation_reward_no_funded_receiver",
    ],
  };
}

/** Execute the real funded receiver; the optional draw is evaluated anew at its boundary. */
export function installationRewardDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerDevelopmentSignal[] {
  return input.legalActions.flatMap((action) => {
    if (action.runnerInstallationRewardQuote?.mode !== "qualifying_install")
      return [];
    const option = currentRunnerInstallationRewardOptions(input, action).find(
      (o) => usefulReward(input, o),
    );
    const candidate = candidates.find((c) => c.actionId === action.actionId);
    if (!option || !candidate) return [];
    return [
      {
        developmentId: `installation-reward:${action.source}`,
        targetKind: "capability" as const,
        definitionId: option.rewardSourceDefinitionId,
        phase: "execute" as const,
        purposeCode: "first_reinstallation_funded_draw",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: [candidate.semanticActionType],
        actionIds: [action.actionId],
        priorityClass: "P4" as const,
        value:
          560 +
          option.draw.projectedNetHandDelta * 30 -
          option.installCost.credits * 10,
        evidenceCode: "installation_reward_current_funded_receiver",
      },
    ];
  });
}
