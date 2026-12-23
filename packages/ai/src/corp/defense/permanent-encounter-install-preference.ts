import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";
import type { currentDelayedSuccessChoice } from "./temporary-ice-choice";

type Choice = NonNullable<AiDecisionInput["playerView"]["pendingChoice"]>;
type Option = Choice["options"][number];
type Binding = NonNullable<ReturnType<typeof currentDelayedSuccessChoice>>;

/** Existing Defense continuation owns the selected option. Only exact
 * payable native direct-stop branches certify an optional paid installation.
 * Unknown encounters are not treated as stopped, free, or unbreakable. */
export function permanentEncounterInstallPreference(
  input: AiDecisionInput,
  action: LegalAction,
  choice: Choice,
  binding: Binding,
  options: readonly Option[],
): Option | null {
  const fail = () => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind each permanent delayed-success offer to the current native install, exact run, fort and immediate rez exchange.",
    );
  };
  const knownStops = options.flatMap((option) => {
    let q: Record<string, unknown>;
    try {
      q = JSON.parse(
        option.metadata?.permanentEncounterInstallQuoteJson ?? "null",
      );
    } catch {
      return fail();
    }
    const card = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === option.value,
    );
    if (
      !q ||
      q.stateVersion !== input.playerView.stateVersion ||
      q.runId !== input.playerView.run?.runId ||
      q.choiceId !== choice.choiceId ||
      q.actionId !== action.actionId ||
      q.optionId !== option.id ||
      q.sourceCardId !== binding.sourceCardId ||
      q.serverId !== binding.serverId ||
      q.cardId !== option.value ||
      !card?.known ||
      card.definitionId !== q.definitionId ||
      q.iceInstallIndex !== 0 ||
      q.installCredits !== option.metadata?.creditCost ||
      !Number.isSafeInteger(q.installCredits) ||
      (q.installCredits as number) < 0 ||
      !["unknown", "stops", "breakable"].includes(String(q.status))
    )
      return fail();
    if (q.status === "unknown") return [];
    if (
      !Number.isSafeInteger(q.rezCredits) ||
      (q.rezCredits as number) < 0 ||
      (q.installCredits as number) + (q.rezCredits as number) >
        input.playerView.own.credits
    )
      return fail();
    return q.status === "stops"
      ? [
          {
            option,
            total: (q.installCredits as number) + (q.rezCredits as number),
          },
        ]
      : [];
  });
  return (
    knownStops.sort(
      (a, b) => a.total - b.total || a.option.id.localeCompare(b.option.id),
    )[0]?.option ?? null
  );
}
