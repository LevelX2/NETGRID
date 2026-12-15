import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, VisibleChoiceOption } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { runnerPreparedCardNeed } from "./hand-development-evaluation";
import type { RunnerDevelopmentSignal } from "./development-types";

export function cyberpunkSearchSelection(
  input: AiDecisionInput,
  options: readonly VisibleChoiceOption[],
  max: number,
): string[] {
  const gripAndRig = [
    ...input.playerView.own.gripOrHq,
    ...(input.playerView.own.rig ?? []),
  ];
  const count = new Map<number, number>();
  for (const card of gripAndRig)
    if (card.definitionId)
      count.set(card.definitionId, (count.get(card.definitionId) ?? 0) + 1);
  const candidates = options.map((o) => {
    if (
      !o.card?.known ||
      !o.card.definitionId ||
      o.card.type !== "resource" ||
      !o.card.subtypes?.includes("cyberpunk") ||
      o.value !== o.card.instanceId
    )
      throw Error("bounded_public_cyberpunk_search_unbound_option");
    const need = runnerPreparedCardNeed({ input }, o.card);
    return {
      option: o,
      def: o.card.definitionId,
      value:
        need.currentNeed === "acute"
          ? 12
          : need.currentNeed === "useful_now"
            ? 8
            : 4,
    };
  });
  const result: string[] = [];
  while (candidates.length && result.length < max) {
    candidates.sort(
      (a, b) =>
        b.value -
          2 * (count.get(b.def) ?? 0) -
          (a.value - 2 * (count.get(a.def) ?? 0)) ||
        a.option.id.localeCompare(b.option.id),
    );
    const selected = candidates.shift()!;
    result.push(selected.option.id);
    count.set(selected.def, (count.get(selected.def) ?? 0) + 1);
  }
  return result;
}

export function runnerCyberpunkSearchDevelopments(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  const deck = (input as AiDecisionInputWithDeckCapabilities).ownDeckSnapshot;
  if (!deck || input.side !== "runner" || input.playerView.pendingChoice)
    return [];
  const own = input.playerView.own;
  const visibleOutOfStack = new Map<string, number>();
  for (const card of [
    ...own.gripOrHq,
    ...(own.rig ?? []),
    ...own.heapOrArchives,
    ...own.scoreArea,
    ...(input.playerView.specialZones?.removedFromGame ?? []),
    ...(input.playerView.specialZones?.setAside ?? []),
  ])
    if (card.owner === "runner" && card.known && card.definitionId)
      visibleOutOfStack.set(card.instanceId, card.definitionId);
  let plausiblySearchable = 0;
  for (const entry of deck.cards) {
    const definition = planningCardFactsByDefinitionId(entry.cardId);
    if (
      definition?.type !== "resource" ||
      !definition.subtypes.includes("cyberpunk")
    )
      continue;
    const visible = Array.from(visibleOutOfStack.values()).filter(
      (id) => id === entry.cardId,
    ).length;
    plausiblySearchable += Math.max(0, entry.quantity - visible);
  }
  if (plausiblySearchable === 0) return [];
  return input.legalActions.flatMap((action) => {
    if (
      action.type !== "play_event" ||
      !actionMatchesCurrentDecision(input, action)
    )
      return [];
    const source = own.gripOrHq.find(
      (c) => c.instanceId === action.source && c.known,
    );
    if (!source?.definitionId) return [];
    const profile = planningCardByDefinitionId(source.definitionId)
      ?.engine.abilities?.flatMap((a) => a.effects ?? [])
      .filter((e) => e.kind === "search_stack_to_grip")
      .find((e) => e.filter === "cyberpunk_resource" && e.revealToCorp);
    if (!profile?.selectionCount) return [];
    return [
      {
        developmentId: `expected-cyberpunk-search:${source.instanceId}`,
        definitionId: source.definitionId,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "develop_search_cyberpunk_resources",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["play.runner_event"],
        actionIds: [action.actionId],
        priorityClass: "P3",
        value: 95 + 65 * Math.min(profile.selectionCount, plausiblySearchable),
        evidenceCode: "own_deck_plausible_cyberpunk_resources_remaining",
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}
