import { actionClickCost, actionCreditCost } from "./action-cost";
import { visibleInstalledRoot } from "./visible-server-cards";
import type { AiDecisionInput } from "@netgrid/shared";

import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { visibleIcePathTraceContext } from "../run-analysis/trace-rules-profile-planning";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../visible-run-analysis";

const PAY_REZ_COST_TO_TRASH_REZZED_ICE = "pay_rez_cost_to_trash_rezzed_ice";
const TRASH_UNREZZED_ICE = "trash_unrezzed_ice";
const CORP_CHOICE_REZ_OR_TRASH_ICE = "corp_choice_rez_or_trash_ice";
const TRASH_UNREZZED_ICE_ABILITY_KEY = "abilities_on_play_trash_unrezzed_ice";
const ROUTE_OPENING_PAYOFF_FLOOR = 120;

export type RunnerTargetedIceTrashState =
  | "rezzed"
  | "unrezzed"
  | "rez_or_trash"
  | "temporarily_derez_title";

export type RunnerTargetedIceTrashCommitment = {
  kind: "targeted_ice_trash";
  sourceActionId: string;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  plannedAtStateVersion: number;
  ownerModuleId: "runner.pressure_central" | "runner.contest_remote";
  ownerDedupeKey: string;
  serverId: string;
  targetIceInstanceId: string;
  targetIcePosition: number;
  targetIceState: RunnerTargetedIceTrashState;
  targetRezCost: number;
  evidenceCodes: string[];
};

export type RunnerTargetedIceTrashChoiceContinuation =
  RunnerTargetedIceTrashCommitment & {
    family: "runner_targeted_ice_trash";
    selectedActionId: string;
    selectedAtStateVersion: number;
    engineContinuationAtStateVersion?: number;
  };

export type RunnerTargetedIceTrashPlanTarget = {
  ownerModuleId: RunnerTargetedIceTrashCommitment["ownerModuleId"];
  ownerDedupeKey: string;
  serverId: string;
  payoffValue: number;
  knownAgendaThreat?: boolean;
};

type RunnerTargetedIceTrashRoute = {
  commitment: RunnerTargetedIceTrashCommitment;
  score: number;
};

export function runnerActionRequiresTargetedIceTrashPlan(
  candidate: ActionSemanticCandidate,
): boolean {
  return runnerTargetedIceTrashState(candidate) !== undefined;
}

export function runnerTargetedIceTrashState(
  candidate: ActionSemanticCandidate,
): RunnerTargetedIceTrashState | undefined {
  if (
    candidate.actorSide !== "runner" ||
    candidate.semanticActionType !== "play.runner_event"
  ) {
    return undefined;
  }
  const targets = new Set(candidate.effectTargets ?? []);
  if (
    targets.has("temporarily_derez_rezzed_ice_by_title") ||
    candidate.abilityKey === "temporarily_derez_rezzed_ice_by_title"
  )
    return "temporarily_derez_title";
  if (targets.has(PAY_REZ_COST_TO_TRASH_REZZED_ICE)) return "rezzed";
  if (targets.has(CORP_CHOICE_REZ_OR_TRASH_ICE)) return "rez_or_trash";
  if (
    targets.has(TRASH_UNREZZED_ICE) ||
    candidate.abilityKey === TRASH_UNREZZED_ICE_ABILITY_KEY ||
    candidate.targetContext?.targetProfileMatches.some(
      (match) =>
        match.targetProfileId === "use_target:installed_ice:unrezzed_ice_trash",
    )
  ) {
    return "unrezzed";
  }
  return undefined;
}

/**
 * Values a zero-credit targeted ICE removal when deleting one hidden layer
 * leaves an entirely visible route that the current rig can actually reach.
 * The helper does not guess the hidden ICE or create a run action; it only
 * restores the material preparation floor that the unknown layer suppressed
 * in the ordinary run quote.
 */
