import {
  maintenanceEntryRigBasis,
  type AiDecisionInput,
  type VisibleChoiceOption,
} from "@netgrid/shared";
import { sanitizeCorpRunStartOptionQuote } from "../../actions/corp-run-start-option-quote";
import { currentRunStartIceMoveTarget } from "../../actions/run-start-ice-move-facts";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { sameStructure } from "./current-encounter-strength-quote";
import { assessCorpBoardProtectionDelta } from "./board-protection-delta";

/** Existing Defense owner; no option is selected in this fact/quote reader. */
export function assessRunStartMovement(
  input: AiDecisionInput,
  option: VisibleChoiceOption,
  reserve: number,
) {
  const choice = input.playerView.pendingChoice!;
  const q = sanitizeCorpRunStartOptionQuote(
    option,
    choice,
    input.side,
    input.playerView.stateVersion,
    (c) => c,
  );
  const move = currentRunStartIceMoveTarget(
    input.playerView.servers,
    input.playerView.run!.attackedServerId,
    option,
  );
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "rules_contract",
      removalCondition:
        "Supply the current choice/action/run/geometry-bound paid movement projection before Defense assesses it.",
    });
  };
  if (
    !q ||
    !q.movement ||
    q.corpCreditsAfter > input.playerView.own.credits ||
    input.playerView.own.credits - q.corpCreditsAfter > q.movement.creditCost ||
    !move ||
    !sameStructure(q.movement, move) ||
    q.actionId !== exactCurrentChoiceAction(input, choice)?.actionId ||
    q.runId !== input.playerView.run?.runId ||
    q.targetServerId !== input.playerView.run.attackedServerId
  )
    return fail();
  if (!q.complete) return { known: false as const, reason: q.reason };
  if (
    q.before.servers.length !== input.playerView.servers.length ||
    q.after.servers.length !== q.before.servers.length ||
    !sameStructure(
      maintenanceEntryRigBasis(q.before.runnerRig),
      maintenanceEntryRigBasis(input.playerView.opponent.rig ?? []),
    )
  )
    return fail();
  for (const b of q.before.servers) {
    const actual = input.playerView.servers.find((s) => s.id === b.id),
      a = q.after.servers.find((s) => s.id === b.id);
    if (!actual || !a) return fail();
    for (const zone of ["root", "ice"] as const) {
      if (b[zone].length !== actual[zone].length) return fail();
      for (let n = 0; n < b[zone].length; n++) {
        const x = actual[zone][n]!,
          y = b[zone][n]!;
        if (
          x.instanceId !== y.instanceId ||
          x.definitionId !== y.definitionId ||
          x.rezzed !== y.rezzed ||
          x.maintenance !== y.maintenance ||
          x.strength !== y.strength ||
          (zone === "ice" &&
            !sameStructure(x.effectiveRunQuote, y.effectiveRunQuote))
        )
          return fail();
      }
    }
  }
  if (q.corpCreditsAfter < reserve) return { known: true as const, gain: 0 };
  const assessment = assessCorpBoardProtectionDelta(
    input,
    q.before,
    q.after,
    q.targetServerId,
    move.exchangedIceInstanceId ? "swap_active_layers" : "whole_board",
  );
  return assessment.known
    ? {
        known: true as const,
        gain: Math.max(
          0,
          assessment.gain -
            (input.playerView.own.credits - q.corpCreditsAfter) * 250,
        ),
      }
    : assessment;
}
