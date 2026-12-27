import type { AiDecisionInput } from "@netgrid/shared";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import { runnerCandidateSourceDefinitionId } from "../../runtime/runner-action-source-facts";
import { runnerCandidateIsOneShotSearch } from "../../runtime/runner-development-action-facts";
import type { HandLimitAccess } from "../../first-blood-hand-limit";
import { runnerUnrepresentedStackDefinitions } from "./stack-supply";

export type HandLimitProbe = {
  read(input: AiDecisionInput): HandLimitAccess;
  observations: ReturnType<typeof inspectHandLimitAccess>[];
};

// Development's read-only acquisition question. Record actual offers separately
// from static reachability. Never turn a possible top card into a planned step.
export function inspectHandLimitAccess(
  context: PlanSchedulerContext,
  access: HandLimitAccess,
) {
  const { input, actionCandidates } = context;
  const own = input.playerView.own;
  const missing = runnerUnrepresentedStackDefinitions(input);
  if (!missing) throw Error("runner_hand_limit:missing_inventory");
  const offers = actionCandidates.flatMap((candidate) => {
    const kind =
      candidate.semanticActionType === "search.filtered_stack_to_grip"
        ? ("selection" as const)
        : runnerCandidateIsOneShotSearch(candidate)
          ? ("search" as const)
          : undefined;
    if (!kind) return [];
    const source = runnerCandidateSourceDefinitionId(input, candidate);
    const disposition = context.actionDispositions?.find(
      (d) => d.actionId === candidate.actionId,
    );
    return [
      {
        kind,
        source,
        actionId: candidate.actionId,
        disposition: disposition?.evidenceCode,
      },
    ];
  });
  return {
    stateVersion: input.playerView.stateVersion,
    access,
    current: access.map((link) => ({
      searchId: link.searchId,
      searchInGrip: own.gripOrHq.some((c) => c.definitionId === link.searchId),
      possibleUnrepresentedSearch: missing.includes(link.searchId),
      offers: offers.filter((o) =>
        o.kind === "selection"
          ? link.selectors.some((s) => s.cardId === o.source)
          : link.searchId === o.source,
      ),
      targets: link.handLimit.map(({ cardId }) => ({
        cardId,
        inGrip: own.gripOrHq.some((c) => c.definitionId === cardId),
        installed: own.rig?.some((c) => c.definitionId === cardId),
        inHeap: own.heapOrArchives.some(
          (c) => c.known && c.definitionId === cardId,
        ),
        possibleUnrepresentedCopy: missing.includes(cardId),
      })),
    })),
  };
}