export function runnerUnrezzedIceTrashRouteOpeningPayoff(
  input: AiDecisionInput,
  serverId: string,
): number {
  if (input.side !== "runner") return 0;
  const server = input.playerView.servers.find(
    (candidateServer) => candidateServer.id === serverId,
  );
  if (!server || server.ice.every((ice) => ice.rezzed === true)) return 0;
  const rig = input.playerView.own.rig ?? [];
  const creditBudget = runnerRunPathCreditBudgetWithVisiblePools(
    input.playerView.own.credits,
    rig,
  );
  const opensReachableRoute = server.ice.some((ice, targetPosition) => {
    if (ice.rezzed === true) return false;
    const remainingIce = server.ice.filter(
      (_candidateIce, position) => position !== targetPosition,
    );
    if (
      remainingIce.some(
        (remaining) => remaining.known === false || remaining.rezzed !== true,
      )
    ) {
      return false;
    }
    const remainingPath = assessKnownRezzedIcePath(
      remainingIce,
      rig,
      creditBudget,
      visibleInstalledRoot(server),
      input.playerView.opponent.credits,
      targetedIceTrashTraceContext(input),
    );
    return (
      remainingPath.canReachAccess &&
      (remainingPath.unavoidableVisibleIceHazardCount ?? 0) === 0
    );
  });
  return opensReachableRoute ? ROUTE_OPENING_PAYOFF_FLOOR : 0;
}

export function runnerTargetedIceTrashPlanCommitment(params: {
  input: AiDecisionInput;
  candidate: ActionSemanticCandidate;
  planTargets: readonly RunnerTargetedIceTrashPlanTarget[];
}): RunnerTargetedIceTrashCommitment | undefined {
  const { input, candidate } = params;
  const targetIceState = runnerTargetedIceTrashState(candidate);
  if (
    input.side !== "runner" ||
    !runnerActionRequiresTargetedIceTrashPlan(candidate) ||
    !candidate.sourceCardInstanceId ||
    !candidate.sourceDefinitionId ||
    targetIceState === undefined
  ) {
    return undefined;
  }
  const routes = params.planTargets.flatMap<RunnerTargetedIceTrashRoute>(
    (target): RunnerTargetedIceTrashRoute[] => {
      if (target.payoffValue <= 0) return [];
      const server = input.playerView.servers.find(
        (candidateServer) => candidateServer.id === target.serverId,
      );
      if (!server || server.ice.length === 0) return [];
      if (
        target.ownerModuleId === "runner.contest_remote" &&
        target.knownAgendaThreat !== true &&
        server.root.length === 0
      ) {
        return [];
      }
      if (targetIceState === "unrezzed" || targetIceState === "rez_or_trash") {
        return server.ice.flatMap((ice, targetIcePosition) => {
          if (ice.rezzed === true) return [];
          const remainingUnrezzedCount = server.ice.filter(
            (candidateIce, index) =>
              index !== targetIcePosition && candidateIce.rezzed !== true,
          ).length;
          const corpCreditPressureValue =
            targetIceState === "rez_or_trash"
              ? Math.max(0, 5 - input.playerView.opponent.credits) * 20
              : 0;
          const routeNetValue =
            target.payoffValue +
            corpCreditPressureValue -
            remainingUnrezzedCount * 25;
          if (routeNetValue <= 0) return [];
          return [
            {
              commitment: {
                kind: "targeted_ice_trash" as const,
                sourceActionId: candidate.actionId,
                sourceCardInstanceId: candidate.sourceCardInstanceId!,
                sourceDefinitionId: candidate.sourceDefinitionId!,
                plannedAtStateVersion: input.playerView.stateVersion,
                ownerModuleId: target.ownerModuleId,
                ownerDedupeKey: target.ownerDedupeKey,
                serverId: target.serverId,
                targetIceInstanceId: ice.instanceId,
                targetIcePosition,
                targetIceState,
                targetRezCost: 0,
                evidenceCodes: [
                  "runner_targeted_ice_trash_preflight:complete",
                  `runner_targeted_ice_trash_owner:${target.ownerModuleId}`,
                  `runner_targeted_ice_trash_server:${target.serverId}`,
                  `runner_targeted_ice_trash_position:${targetIcePosition}`,
                  `runner_targeted_ice_trash_state:${targetIceState}`,
                  ...(targetIceState === "rez_or_trash"
                    ? [
                        `runner_targeted_ice_trash_corp_credits:${input.playerView.opponent.credits}`,
                        `runner_targeted_ice_trash_corp_credit_pressure_value:${corpCreditPressureValue}`,
                      ]
                    : []),
                  `runner_targeted_ice_trash_remaining_unrezzed:${remainingUnrezzedCount}`,
                  `runner_targeted_ice_trash_route_net_value:${routeNetValue}`,
                ],
              },
              score: routeNetValue + targetIcePosition,
            },
          ];
        });
      }
      const pricedRoutes =
        targetIceState === "temporarily_derez_title"
          ? runnerTemporarilyDerezNamedIcePathQuote(input, candidate, server.id)
          : runnerRezzedIceTrashPathQuotes(input, server.id);
      return pricedRoutes.flatMap((quote) => {
        const {
          targetRezCost,
          originalPathProvenBlocked,
          guaranteedVisibleBreakSavings,
          remainingPathCost,
        } = quote;
        const routeNetValue =
          target.payoffValue -
          ((targetRezCost as number) + remainingPathCost) * 10;
        if (routeNetValue <= 0) return [];
        return [
          {
            commitment: {
              kind: "targeted_ice_trash" as const,
              sourceActionId: candidate.actionId,
              sourceCardInstanceId: candidate.sourceCardInstanceId!,
              sourceDefinitionId: candidate.sourceDefinitionId!,
              plannedAtStateVersion: input.playerView.stateVersion,
              ownerModuleId: target.ownerModuleId,
              ownerDedupeKey: target.ownerDedupeKey,
              serverId: target.serverId,
              targetIceInstanceId: quote.targetIceInstanceId,
              targetIcePosition: quote.targetIcePosition,
              targetIceState,
              targetRezCost: targetRezCost as number,
              evidenceCodes: [
                "runner_targeted_ice_trash_preflight:complete",
                `runner_targeted_ice_trash_owner:${target.ownerModuleId}`,
                `runner_targeted_ice_trash_server:${target.serverId}`,
                `runner_targeted_ice_trash_target:${quote.targetIceInstanceId}`,
                `runner_targeted_ice_trash_rez_cost:${targetRezCost}`,
                `runner_targeted_ice_trash_original_path_blocked:${originalPathProvenBlocked}`,
                `runner_targeted_ice_trash_guaranteed_savings:${guaranteedVisibleBreakSavings}`,
                `runner_targeted_ice_trash_remaining_path_cost:${remainingPathCost}`,
                `runner_targeted_ice_trash_route_net_value:${routeNetValue}`,
              ],
            },
            score: routeNetValue - quote.remainingIceCount,
          },
        ];
      });
    },
  );
  return routes.sort(
    (left, right) =>
      right.score - left.score ||
      left.commitment.ownerModuleId.localeCompare(
        right.commitment.ownerModuleId,
      ) ||
      left.commitment.ownerDedupeKey.localeCompare(
        right.commitment.ownerDedupeKey,
      ) ||
      left.commitment.serverId.localeCompare(right.commitment.serverId) ||
      left.commitment.targetIceInstanceId.localeCompare(
        right.commitment.targetIceInstanceId,
      ),
  )[0]?.commitment;
}

