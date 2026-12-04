import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { PlanActionDisposition } from "../../plans/plan-scheduler";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import {
  centralMultiaccessRunProfile,
  currentCentralMultiaccessRepairFacts,
} from "../../actions/central-multiaccess-repair-facts";
import type { RunnerDevelopmentSignal } from "./development-types";

export function runnerCentralMultiaccessRepairDevelopments(
  input: AiDecisionInput,
  targets: readonly RunnerRunTargetEvaluation[],
  economy: RunnerEconomyPosture,
): RunnerDevelopmentSignal[] {
  const routes = input.legalActions
    .flatMap((action) => {
      const facts = currentCentralMultiaccessRepairFacts(input, action);
      return facts ? [{ action, facts }] : [];
    })
    .sort(
      (a, b) =>
        a.facts.cost.credits - b.facts.cost.credits ||
        a.action.actionId.localeCompare(b.action.actionId),
    );
  return routes
    .filter(
      (route, i) =>
        routes.findIndex(
          (other) =>
            other.facts.sourceCardInstanceId ===
            route.facts.sourceCardInstanceId,
        ) === i,
    )
    .flatMap(({ action, facts }) => {
      if (
        input.playerView.own.clicks <
          facts.cost.clicks + facts.profile.clicks ||
        input.playerView.own.tags > 0
      )
        return [];
      // An already active equivalent source is usable without another repair.
      if (
        input.playerView.own.rig?.some(
          (card) =>
            !card.maintenance &&
            card.rezzed !== false &&
            centralMultiaccessRunProfile(card.definitionId)?.accessCount ===
              facts.profile.accessCount,
        )
      )
        return [];
      const consumers = targets
        .flatMap((target) => {
          const current = input.legalActions.find(
            (a) => a.actionId === target.actionId,
          );
          if (
            !current ||
            current.type !== "start_run" ||
            !facts.profile.allowedServers.includes(
              target.targetServerId as "hq" | "rd",
            ) ||
            target.accessServerId !== target.targetServerId ||
            target.pathPassability !== "reachable" ||
            target.runCommitment !== "full_path" ||
            target.unknownUnrezzedIceCount ||
            target.multiaccessAvailable ||
            !["run_now", "run_if_free"].includes(target.recommendation) ||
            target.score <= 0 ||
            target.fundingNeed.routeFundingGap > 0 ||
            target.fundingNeed.postRunFloorGap > 0 ||
            target.creditsAfterRun -
              facts.cost.credits -
              facts.profile.credits <
              economy.minimumCreditFloor
          )
            return [];
          const stored =
            target.targetServerId === "hq"
              ? input.playerView.opponent.handCount
              : input.playerView.opponent.deckCount;
          const accesses = Math.min(stored, facts.profile.accessCount);
          if (accesses < 2) return [];
          // One explicitly bounded follow-up: compare stored accesses per action
          // with the current ordinary run, without projecting later draws/steals.
          return [
            {
              target,
              accesses,
              value:
                (target.score * accesses) /
                (facts.cost.clicks + facts.profile.clicks),
            },
          ];
        })
        .sort(
          (a, b) =>
            b.value - a.value ||
            a.target.targetServerId.localeCompare(b.target.targetServerId),
        );
      const consumer = consumers[0];
      if (!consumer) return [];
      return [
        {
          developmentId: `central_multiaccess_repair:${facts.sourceCardInstanceId}`,
          definitionId: facts.sourceDefinitionId,
          phase: "execute",
          purposeCode: "restore_funded_central_multiaccess",
          assignedDomainPlanIds: [],
          duplicateAlreadyInstalled: false,
          affordableOrSupportable: true,
          semanticActionTypes: ["card_state.repair"],
          actionIds: [action.actionId],
          priorityClass: "P4",
          value: consumer.value,
          evidenceCode:
            "runner_central_multiaccess_repair_has_current_funded_consumer",
          evidenceCodes: [
            `runner_central_multiaccess_repair_target:${consumer.target.targetServerId}`,
            `runner_central_multiaccess_repair_accesses:${consumer.accesses}`,
            "runner_central_multiaccess_followup_requires_fresh_engine_offer",
          ],
        } satisfies RunnerDevelopmentSignal,
      ];
    });
}

export function runnerCentralMultiaccessRepairDispositions(params: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  boundActionIds: ReadonlySet<string>;
  existingDispositions: readonly PlanActionDisposition[];
}): PlanActionDisposition[] {
  return params.candidates.flatMap((candidate) => {
    const action = params.input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    if (
      !action ||
      !currentCentralMultiaccessRepairFacts(params.input, action) ||
      params.boundActionIds.has(candidate.actionId) ||
      params.existingDispositions.some((d) => d.actionId === candidate.actionId)
    )
      return [];
    return [
      {
        actionId: candidate.actionId,
        ownerModuleId: "runner.develop_board_and_hand",
        disposition: "explicitly_nonproductive",
        evidenceCode:
          "runner_central_multiaccess_repair_has_no_selected_funded_consumer",
      },
    ];
  });
}
