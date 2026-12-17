import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, VisibleChoiceOption } from "@netgrid/shared";
import { territorySearchFacts } from "../../actions/territory-search-facts";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input-types";
import { runnerPreparedCardNeed } from "./hand-development-evaluation";
import type { RunnerDevelopmentSignal } from "./development-types";

export function territorySearchDevelopments(input: AiDecisionInput) {
  const deck = (input as AiDecisionInputWithDeckCapabilities).ownDeckSnapshot;
  if (!deck || input.playerView.own.stackOrRdCount < 1) return [];
  const own = input.playerView.own;
  const outside = new Map<number, number>();
  const seen = new Set<string>();
  for (const c of [
    ...own.gripOrHq,
    ...(own.rig ?? []),
    ...own.heapOrArchives,
    ...own.scoreArea,
    ...(input.playerView.specialZones?.removedFromGame ?? []),
    ...(input.playerView.specialZones?.setAside ?? []),
  ]) {
    if (
      c.known &&
      c.owner === "runner" &&
      c.definitionId &&
      !seen.has(c.instanceId)
    ) {
      seen.add(c.instanceId);
      outside.set(c.definitionId, (outside.get(c.definitionId) ?? 0) + 1);
    }
  }
  return input.legalActions.flatMap((a) => {
    const q = territorySearchFacts(input, a);
    if (
      !q ||
      !deck.cards.some(
        (c) =>
          c.quantity > (outside.get(c.cardId) ?? 0) &&
          c.cardId !== q.source.definitionId &&
          planningCardByDefinitionId(c.cardId)?.cardType === q.filter,
      )
    )
      return [];
    return [
      {
        developmentId: `territory-search:${q.source.instanceId}`,
        definitionId: q.source.definitionId!,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "find_known_kind_for_hand_development",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: [
          "card_ability.trigger",
          "draw.search_stack",
          "search.stack_to_grip",
        ],
        actionIds: [a.actionId],
        priorityClass: own.gripOrHq.length <= 3 ? "P3" : "P5",
        value: own.gripOrHq.length <= 3 ? 360 : 100,
        evidenceCode: `runner_territory_search_has_plausible_${q.filter}_remaining`,
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}
export function pickTerritorySearch(
  input: AiDecisionInput,
  options: readonly VisibleChoiceOption[],
  filter: "resource" | "hardware",
) {
  if (!options.length) return [];
  const held = [
    ...input.playerView.own.gripOrHq,
    ...(input.playerView.own.rig ?? []),
  ];
  const candidates = options.map((o) => {
    if (
      !o.card?.known ||
      !o.card.definitionId ||
      o.card.type !== filter ||
      o.value !== o.card.instanceId
    )
      throw Error("runner_territory_search_choice_unbound");
    const need = runnerPreparedCardNeed({ input }, o.card).currentNeed;
    const duplicates = held.filter(
      (c) => c.known && c.definitionId === o.card!.definitionId,
    ).length;
    return {
      o,
      value:
        (need === "acute" ? 15 : need === "useful_now" ? 9 : 4) -
        duplicates * 5,
    };
  });
  candidates.sort((a, b) => b.value - a.value || a.o.id.localeCompare(b.o.id));
  return [candidates[0]!.o.id];
}
