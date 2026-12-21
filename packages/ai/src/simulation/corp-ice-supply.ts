import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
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