/** Shared priced path facts for a current removal or an unfulfilled HQ prerequisite.
 * No prospective LegalAction or continuation is created before the HQ observation.
 */
export function runnerRezzedIceTrashPathQuotes(
  input: AiDecisionInput,
  serverId: string,
) {
  const server = input.playerView.servers.find((s) => s.id === serverId);
  if (
    !server ||
    !server.ice.every((ice) => ice.known !== false && ice.rezzed === true)
  )
    return [];
  const rig = input.playerView.own.rig ?? [];
  const originalPath = assessKnownRezzedIcePath(
    server.ice,
    rig,
    runnerRunPathCreditBudgetWithVisiblePools(
      input.playerView.own.credits,
      rig,
    ),
    visibleInstalledRoot(server),
    input.playerView.opponent.credits,
    targetedIceTrashTraceContext(input),
  );
  return server.ice.flatMap((ice, targetIcePosition) => {
    const targetRezCost = ice.rezCost;
    if (
      !Number.isSafeInteger(targetRezCost) ||
      targetRezCost === undefined ||
      targetRezCost < 0 ||
      targetRezCost > input.playerView.own.credits
    )
      return [];
    const remainingIce = server.ice.filter(
      (c) => c.instanceId !== ice.instanceId,
    );
    const remainingPath = assessKnownRezzedIcePath(
      remainingIce,
      rig,
      runnerRunPathCreditBudgetWithVisiblePools(
        input.playerView.own.credits - targetRezCost,
        rig,
      ),
      visibleInstalledRoot(server),
      input.playerView.opponent.credits,
      targetedIceTrashTraceContext(input),
    );
    if (
      !remainingPath.canReachAccess ||
      (remainingPath.unavoidableVisibleIceHazardCount ?? 0) > 0
    )
      return [];
    const originalPathProvenBlocked = !originalPath.canReachAccess;
    const guaranteedVisibleBreakSavings = Math.max(
      0,
      (originalPath.visibleBreakCost ?? 0) -
        (remainingPath.visibleBreakCost ?? 0),
    );
    if (
      !originalPathProvenBlocked &&
      guaranteedVisibleBreakSavings <= targetRezCost
    )
      return [];
    return [
      {
        targetIceInstanceId: ice.instanceId,
        targetIcePosition,
        targetRezCost,
        originalPathProvenBlocked,
        guaranteedVisibleBreakSavings,
        remainingPathCost: Math.max(0, remainingPath.visibleBreakCost ?? 0),
        remainingIceCount: remainingIce.length,
      },
    ];
  });
}

