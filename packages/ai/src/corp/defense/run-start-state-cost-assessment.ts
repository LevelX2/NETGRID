import { assessCorpBoardProtectionDelta } from "./board-protection-delta";
import {
  maintenanceEntryRigBasis,
  type AiDecisionInput,
  type VisibleChoiceOption,
} from "@netgrid/shared";
import { sanitizeCorpRunStartOptionQuote } from "../../actions/corp-run-start-option-quote";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { sameStructure } from "./current-encounter-strength-quote";

/** Assessment service of corp.defend_servers. Payload transfer never reranks. */
export function assessRunStartStateCost(
  input: AiDecisionInput,
  option: VisibleChoiceOption,
): { known: true; gain: number } | { known: false; reason: string } {
  const choice = input.playerView.pendingChoice!;
  const q = sanitizeCorpRunStartOptionQuote(
    option,
    choice,
    input.side,
    input.playerView.stateVersion,
    (c) => c,
  );
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "rules_contract",
      removalCondition:
        "Supply the current choice/action/run/board-bound source-payment projection before Defense evaluates run-start strength.",
    });
  };
  if (
    !q ||
    q.actionId !== exactCurrentChoiceAction(input, choice)?.actionId ||
    q.runId !== input.playerView.run?.runId ||
    q.targetServerId !== input.playerView.run.attackedServerId
  )
    return fail();
  if (!q.complete) return { known: false, reason: q.reason };
  if (
    q.before.servers.length !== input.playerView.servers.length ||
    q.after.servers.length !== q.before.servers.length ||
    !sameStructure(
      maintenanceEntryRigBasis(q.before.runnerRig),
      maintenanceEntryRigBasis(input.playerView.opponent.rig ?? []),
    )
  )
    return fail();
  for (const before of q.before.servers) {
    const actual = input.playerView.servers.find((s) => s.id === before.id),
      after = q.after.servers.find((s) => s.id === before.id);
    if (!actual || !after) return fail();
    for (const zone of ["root", "ice"] as const) {
      if (
        before[zone].length !== actual[zone].length ||
        after[zone].length !== before[zone].length
      )
        return fail();
      for (let n = 0; n < before[zone].length; n++) {
        const a = actual[zone][n]!,
          b = before[zone][n]!,
          c = after[zone][n]!;
        if (
          a.instanceId !== b.instanceId ||
          b.instanceId !== c.instanceId ||
          a.definitionId !== b.definitionId ||
          b.definitionId !== c.definitionId ||
          a.rezzed !== b.rezzed ||
          a.maintenance !== b.maintenance ||
          a.strength !== b.strength ||
          (zone === "ice" &&
            !sameStructure(a.effectiveRunQuote, b.effectiveRunQuote))
        )
          return fail();
      }
    }
  }
  const source = q.after.servers
    .flatMap((s) => s.ice)
    .find((c) => c.instanceId === q.sourceCardInstanceId);
  if (
    source?.maintenance !== true ||
    source.definitionId !== q.sourceDefinitionId
  )
    return fail();
  return assessCorpBoardProtectionDelta(
    input,
    q.before,
    q.after,
    q.targetServerId,
  );
}
