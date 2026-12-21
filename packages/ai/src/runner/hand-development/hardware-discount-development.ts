import type { AiDecisionInput } from "@netgrid/shared";
import { runnerPreparedCardNeed } from "./hand-development-evaluation";
import type { RunnerDevelopmentSignal } from "./development-types";
import { admittedInstallDiscountPreparation } from "./install-discount-development";

/** Hardware-receiver prefixes preserve the engine's exact payment and click owners.
 * The current route does not promise a later installation; it just establishes
 * enough useful receivers and real savings to justify the extra setup action. */
export function runnerHardwareDiscountDevelopments(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  if (
    input.side !== "runner" ||
    input.playerView.pendingChoice ||
    input.playerView.run
  )
    return [];
  const hand = input.playerView.own.gripOrHq;
  const useful = new Set(
    hand
      .filter(
        (card) =>
          card.known &&
          card.type === "hardware" &&
          ["acute", "useful_now"].includes(
            runnerPreparedCardNeed({ input }, card).currentNeed,
          ),
      )
      .map((card) => card.instanceId),
  );
  const bestBySource = new Map<
    string,
    {
      signal: RunnerDevelopmentSignal;
      remainingCredits: number;
      remainingClicks: number;
    }
  >();
  for (const action of input.legalActions) {
    const quote = action.runnerInstallDiscountQuote;
    if (
      quote?.assumption !== "native_source_install_then_known_grip_hardware" ||
      !quote.complete
    )
      continue;
    const source = hand.find((c) => c.instanceId === action.source && c.known);
    if (!source?.definitionId) continue;
    const selected = admittedInstallDiscountPreparation(input, action, useful);
    if (
      !selected ||
      new Set(
        selected.receivers.map(
          ({ cardId }) =>
            hand.find((c) => c.instanceId === cardId)?.definitionId,
        ),
      ).size < 2
    )
      continue;

    const value = 200 + (selected.savedCredits - quote.sourceCost.credits) * 50;
    const previous = bestBySource.get(source.instanceId);
    // Native payment variants compete for the same setup plan. Keep the
    // concrete offer that was actually quoted, not a merged action binding.
    if (
      previous &&
      (previous.signal.value > value ||
        (previous.signal.value === value &&
          (previous.remainingCredits > selected.creditsAfterPreparation ||
            (previous.remainingCredits === selected.creditsAfterPreparation &&
              previous.remainingClicks >= selected.clicksAfterPreparation))))
    )
      continue;

    bestBySource.set(source.instanceId, {
      remainingCredits: selected.creditsAfterPreparation,
      remainingClicks: selected.clicksAfterPreparation,
      signal: {
        developmentId: `hardware-discount-source:${source.instanceId}`,
        definitionId: source.definitionId,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "develop_productive_hardware_discount",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["install.card"],
        actionIds: [action.actionId],
        priorityClass: "P3",
        value,
        evidenceCode:
          "runner_exact_hardware_discount_prefix_saves_credits_after_setup",
      },
    });
  }
  return [...bestBySource.values()].map(({ signal }) => signal);
}
