import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  compareDiscardKeepScores,
  type DiscardKeepScorer,
} from "../../runtime/discard-choice-selection";
import type { RunnerDevelopmentSignal } from "./development-types";

export const matchedRunnerDiscardSource =
  "card_effect.matched_runner_hand_discard";
export const matchedCorpDiscardSource = "card_effect.matched_corp_hand_discard";

/** No guess about the Corp's identities: only its public hand count and the
 * known redundancy of our own hand can make a voluntary exchange worthwhile. */
export function chooseMatchedExchange<
  T extends { card: VisibleCard; key: string },
>(
  input: AiDecisionInput,
  entries: readonly T[],
  max: number,
  keepScore: DiscardKeepScorer,
): string[] {
  const limit = Math.min(
    max,
    input.playerView.opponent.handCount ?? 0,
    entries.length - 2,
  );
  const picks: string[] = [];
  const remaining = [...entries];
  while (picks.length < limit) {
    const projected = {
      ...input,
      playerView: {
        ...input.playerView,
        own: {
          ...input.playerView.own,
          gripOrHq: remaining.map((entry) => entry.card),
        },
      },
    };
    const scored = remaining
      .flatMap((entry) => {
        if (!entry.card.known || !entry.card.definitionId) return [];
        const value = keepScore(projected, entry.card);
        const anotherCopy = remaining.some(
          (e) => e !== entry && e.card.definitionId === entry.card.definitionId,
        );
        const hasPlan =
          value.planDisposition === "current_plan_route" ||
          value.planDisposition === "support_for_need" ||
          value.planDisposition === "campaign_hold";
        return !hasPlan &&
          (anotherCopy ||
            value.planDisposition === "currently_dead" ||
            value.planDisposition === "redundant")
          ? [{ entry, value }]
          : [];
      })
      .sort(
        (a, b) =>
          compareDiscardKeepScores(a.value, b.value) ||
          a.entry.key.localeCompare(b.entry.key),
      );
    const next = scored[0]?.entry;
    if (!next) break;
    picks.push(next.key);
    remaining.splice(remaining.indexOf(next), 1);
  }
  return picks;
}

export function matchedDiscardPlayDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  keepScore?: DiscardKeepScorer,
): RunnerDevelopmentSignal[] {
  if (input.side !== "runner" || input.playerView.pendingChoice || !keepScore)
    return [];
  return candidates.flatMap((candidate) => {
    if (
      candidate.semanticActionType !== "play.runner_event" ||
      !candidate.sourceDefinitionId
    )
      return [];
    const source = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === candidate.sourceCardInstanceId && c.known,
    );
    const offer = input.legalActions.find(
      (a) =>
        a.actionId === candidate.actionId &&
        a.expiresAtStateVersion === input.playerView.stateVersion,
    );
    if (
      !offer ||
      !source?.definitionId ||
      source.definitionId !== candidate.sourceDefinitionId
    )
      return [];
    const effect = planningCardByDefinitionId(source.definitionId)
      ?.engine.abilities?.find(
        (a) => a.kind === "on_play" && a.capabilityKey === candidate.abilityKey,
      )
      ?.effects.find((e) => e.kind === "runner_discard_then_corp_match");
    if (effect?.kind !== "runner_discard_then_corp_match") return [];
    const hand = input.playerView.own.gripOrHq.filter(
      (c) => c.instanceId !== source.instanceId,
    );
    const picks = chooseMatchedExchange(
      input,
      hand.map((card) => ({ card, key: card.instanceId })),
      effect.maximum,
      keepScore,
    );
    if (picks.length < 2) return [];
    return [
      {
        developmentId: `matched-hand-discard-event:${offer.actionId}`,
        targetKind: "capability",
        definitionId: source.definitionId,
        phase: "execute",
        purposeCode: "trade_redundant_cards_for_public_hq_pressure",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["play.runner_event"],
        actionIds: [offer.actionId],
        priorityClass: "P3",
        value: 700 + 140 * picks.length,
        evidenceCode: `matched_discard_visible_redundancy:${picks.length}`,
      },
    ];
  });
}
