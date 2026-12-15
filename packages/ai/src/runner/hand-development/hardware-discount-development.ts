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
  return input.legalActions.flatMap((action) => {
    const quote = action.runnerInstallDiscountQuote;
    if (
      quote?.assumption !== "native_source_install_then_known_grip_hardware" ||
      !quote.complete
    )
      return [];
    const source = hand.find((c) => c.instanceId === action.source && c.known);
    if (!source?.definitionId) return [];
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
      return [];
    return [
      {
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
        value: 200 + (selected.savedCredits - quote.sourceCost.credits) * 50,
        evidenceCode:
          "runner_exact_hardware_discount_prefix_saves_credits_after_setup",
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}
