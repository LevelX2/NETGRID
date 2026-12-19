import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  quoteAgendaDefinitionSelfStealCreditCost,
  visibleRunnerNextTurnPreparationCreditGain,
  visibleRunnerPreparationIncomePerClick,
} from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { pureStopRunQuote } from "./corp-free-full-break";
import {
  corpServerAgendaExposure,
  type CorpServerProtectionClaim,
} from "./corp-server-protection-reserve";
import { scoreProtectionRunnerFacts } from "./score-protection-runner-facts";

type Server = AiDecisionInput["playerView"]["servers"][number];

/** Only waive the extra HQ tax veto for an installed agenda scored now.
 * Guaranteed points and removing that agenda from access outrank a break
 * surcharge if it buys neither a stop nor a smaller attack window. */
export function scorePreservesHqAccessProtection(
  input: AiDecisionInput,
  claim: CorpServerProtectionClaim,
  score: { agendaId: string; points: number; endCredits: number },
): boolean {
  const view = input.playerView;
  const hq = view.servers.find((s) => s.id === "hq");
  const scoringFort = view.servers.find((s) =>
    visibleInstalledRoot(s).some(
      (card) =>
        card.instanceId === score.agendaId &&
        card.known &&
        card.type === "agenda" &&
        card.agendaPoints === score.points,
    ),
  );
  const rig = view.opponent.rig;
  const clicks = view.runnerNextTurnBasicClicks;
  const preparation = view.runnerNextTurnCreditClicks;
  if (
    !hq ||
    !scoringFort ||
    !rig ||
    score.points <= 0 ||
    view.activeSide !== "corp" ||
    view.phase === "run" ||
    claim.observedAtStateVersion !== view.stateVersion ||
    !claim.terminal ||
    clicks === undefined ||
    preparation === undefined ||
    !Number.isSafeInteger(clicks) ||
    clicks < 1 ||
    !Number.isSafeInteger(preparation) ||
    preparation < 0 ||
    (view.specialZones?.setAside?.length ?? 0) > 0 ||
    scoreProtectionRunnerFacts(input).runnerPublicPreparedBreakers?.length ||
    // A second quote starts from the same public rig. Wear would persist.
    rig.some(
      (card) =>
        card.definitionId !== undefined &&
        planningCardByDefinitionId(card.definitionId)?.engine
          .encounterCompletionIceCounters?.sourceStrain !== undefined,
    ) ||
    view.own.gripOrHq.some(
      (card) =>
        !card.known ||
        !card.definitionId ||
        (card.type === "agenda" &&
          quoteAgendaDefinitionSelfStealCreditCost(card.definitionId, "hq") !==
            0),
    ) ||
    visibleInstalledRoot(hq).some((card) => {
      if (!card.known || !card.definitionId) return true;
      const definition = planningCardByDefinitionId(card.definitionId);
      return (
        !definition ||
        definition.engine.modifiers?.some(
          (modifier) => modifier.kind === "steal_cost",
        )
      );
    })
  )
    return false;

  // A full-turn quote can hide an extra mandatory money click. Both routes
  // must already admit the direct attack with no preparation.
  const runner = scoreProtectionRunnerFacts(input, 0);
  function quote(
    server: Server,
    budget: number,
    cash: number,
    depleted = false,
    paid: readonly string[] = [],
  ) {
    const serverIce = [];
    for (const ice of server.ice) {
      const run = pureStopRunQuote(input, ice, server.id);
      if (
        !run ||
        (!ice.rezzed &&
          (!ice.effectiveRezCostQuote?.complete ||
            ice.effectiveRezCostQuote.costKind !== "fixed"))
      )
        return undefined;
      serverIce.push(
        paid.includes(ice.instanceId)
          ? { ...ice, rezzed: true, effectiveRunQuote: run }
          : ice,
      );
    }
    const result = assessBestFundedCorpScoreProtection({
      ...runner,
      runnerCredits: cash,
      runnerCreditPoolHorizon: depleted ? "depleted" : "next_runner_turn",
      targetServerId: server.id,
      serverIce,
      serverRoot: visibleInstalledRoot(server),
      observedAtStateVersion: view.stateVersion,
      availableCorpCredits: budget,
      availableCorpClicks: 0,
      availableCorpAgendaPoints: view.own.agendaPoints,
      requireCompleteRezAssessment: true,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
    if (
      result.knowledge !== "known" ||
      result.totalSelectedAgendaPointCost !== 0
    )
      return undefined;
    const access = result.protection.runnerAccessSuccessProbability;
    return {
      certain: access.numerator === access.denominator,
      stopped: access.numerator === 0,
      cash: result.protection.runnerCreditsRemainingOnBestAccessPath,
      cost: result.totalSelectedRezCost,
      paid: result.selectedRezCosts.map((c) => c.iceInstanceId),
    };
  }
  const before = quote(hq, view.own.credits, view.opponent.credits);
  const after = quote(hq, score.endCredits, view.opponent.credits);
  if (
    !before?.certain ||
    !after?.certain ||
    before.cost !== claim.credits ||
    before.paid.length !== claim.iceIds.length ||
    before.paid.some((id) => !claim.iceIds.includes(id))
  )
    return false;
  if (clicks < 2) return true;

  // Reserve two run clicks. Count the remaining income only once. Even when
  // the first run was cheap, the cheaper package must not open another target.
  const income = visibleRunnerNextTurnPreparationCreditGain(
    rig,
    Math.min(preparation, clicks - 2),
    visibleRunnerPreparationIncomePerClick(rig),
  );
  if (after.cash - before.cash > income) return false;
  for (const server of view.servers) {
    const exposure = corpServerAgendaExposure(input, server.id);
    if (!exposure) return false;
    const removed = server === scoringFort ? score.points : 0;
    if (exposure.maximumPoints <= removed) continue;
    const repeat = server === hq;
    // On a repeat the chosen HQ ICE are already paid. Elsewhere only the
    // unspent Corp balance is available. Bound the second attack from both
    // sides so restricted pools can never prove affordability twice.
    const full = quote(
      server,
      view.own.credits - before.cost,
      before.cash + income,
      true,
      repeat ? before.paid : [],
    );
    if (!full) return false;
    if (full.certain) continue;
    const reduced = quote(
      server,
      score.endCredits - after.cost,
      after.cash + income,
      false,
      repeat ? after.paid : [],
    );
    if (!reduced?.stopped) return false;
  }
  return true;
}
