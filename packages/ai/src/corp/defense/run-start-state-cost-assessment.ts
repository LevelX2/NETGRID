import {
  maintenanceEntryRigBasis,
  type AiDecisionInput,
  type VisibleChoiceOption,
} from "@netgrid/shared";
import { sanitizeCorpRunStartOptionQuote } from "../../actions/corp-run-start-option-quote";
import {
  assessCorpScoreProtection,
  compareExactProbabilities,
} from "../../runtime/corp-score-protection-assessment";
import { currentRunEncounterPath } from "../../run-analysis/current-run-path-context";
import { visibleRunnerRunOnlyCredits } from "../../run-analysis/visible-run-credit-budget";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { corpRedirectServerExposure } from "./server-exposure";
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
  let gain = 0;
  for (const before of q.before.servers) {
    const exposure = corpRedirectServerExposure(
      input,
      before.id,
      undefined,
      [],
    );
    if (exposure <= 0) continue;
    const after = q.after.servers.find((s) => s.id === before.id)!;
    // An unchanged unrelated fort has no protection delta, even if its next rez
    // is unknown. Every changed receiver still requires a complete assessment.
    if (
      before.id !== q.targetServerId &&
      sameStructure(before, after) &&
      sameStructure(q.before.runnerRig, q.after.runnerRig)
    )
      continue;
    if (before.ice.some((c) => c.rezzed !== true))
      return { known: false, reason: "future_rez_unresolved" };
    const assess = (board: typeof q.before, fort: typeof before) =>
      assessCorpScoreProtection({
        serverIce:
          before.id === q.targetServerId
            ? currentRunEncounterPath(
                input,
                fort.id,
                fort.ice,
                fort.ice.length - 1,
              )
            : fort.ice,
        serverRoot: fort.root,
        runnerRig: board.runnerRig,
        runnerCredits: input.playerView.opponent.credits,
        runnerRunOnlyCredits:
          before.id === q.targetServerId
            ? visibleRunnerRunOnlyCredits(input.playerView.run)
            : 0,
        runnerPreparationCreditClicks: 0,
        maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      });
    const a = assess(q.before, before),
      b = assess(q.after, after);
    if (a.knowledge !== "known" || b.knowledge !== "known")
      return {
        known: false,
        reason:
          a.knowledge === "unknown"
            ? a.unknownReason
            : b.knowledge === "unknown"
              ? b.unknownReason
              : "unresolved_path",
      };
    const comparison = compareExactProbabilities(
      b.runnerAccessSuccessProbability,
      a.runnerAccessSuccessProbability,
    );
    if (comparison === undefined) return fail();
    if (comparison > 0) return { known: true, gain: 0 };
    if (comparison < 0) gain += exposure * 100000;
    else if (a.runnerAccessSuccessProbability.numerator > 0) {
      const tax =
        a.runnerCreditsRemainingOnBestAccessPath -
        b.runnerCreditsRemainingOnBestAccessPath;
      gain += exposure * tax * 8;
    }
  }
  return { known: true, gain: Math.max(0, gain) };
}
