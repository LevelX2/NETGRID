import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { quoteAgendaDefinitionSelfStealCreditCost } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";

import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";
import { corpPlannedHqAccessCount } from "./corp-central-defense-facts-adapter";
import { scoreProtectionRunnerFacts } from "./score-protection-runner-facts";

/** Compare first attacks and an open Archives follow-up after cleanup. A forecast is never
 * a certificate of a terminal Archives access. */
export function prepareDiscardAgendaExposure(
  input: AiDecisionInput,
  discardedCount: number,
  hqPoints: number | undefined,
  archivePoints: number | undefined,
) {
  const view = input.playerView;
  const accesses = corpPlannedHqAccessCount(input);
  if (
    view.timingPoint !== "corp_discard.select_cards" ||
    view.activeSide !== "corp" ||
    hqPoints === undefined ||
    archivePoints === undefined ||
    !view.opponent.rig ||
    view.opponent.rig.some((card) => !card.known) ||
    view.runnerNextTurnBasicClicks === undefined ||
    !Number.isSafeInteger(view.runnerNextTurnBasicClicks) ||
    view.runnerNextTurnBasicClicks <= 0 ||
    view.runnerNextTurnCreditClicks === undefined ||
    !Number.isSafeInteger(view.runnerNextTurnCreditClicks) ||
    view.runnerNextTurnCreditClicks < 0 ||
    accesses === undefined
  )
    return undefined;

  const runner = scoreProtectionRunnerFacts(input);
  function accessProbability(
    id: "hq" | "archives",
    preparation = runner,
    afterOpenArchives = false,
  ) {
    const server = view.servers.find((s) => s.id === id);
    if (!server) return undefined;
    const ice = server.ice.map((card) => {
      if (
        !afterOpenArchives ||
        !card.rezzed ||
        card.maintenance ||
        !card.definitionId
      )
        return card;
      const effect = planningCardByDefinitionId(card.definitionId)?.engine
        .iceEncounter;
      if (effect?.kind !== "optional_strength_with_encounter_end_counter")
        return card;
      const strength = card.corpDiscardHqStrength;
      if (
        !strength ||
        strength.stateVersion !== view.stateVersion ||
        strength.serverId !== id ||
        strength.assumption !== "same_board_accept_strength" ||
        strength.quote.iceInstanceId !== card.instanceId ||
        strength.quote.iceDefinitionId !== card.definitionId
      )
        throw Error("corp_discard_hq_strength_quote_unbound");
      return {
        ...card,
        strength: strength.quote.effectiveStrength,
        effectiveRunQuote: strength.quote,
      };
    });
    const result = assessBestFundedCorpScoreProtection({
      ...preparation,
      serverIce: ice,
      serverRoot: visibleInstalledRoot(server),
      targetServerId: id,
      observedAtStateVersion: view.stateVersion,
      availableCorpCredits: corpGeneralCredits(view.own),
      availableCorpClicks: 0,
      availableCorpAgendaPoints: view.own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
    if (result.knowledge !== "known" || result.rezSearchIncomplete)
      return undefined;
    const probability = result.protection.runnerAccessSuccessProbability;
    return probability.numerator / probability.denominator;
  }

  const archives = accessProbability("archives");
  if (archives === undefined || archives === 0) return undefined;
  const hq = accessProbability("hq");
  if (hq === undefined) return undefined;
  // Archives first. A second attack spends one of the clicks that would
  // otherwise fund HQ. Only consider an open Archives with no access charge
  // or effect that could alter the follow-up. No second use of its contents.
  const fort = view.servers.find((s) => s.id === "archives");
  const spareClicks = Math.min(
    view.runnerNextTurnBasicClicks - 2,
    view.runnerNextTurnCreditClicks - 1,
  );
  const canCombine =
    spareClicks >= 0 &&
    hq === 1 &&
    archives === 1 &&
    fort?.ice.length === 0 &&
    !fort.archivesInstalledRoot?.length &&
    !fort.statuses?.length &&
    [...view.own.heapOrArchives, ...view.own.gripOrHq].every((card) => {
      if (!card.known || !card.definitionId) return false;
      const definition = planningCardByDefinitionId(card.definitionId);
      return (
        definition !== undefined &&
        (card.type !== "agenda" ||
          quoteAgendaDefinitionSelfStealCreditCost(
            card.definitionId,
            "archives",
          ) === 0) &&
        !definition.engine.accessEffects?.some(
          (effect) =>
            effect.kind === "on_access" &&
            effect.sourceZones.includes("archives") &&
            !effect.ignoreIfAccessedFrom?.includes("archives"),
        )
      );
    });
  const afterArchives = canCombine
    ? accessProbability(
        "hq",
        scoreProtectionRunnerFacts(input, spareClicks),
        true,
      )
    : undefined;
  const size = view.own.gripOrHq.length - discardedCount;
  return (moved: number) => {
    const accessedPoints = (hqPoints - moved) * Math.min(accesses, size);
    const exposed = archivePoints + moved;
    return {
      hq: size > 0 ? (hq * accessedPoints) / size : 0,
      archives: archives * exposed,
      ...(afterArchives === 1
        ? { archivesThenHq: exposed + (size > 0 ? accessedPoints / size : 0) }
        : {}),
    };
  };
}
