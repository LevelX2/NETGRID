import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpCentralDefenseAllocation } from "../corp/defense/corp-central-defense-allocation";
import {
  evaluateCorpAllocation,
  type CorpAllocationEvaluator,
  type CorpAllocationInput,
  type CorpAllocationValues,
} from "./corp-allocation-evaluation";
import type {
  CorpProtectionOrderTrial,
  CorpProtectionOrders,
} from "./corp-protection-order";

export type OpeningTrial = Omit<CorpProtectionOrderTrial, "mode"> & {
  mode: "opening";
  evaluate: CorpAllocationEvaluator;
};

export type OpeningChoice = {
  trial: OpeningTrial;
  offers: CorpProtectionOrders["offers"];
  result?: { key: string; values: CorpAllocationValues };
};

// This is the existing funded opening exception, not a downgrade of P3.
// Both single-layer placements must work now and require the very same ICE.
// A second attempt remains possible, so a stopped first access is no guarantee.
export function discretionaryOpening(pair: CorpAllocationInput) {
  const { central: z, score: w, situation: s } = pair;
  const t = w.timing;
  if (
    z.threat !== "material" ||
    z.effect !== "satisfied" ||
    z.depth !== 0 ||
    z.multiaccess ||
    z.recentRunsOrAccesses !== 0 ||
    z.successfulTurns !== 0 ||
    !w.newFort ||
    w.closeout ||
    !t ||
    w.scoreCredits === null ||
    w.advanceClicks !== t.advancesRequired ||
    s.installRezOnlyCredits ||
    [z, w].some(
      (o) =>
        o.accessAfter.numerator !== 0 ||
        o.accessAfter.denominator <= 0 ||
        o.creditsLeft !== s.credits - o.installCredits - o.rezCredits ||
        o.clicksLeft !== s.clicks - o.installClicks,
    )
  )
    return false;
  const left = w.clicksLeft - t.agendaClicks;
  return (
    w.creditsLeft >=
      Math.max(w.reserveCredits, w.scoreCredits + t.agendaCredits) &&
    w.clicksLeft >= w.reserveClicks &&
    left >= 0 &&
    Math.min(left, t.maximumNow) + t.guaranteedNext >= t.advancesRequired
  );
}

export function compareOpening(
  input: AiDecisionInput,
  choice: OpeningChoice,
  allocation: CorpCentralDefenseAllocation | undefined,
  binding: {
    ice: string;
    centralAction: string;
    scoreAction: string;
    project: string;
    need: string;
    fort: string;
  },
) {
  const { trial, offers } = choice;
  if (
    trial.index !== input.actionNumber ||
    trial.decisionId !== input.decisionId ||
    trial.version !== input.playerView.stateVersion ||
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.pendingChoice
  )
    throw Error("corp_opening:trial_binding");
  if (
    allocation?.status !== "known" ||
    allocation.canonicalNearTieCandidateServerIds.length ||
    allocation.hqHold.status !== "ineligible" ||
    input.playerView.own.corpEndTurnCreditObligation?.creditsDue
  )
    return;
  const matches = offers.filter(
    ({ binding: b }) =>
      b.ice === binding.ice &&
      b.centralAction === binding.centralAction &&
      b.scoreAction === binding.scoreAction &&
      b.project === binding.project &&
      b.need === binding.need &&
      b.fort === binding.fort,
  );
  if (matches.length > 1) throw Error("corp_opening:ambiguous_pair");
  const pair = matches[0];
  if (
    !pair ||
    pair.input.central.fort !== allocation.selectedServerId ||
    !discretionaryOpening(pair.input)
  )
    return;
  const key = JSON.stringify([pair.binding, pair.input]);
  if (!choice.result)
    choice.result = {
      key,
      values: evaluateCorpAllocation(pair.input, trial.evaluate),
    };
  if (choice.result.key !== key) throw Error("corp_opening:changed_pair");
  const { values } = choice.result;
  return {
    kind:
      values.central > values.score ? ("generic" as const) : ("score" as const),
    reason: "opening_choice" as const,
    taskValues: values,
  };
}
