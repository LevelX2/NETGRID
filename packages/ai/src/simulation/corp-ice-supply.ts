import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import { conditionalBreakerStrengthModifier } from "../actions/conditional-breaker-strength-facts";
import { assessCorpScoreProtection } from "../runtime/corp-score-protection-assessment";
import type { CorpScoreProjectSignal } from "../plans/corp-score-contracts";
import type { AiDecisionInputWithDeckCapabilities } from "../runtime/ai-decision-input-types";
import { buildCorpIceDensityProfile } from "../runtime/corp-economy/corp-ice-density";
import { corpScoreDefenseEffectSuitableIceDensity } from "../runtime/corp-economy/corp-score-defense-draw-density";

// Unordered stock, conditional on drawing without replacement and without
// a search or reshuffle. No inspection of the next native card.
export function drawChances(cards: number, hits: number) {
  if (
    !Number.isSafeInteger(cards) ||
    !Number.isSafeInteger(hits) ||
    hits < 0 ||
    hits > cards
  )
    throw Error("corp_supply:invalid_counts");
  const misses = cards - hits;
  return {
    copies: hits,
    next: cards > 0 ? hits / cards : null,
    withinTwo:
      cards >= 2 ? 1 - (misses / cards) * ((misses - 1) / (cards - 1)) : null,
  };
}

// A useful effect on a score project's target does not certify the price
// of activating that card. Only current native routes carry such a quote.
export function inspectIceSupply(
  input: AiDecisionInput,
  projects: readonly Pick<
    CorpScoreProjectSignal,
    "protectionNeed" | "serverId" | "projectId" | "agendaPoints"
  >[],
) {
  const view = input.playerView;
  const stock = buildCorpIceDensityProfile(input);
  const cards = stock.remainingDeckCount;
  // A well-formed subset of the list can produce a spurious zero.
  // Reconcile all definitions with known zones, including stolen cards.
  const inventory = knownCorpRdDefinitionCounts(input);
  const copies =
    inventory &&
    [...inventory].reduce(
      (count, [id, quantity]) =>
        planningCardFactsByDefinitionId(id)?.type === "ice"
          ? count + quantity
          : count,
      0,
    );
  const anyIce =
    copies !== undefined && cards !== undefined
      ? drawChances(cards, copies)
      : null;
  const effects = projects.flatMap((project) => {
    const need = project.protectionNeed;
    if (!need) return [];
    if (
      need.observedAtStateVersion !== view.stateVersion ||
      need.targetServerId !== project.serverId ||
      need.parentProjectId !== project.projectId
    )
      throw Error("corp_supply:need_binding");
    const result =
      anyIce && corpScoreDefenseEffectSuitableIceDensity(input, need);
    const hits = result?.remainingSuitableIceCount;
    const reconciled =
      inventory &&
      result &&
      result.suitableDefinitionIds.reduce((count, id) => {
        const copies = inventory.get(id);
        if (copies === undefined) throw Error("corp_supply:unknown_definition");
        return count + copies;
      }, 0);
    return [
      {
        fort: need.targetServerId,
        points: project.agendaPoints,
        improvesAccessRisk:
          anyIce &&
          result?.confidence === "deck_snapshot" &&
          hits !== undefined &&
          hits <= anyIce.copies &&
          hits === reconciled &&
          result.remainingDeckCount === cards
            ? drawChances(result.remainingDeckCount, hits)
            : null,
      },
    ];
  });
  const doctrine = (input as AiDecisionInputWithDeckCapabilities)
    .ownRemoteDoctrineProfile;
  return {
    inHand: stock.iceInHq,
    installed: stock.installedIce,
    initial: stock.initialIceCount ?? null,
    rdCards: cards ?? null,
    anyIce,
    effects,
    remote: doctrine
      ? {
          dependency: doctrine.dependency,
          purposes: doctrine.purposes,
          timing: doctrine.buildTiming,
          protection: doctrine.protectionTarget,
          actions: doctrine.investmentBudget.backgroundActionsPerTurn,
        }
      : null,
  };
}

// Estimate substitutes for the FIRST layer of an uncovered central. As in
// score-defense density, use printed effects against the visible rig only.
// The printed price is a filter, never a quote for a future installation.
export function spareIce(
  input: AiDecisionInput,
  inventory: ReadonlyMap<number, number>,
  funds: number,
  onAffordable?: (copies: number, rez: number) => void,
) {
  const view = input.playerView;
  const rig = view.opponent.rig;
  if (
    !rig ||
    rig.some(
      (c) => c.known && conditionalBreakerStrengthModifier(c.definitionId),
    )
  )
    return null;
  let inHand = 0,
    inDeck = 0,
    effectiveCopies = 0;
  for (const [id, copies] of inventory) {
    const card = planningCardFactsByDefinitionId(id);
    if (card?.type !== "ice") continue;
    const held = view.own.gripOrHq.filter(
      (c) => c.known && c.definitionId === id,
    ).length;
    if (!copies && !held) continue;
    if (card.rezCost === undefined) return null;

    const quote = assessCorpScoreProtection({
      serverIce: [
        {
          instanceId: `deck-effect-projection:${id}`,
          definitionId: id,
          known: true,
          rezzed: true,
          ...(card.strength !== undefined ? { strength: card.strength } : {}),
          subtypes: card.subtypes.slice(),
        },
      ],
      runnerRig: rig,
      runnerCredits: view.opponent.credits,
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
    if (quote.knowledge !== "known") return null;
    if (quote.runnerAccessSuccessProbability.numerator === 0) {
      effectiveCopies += copies;
      if (card.rezCost > funds) continue;
      inHand += held;
      inDeck += copies;
      if (copies) onAffordable?.(copies, card.rezCost);
    }
  }
  return { inHand, inDeck, effectiveCopies };
}
