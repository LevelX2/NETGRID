import type { CardDefinitionId, PlayerView } from "@netgrid/shared";
import { PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES } from "@netgrid/shared";
import { CARD_DEFINITIONS } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { runnerResourceDefinitionCanBeConcealed } from "../view/hidden-card-slot";
import { corpStartVirusDrawCount } from "../turn/corp-mandatory-virus-draw-count";

export function isVirusPurgePreservationSource(definitionId: CardDefinitionId) {
  return (
    cardImplementationForDefinitionId(definitionId)?.hiddenReplacementLongtail
      ?.kind === "purge_replacement_with_runner_virus_counter_cleanup"
  );
}

export function virusPurgePreservationCapacity(sourceCount: number): number {
  return sourceCount * 2;
}

/** Upper bound for the next mandatory draw after either global rules purge,
 * under the current board and all Runner preservation selections. The purge
 * changes the shared Corp virus pool without changing other draw sources.
 */
export function quoteCorpGlobalPurgeMandatoryGrossDraw(
  view: Omit<PlayerView, "publicEvents" | "legalActions">,
): number | undefined {
  const draw = view.corpMandatoryBaseDrawQuote;
  const gross = view.corpMandatoryGrossDrawCount;
  if (
    view.side !== "corp" ||
    !draw ||
    gross === undefined ||
    !Number.isSafeInteger(gross) ||
    !Number.isSafeInteger(draw.baseCount) ||
    !Number.isSafeInteger(draw.virusDrawCount) ||
    draw.virusDrawCount < 0 ||
    draw.virusDrawCount >= draw.baseCount ||
    gross < draw.baseCount
  ) {
    return undefined;
  }
  if (draw.virusDrawCount === 0) return gross;

  const rig = view.opponent.rig;
  if (!rig || rig.some((card) => card.known && card.definitionId === undefined))
    return undefined;
  if (
    rig.some((card) => !card.known) &&
    CARD_DEFINITIONS.some(
      (definition) =>
        definition.side === "runner" &&
        runnerResourceDefinitionCanBeConcealed(definition) &&
        isVirusPurgePreservationSource(definition.id),
    )
  )
    return undefined;

  let slots = virusPurgePreservationCapacity(
    rig.filter(
      (card) =>
        card.known &&
        card.type === "resource" &&
        card.definitionId !== undefined &&
        isVirusPurgePreservationSource(card.definitionId),
    ).length,
  );
  if (slots === 0) return gross - draw.virusDrawCount;

  const options = PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES.flatMap((kind) => {
    const drawsPerMarker = corpStartVirusDrawCount((source) =>
      source === kind ? 1 : 0,
    );
    if (drawsPerMarker === 0) return [];
    const amount =
      view.own.identity.counterDisplays?.find(
        (display) =>
          display.displayKind === "virus" && display.counterType === kind,
      )?.amount ?? 0;
    return [{ amount, drawsPerMarker }];
  });
  const representedDraws = options.reduce(
    (total, { amount, drawsPerMarker }) => total + amount * drawsPerMarker,
    0,
  );
  if (representedDraws !== draw.virusDrawCount) return undefined;

  let retainedDraws = 0;
  // Each selection preserves one marker. The largest per-marker draw effects
  // therefore give the maximum gross draw over legal selections.
  for (const { amount, drawsPerMarker } of options.sort(
    (a, b) => b.drawsPerMarker - a.drawsPerMarker,
  )) {
    const retained = Math.min(amount, slots);
    retainedDraws += retained * drawsPerMarker;
    slots -= retained;
    if (slots === 0) break;
  }
  return gross - draw.virusDrawCount + retainedDraws;
}
