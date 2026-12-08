import type {
  AiDecisionInput,
  CorpArchivesRecyclingBudget,
} from "@netgrid/shared";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";
import { currentCorpHandArchiveChoiceFacts } from "./hand-archive-choice-facts";
import { unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";

/** Conditional normal-repair/basic-income route, with every required recycle funded. */
export function corpArchivesRecyclingFeasibility(
  f: CorpArchivesRecyclingBudget,
) {
  if (f.rdCount < f.drawsBeforeActionWindow)
    return { needed: 0, feasible: false };
  const needed = Math.max(
    0,
    f.mandatoryDrawCount - (f.rdCount - f.netDrawsBeforeActionWindow),
  );
  if (needed === 0)
    return {
      needed,
      feasible:
        f.generalCredits >= f.creditsDue ||
        (f.basicCreditGain > 0 &&
          Math.ceil((f.creditsDue - f.generalCredits) / f.basicCreditGain) <=
            f.availableActions),
    };
  const feasible =
    f.archiveTargetCount >= needed &&
    f.sources.some((s) => {
      const credits =
        s.restoration.credits + needed * s.activation.credits + f.creditsDue;
      const deficit = Math.max(0, credits - f.generalCredits);
      const incomeActions =
        deficit === 0
          ? 0
          : f.basicCreditGain > 0
            ? Math.ceil(deficit / f.basicCreditGain)
            : Infinity;
      return (
        s.restoration.clicks + needed * s.activation.clicks + incomeActions <=
        f.availableActions
      );
    });
  return { needed, feasible };
}

/** One policy in the existing Hand owner; the resolver only transfers its binding. */
export function assessCorpAccessRecovery(
  input: AiDecisionInput,
  facts: ReturnType<typeof currentCorpHandArchiveChoiceFacts>,
  keep: DiscardKeepScorer,
): "recover" | "pass" {
  const q = facts.recoveryQuote;
  if (facts.mode !== "access_recovery" || !q)
    throw Error("corp_access_recovery_assessment_unbound");
  if (!q.complete || q.after.handSize > q.after.maximumHandSize) return "pass";
  const before = corpArchivesRecyclingFeasibility(q.before),
    after = corpArchivesRecyclingFeasibility(q.after);
  if (before.feasible && !after.feasible) return "pass";
  const value = keep(input, facts.cards[0]!.card).total;
  if (!Number.isFinite(value))
    throw unresolvedChoiceFailure(
      input,
      input.legalActions.find((a) => a.actionId === q.actionId)!,
      "Require the Hand owner's finite value for the exact recovered card.",
    );
  // Same hand-value scale for every source and price; no card identity rule.
  return value > q.creditCost * 10 ? "recover" : "pass";
}