/**
 * A temporary title-wide derez must pay for its exact offered action and
 * convert on this turn. It is not permanent removal or a guaranteed future
 * Corp rez choice. Both the targeted ICE and the other currently rezzed
 * copies in the route are public.
 */
function runnerTemporarilyDerezNamedIcePathQuote(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string,
) {
  const view = input.playerView;
  const action = input.legalActions.find(
    ({ actionId }) => actionId === candidate.actionId,
  );
  const targetId = action?.payload?.targetCardId;
  const selected = view.servers
    .flatMap(({ ice }) => ice)
    .find(({ instanceId }) => instanceId === targetId);
  const server = view.servers.find(({ id }) => id === serverId);
  if (
    !action ||
    !server ||
    typeof targetId !== "string" ||
    !selected?.known ||
    !selected.rezzed ||
    !selected.title ||
    selected.definitionId !== action.payload?.targetCardDefinitionId ||
    action.expiresAtStateVersion !== view.stateVersion
  )
    return [];
  const ownCredits = view.own.credits;
  const exactCost = actionCreditCost(action);
  const clickCost = actionClickCost(action);
  if (ownCredits < exactCost || clickCost >= view.own.clicks) return [];
  if (
    !input.legalActions.some(
      (a) =>
        a.type === "start_run" &&
        a.payload?.serverId === serverId &&
        clickCost + actionClickCost(a) <= view.own.clicks,
    )
  )
    return [];
  const currentIce = server.ice.filter((ice) => !ice.temporaryTurnRezLocked);
  const sameTitle = currentIce.filter(
    (c) => c.known && c.rezzed && c.title === selected.title,
  );
  if (sameTitle.length === 0) return [];
  const remainingIce = currentIce.filter((c) => !sameTitle.includes(c));
  // Do not assume an unidentified or ordinarily rezzable blocker will stay
  // inactive after the prep. Forecast only a fully witnessed route.
  if (remainingIce.some((c) => !c.known || !c.rezzed)) return [];
  const rig = view.own.rig ?? [];
  const trace = targetedIceTrashTraceContext(input);
  const assess = (ice: typeof currentIce, credits: number) =>
    assessKnownRezzedIcePath(
      ice,
      rig,
      runnerRunPathCreditBudgetWithVisiblePools(credits, rig),
      visibleInstalledRoot(server),
      view.opponent.credits,
      trace,
    );
  const remaining = assess(remainingIce, ownCredits - exactCost);
  if (
    !remaining.canReachAccess ||
    (remaining.unavoidableVisibleIceHazardCount ?? 0) > 0
  )
    return [];
  const before = assess(currentIce, ownCredits);
  const guaranteedVisibleBreakSavings = Math.max(
    0,
    (before.visibleBreakCost ?? 0) - (remaining.visibleBreakCost ?? 0),
  );
  if (before.canReachAccess && guaranteedVisibleBreakSavings <= exactCost)
    return [];
  const representative = sameTitle[0]!;
  return [
    {
      targetIceInstanceId: representative.instanceId,
      targetIcePosition: server.ice.indexOf(representative),
      targetRezCost: exactCost,
      originalPathProvenBlocked: !before.canReachAccess,
      guaranteedVisibleBreakSavings,
      remainingPathCost: remaining.visibleBreakCost ?? 0,
      remainingIceCount: remainingIce.length,
    },
  ];
}

function targetedIceTrashTraceContext(input: AiDecisionInput) {
  const support = input.playerView.own.runnerTraceSupportQuote;
  return {
    ...visibleIcePathTraceContext(input),
    ...(support ? { runnerTraceSupportQuote: support } : {}),
  };
}
