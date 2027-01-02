import { visibleRunnerNextTurnPreparationCreditGain } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import { agendaFortQuote } from "./corp-agenda-window-risk";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { corpVisibleSingleSubroutineIsUnbreakable } from "../../runtime/corp-score-protection-assessment";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";

type Site = AiDecisionInput["playerView"]["servers"][number];

// Stress an unchanged visible rig. A missing encounter is a sensitivity
// test, never evidence of a particular card or of a future legal action.
export function agendaCover(
  current: AiDecisionInput,
  site: Site,
  paid: ReadonlyMap<string, number>,
  access: number,
  later: { creditsGained: number; clicks: number } | null,
) {
  const view = current.playerView;
  const runner = view.opponent;
  const rig = runner.rig;
  if (!rig || !runner.clicks) return;
  const layers = site.ice;
  if (!layers.length)
    return access === 1 ? { kind: "open" as const } : undefined;

  if (access === 0 && layers.length === 1) return { kind: "single" as const };
  const costs = new Map(paid);
  const local = new Map<string, number>();
  let peakCredits = 0;
  let publicRecovery = false;
  const unknown = { kind: "unknown" as const };
  for (const window of later ? [null, later] : [null]) {
    const prep = (window?.clicks ?? runner.clicks) - 1;
    const recovery = visibleRunnerHeapBreakerPreparations(current, prep, {
      atRunnerTurnStart: true,
    });
    // A public retrieval carries absolute cash for the first window only.
    if (window && recovery.length) return unknown;
    if (recovery.length) publicRecovery = true;
    const credits =
      runner.credits +
      (window?.creditsGained ?? 0) +
      visibleRunnerNextTurnPreparationCreditGain(rig, prep);
    peakCredits = Math.max(peakCredits, credits);
    const { quote } = agendaFortQuote(
      current,
      {
        ...(access === 0 ? { bypassFirstEncounter: true } : {}),
        serverIce: layers,
        serverRoot: visibleInstalledRoot(site),
        runnerRig: rig,
        runnerDeckCount: runner.deckCount,
        runnerSetAside: view.specialZones?.setAside ?? [],
        ...(runner.memoryUsed !== undefined
          ? { runnerMemoryUsed: runner.memoryUsed }
          : {}),
        ...(runner.memoryLimit !== undefined
          ? { runnerMemoryLimit: runner.memoryLimit }
          : {}),
        runnerCredits: credits,
        runnerActionsAfterRunStart: 0,
        runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
        runnerCreditPoolHorizon: window ? "next_runner_turn" : "current",
        runnerPublicPreparedBreakers: recovery,
        targetServerId: site.id,
        observedAtStateVersion: view.stateVersion,
        availableCorpCredits: view.own.credits,
        availableCorpClicks: view.own.clicks,
        availableCorpAgendaPoints: view.own.agendaPoints,
        scoreReserve: {
          creditBreakdown: [{ reserveId: "score_window", credits: 0 }],
          hardClickReserve: 0,
        },
        maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      },
      undefined,
      undefined,
    );
    if (
      quote.knowledge !== "known" ||
      quote.rezSearchIncomplete ||
      quote.totalSelectedAgendaPointCost
    )
      return unknown;
    if (access === 1) {
      // Protection possible only by diverting a central reserve. Do not
      // count that defense as paid or give the project development value.
      if (quote.fundedProtection) return { kind: "alternative" as const };
      return !layers.some((c) => c.rezzed || paid.has(c.instanceId)) ||
        (quote.protection.runnerCreditsRemainingOnBestAccessPath === credits &&
          !quote.protection.spentBreakerIds?.length &&
          !quote.protection.runnerActionsLost)
        ? { kind: "open" as const }
        : {
            kind: "reachable" as const,
            // Only cash left after the engine has allocated reusable pools.
            cashSpent: Math.max(0, credits - quote.protection.runnerCreditsRemainingOnBestAccessPath),
            available: credits,
            consumesBreaker: !!quote.protection.spentBreakerIds?.length,
            actionsLost: quote.protection.runnerActionsLost ?? 0,
          };
    }
    if (!quote.fundedProtection) return { kind: "single" as const };
    for (const cost of quote.selectedRezCosts) {
      const id = cost.iceInstanceId;
      if (cost.variableRezChoice) return unknown;
      costs.set(id, Math.max(costs.get(id) ?? 0, cost.credits));
      local.set(id, Math.max(local.get(id) ?? 0, cost.credits));
    }
  }
  // A single conventional breaker family can undo two matching stops.
  // Only independently unbreakable, distinct stops remove that uncertainty.
  const types = new Set<string>();
  for (const ice of layers) {
    if (!ice.rezzed && !local.has(ice.instanceId)) continue;
    const effects = ice.rezzed
      ? ice.effectiveRunQuote
      : ice.effectivePostRezRunQuote?.complete
        ? ice.effectivePostRezRunQuote.effectiveRunQuote
        : undefined;
    if (
      publicRecovery ||
      !effects ||
      effects.subroutines[0]?.type !== "end_the_run" ||
      !corpVisibleSingleSubroutineIsUnbreakable({
        ice: { ...ice, rezzed: true, effectiveRunQuote: effects },
        runnerRig: rig,
        runnerCredits:
          peakCredits + (view.runnerNextRunBadPublicityCredits ?? 0),
      })
    )
      continue;
    const families = ice.subtypes?.filter(
      (t) => t === "sentry" || t === "wall" || t === "code_gate",
    );
    if (families?.length === 1) types.add(families[0]!);
  }
  const total = (bill: Map<string, number>) =>
    [...bill.values()].reduce((a, b) => a + b, 0);
  const joint = total(costs);
  if (joint > view.own.credits) return { kind: "single" as const };
  return {
    kind: "backup" as const,
    joint,
    local: total(local),
    distinctFamilies: types.size > 1,
  };
}
