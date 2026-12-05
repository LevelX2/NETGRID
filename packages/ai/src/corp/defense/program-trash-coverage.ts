import { sanitizeRunnerProgramTrashQuote } from "../../actions/runner-program-trash-quote";
import { visibleIcePathTraceContext } from "../../run-analysis/trace-rules-profile-planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

export type CoverageLoss =
  | { status: "unknown"; reason: "unproven_runner_visibility" }
  | {
      status: "complete";
      lostAffordableIce: number;
      additionalCredits: number;
    };

/** Compare current visible responses, not future draws or a guaranteed whole-run result. */
export function programTrashCoverageLosses(
  input: AiDecisionInput,
  targets: readonly VisibleCard[],
): Map<string, CoverageLoss> {
  const rig = input.playerView.opponent.rig ?? [];
  const losses = new Map<string, CoverageLoss>(
    targets.map((card) => [
      card.instanceId,
      {
        status: "complete",
        lostAffordableIce: 0,
        additionalCredits: 0,
      },
    ]),
  );
  const applicable = input.playerView.servers.flatMap((server) =>
    server.ice
      .filter((ice) => ice.known && ice.rezzed === true)
      .map((ice) => ({ server, ice })),
  );
  if (!applicable.length) return losses;
  const projections = new Map(
    targets.map((target) => {
      const choice = input.playerView.pendingChoice;
      const option = choice?.options.find(
        (o) => o.value === target.instanceId && o.selectable !== false,
      );
      if (!choice || !option?.runnerProgramTrashQuote)
        throw missingProjection(input);
      const quote = sanitizeRunnerProgramTrashQuote(
        option.runnerProgramTrashQuote,
        {
          side: input.side,
          stateVersion: input.playerView.stateVersion,
          choice,
          optionId: option.id,
          target: target.instanceId,
        },
        (card) => card,
      )!;
      if (quote.status === "complete") {
        if (
          quote.runnerRig.some(
            (card) =>
              !rig.some(
                (before) =>
                  before.instanceId === card.instanceId &&
                  before.definitionId === card.definitionId,
              ),
          ) ||
          quote.servers.length !== input.playerView.servers.length ||
          quote.servers.some(
            (s) =>
              !input.playerView.servers.some((before) => before.id === s.id),
          )
        )
          throw missingProjection(input);
        const afterIce = quote.servers.flatMap((s) =>
          s.ice.map((ice) => ({ serverId: s.id, ice })),
        );
        if (
          afterIce.length !== applicable.length ||
          applicable.some(
            ({ server, ice }) =>
              !afterIce.some(
                (after) =>
                  after.serverId === server.id &&
                  after.ice.instanceId === ice.instanceId &&
                  after.ice.definitionId === ice.definitionId,
              ),
          )
        )
          throw missingProjection(input);
      } else
        losses.set(target.instanceId, {
          status: "unknown",
          reason: quote.reason,
        });
      return [target.instanceId, quote] as const;
    }),
  );
  for (const server of input.playerView.servers) {
    for (const ice of server.ice) {
      if (!ice.known || ice.rezzed !== true) continue;
      const quote = ice.effectiveRunQuote;
      if (
        !quote ||
        quote.iceInstanceId !== ice.instanceId ||
        quote.iceDefinitionId !== ice.definitionId
      ) {
        throw new PlanResolutionFailure("missing_action_semantics", {
          side: input.side,
          stateVersion: input.playerView.stateVersion,
          timingPoint: input.playerView.timingPoint,
          legalActionTypes: input.legalActions.map((a) => a.type),
          unresolvedActionIds: input.legalActions.map((a) => a.actionId),
          owner: "rules_contract",
          removalCondition:
            "Program-trash coverage requires the exact Engine run quote of each known rezzed ICE.",
        });
      }
      const assess = (
        candidateIce: VisibleCard,
        remaining: VisibleCard[],
        root: VisibleCard[],
      ) =>
        assessKnownRezzedIcePath(
          [candidateIce],
          remaining,
          runnerRunPathCreditBudgetWithVisiblePools(
            input.playerView.opponent.credits,
            remaining,
          ),
          root,
          input.playerView.own.credits,
          {
            targetServerId: server.id,
            ...visibleIcePathTraceContext(input),
          },
        );
      const before = assess(ice, rig, server.root);
      // Conditional/special routes do not prove a coverage loss. Never promote
      // an already blocked ICE merely because another breaker was removed.
      if (
        !before.canReachAccess ||
        before.hasBypassOrSpecialAccessPlan ||
        before.conditionalAccessReasons?.length ||
        before.conditionalRiskReasons?.length
      )
        continue;
      for (const target of targets) {
        const projection = projections.get(target.instanceId)!;
        if (projection.status !== "complete") continue;
        const projectedServer = projection.servers.find(
          (s) => s.id === server.id,
        )!;
        const projectedIce = projectedServer.ice.find(
          (c) => c.instanceId === ice.instanceId,
        )!;
        const after = assess(
          projectedIce,
          projection.runnerRig,
          projectedServer.root,
        );
        if (
          after.hasBypassOrSpecialAccessPlan ||
          after.conditionalAccessReasons?.length ||
          after.conditionalRiskReasons?.length
        )
          continue;
        const loss = losses.get(target.instanceId)!;
        if (loss.status !== "complete") continue;
        if (!after.canReachAccess) loss.lostAffordableIce++;
        else
          loss.additionalCredits += Math.max(
            0,
            before.creditsAfterPath - after.creditsAfterPath,
          );
      }
    }
  }
  return losses;
}

function missingProjection(input: AiDecisionInput): PlanResolutionFailure {
  return new PlanResolutionFailure("missing_action_semantics", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((a) => a.type),
    unresolvedActionIds: input.legalActions.map((a) => a.actionId),
    owner: "rules_contract",
    removalCondition:
      "Bind complete Engine board quotes after each candidate program removal to the current choice, option and version.",
  });
}
