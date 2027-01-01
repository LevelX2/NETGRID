import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  VisibleCard,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";

/** Price to avoid the tag from one active draw tax source. */
export function runnerDrawTaxCost(
  state: GameState,
  sourceCardId: CardInstanceId,
): number {
  const definitionId = state.cardInstances[sourceCardId]?.definitionId;
  const rule =
    definitionId === undefined ? undefined : drawTaxRule(definitionId);
  if (rule?.kind !== "runner_draw_tax_tag")
    throw new Error("runner_draw_tax_rule_missing");
  return rule.avoidTagCost;
}

function drawTaxRule(definitionId: CardDefinitionId) {
  const rule =
    cardImplementationForDefinitionId(
      definitionId,
    )?.remainingReplacementLongtail;
  return rule?.kind === "runner_draw_tax_tag" ? rule : undefined;
}

type VisibleDrawTaxServer = {
  id: string;
  root: readonly VisibleCard[];
  archivesInstalledRoot?: readonly VisibleCard[];
};

/** The same public installed source order as native draws; discards and hidden
 * roots never supply tax terms. This accepts the post-payment board in quotes. */
export function visibleRunnerDrawTaxSourceCosts(
  servers: readonly VisibleDrawTaxServer[],
): number[] {
  return servers.flatMap((server) => {
    const root =
      server.id === "archives"
        ? (server.archivesInstalledRoot ?? [])
        : server.root;
    return root.flatMap((card) => {
      if (!card.known || card.rezzed !== true) return [];
      if (card.definitionId === undefined)
        throw Error("visible_draw_tax_source_definition_missing");
      const rule = drawTaxRule(card.definitionId);
      return rule ? [rule.avoidTagCost] : [];
    });
  });
}

/** Full payment requirement, independent of how much the Runner holds now. */
export function runnerDrawTaxCreditsRequired(
  drawCount: number,
  sourceCosts: readonly number[],
): number {
  return drawCount * sourceCosts.reduce((total, cost) => total + cost, 0);
}

/** Draws pay one source after another, as far as the credits last. */
export function projectRunnerDrawTaxes(
  drawCount: number,
  sourceCosts: readonly number[],
  availableCredits: number,
): { creditsPaid: number; tagsAdded: number } {
  let creditsPaid = 0;
  let tagsAdded = 0;
  for (let draw = 0; draw < drawCount; draw += 1)
    for (const cost of sourceCosts) {
      if (creditsPaid + cost <= availableCredits) creditsPaid += cost;
      else tagsAdded += 1;
    }
  return { creditsPaid, tagsAdded };
}
