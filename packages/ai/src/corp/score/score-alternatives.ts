import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, PlayerView, VisibleCard } from "@netgrid/shared";
import { requireAgendaPointsWhenScored } from "../../runtime/visible-agenda-facts";
import { readCorpAgendaInstallTiming } from "../../actions/corp-agenda-install-score-horizon";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { CorpAgendaWindowRisk } from "../defense/corp-agenda-window-risk";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { placementDeadline } from "./score-placement-deadline";
import { heldScoreOperations } from "./score-placement";
import { scoreFundingWindow, scoringTurns } from "./score-funding-windows";
import { corpConditionalScoreCreditReserve } from "./score-protection-needs";

export function restrictedRezSource(view: Pick<PlayerView, "servers" | "own">) {
  return (
    !!view.own.installRezOnlyCredits ||
    [
      ...view.own.scoreArea,
      ...view.servers.flatMap((s) =>
        visibleInstalledRoot(s).filter((c) => c.rezzed),
      ),
    ].some(
      (c) =>
        c.known &&
        c.definitionId !== undefined &&
        planningCardByDefinitionId(
          c.definitionId,
        )?.engine.restrictedHostedCreditSource?.usableFor.includes("rez_ice"),
    )
  );
}

const unavailable = <R extends string>(reason: R) => ({
  status: "open" as const,
  reason,
});

export function agendaTerms(current: AiDecisionInput, card: VisibleCard) {
  if (restrictedRezSource(current.playerView))
    return unavailable("payment_source");
  return visibleTerms(current, card);
}

function visibleTerms(current: AiDecisionInput, card: VisibleCard) {
  const view = current.playerView;
  const { advancementRequirement: required, agendaPoints: points } = card;
  if (
    !card.known ||
    card.type !== "agenda" ||
    required === undefined ||
    points === undefined ||
    !Number.isSafeInteger(required) ||
    required < 0 ||
    !Number.isSafeInteger(points) ||
    points < 0
  )
    return unavailable("agenda_terms");

  const advance = Math.max(0, required - (card.advancementCounters ?? 0));
  // Evaluate the Corp's score reward. Access elsewhere still uses printed
  // steal points, including for a card that wins on scoring alone.
  const reward = requireAgendaPointsWhenScored(
    current,
    card,
    required,
    Math.max(required, card.advancementCounters ?? 0),
  );
  const afterScore = corpConditionalScoreCreditReserve(
    current,
    card,
    view.own.agendaPoints + reward >= view.agendaPointsToWin,
  );
  return { status: "known" as const, points: reward, advance, afterScore };
}

// The Engine certifies any wait after installation on the current offers.
// This rule follows the card to any site. No future server is assumed.
export function scoreDelayOnInstall(input: AiDecisionInput, agenda: string) {
  let delay: boolean | undefined;
  for (const action of input.legalActions) {
    if (action.type !== "install_card" || action.source !== agenda) continue;
    if (!readCorpAgendaInstallTiming(input, action)) return;
    const blocked =
      action.payload?.agendaInstallScoreHorizonQuoteScoreTimingBlockedThisTurn;
    if (blocked !== undefined && blocked !== true) return;
    if (delay !== undefined && delay !== (blocked === true)) return;
    delay = blocked === true;
  }
  return delay;
}

// The root agenda remains the beneficiary even when another module
// executes this step. Custody proves protection only. A payout can never
// finance the route whose completion triggers it.
export function scoreObjective(project: CorpScoreProjectSignal) {
  const custody = project.safekeeping;
  if (custody)
    return {
      kind: "safekeeping" as const,
      protection: custody.minimumProtectionCredits,
      futureScore: custody.futureScoreCredits ?? null,
    };
  const fixed = project.sameTurnConversionResourceCost;
  const generated = project.sameTurnConversionGeneratedActionCost;
  const reserve = project.continuationReserve;
  return {
    kind: "scoring" as const,
    wins: project.terminalScore,
    due:
      project.installDevelopment?.advancesDue ??
      project.deferredAdvanceBudget?.advancesDue ??
      null,
    conversion: fixed
      ? { clicks: fixed.clicks, credits: fixed.credits, generated: 0 }
      : generated
        ? {
            clicks: generated.clicksSpent,
            credits: generated.credits,
            generated: generated.clicksGenerated,
          }
        : null,
    beforePayout:
      project.sameTurnConversionCreditHorizon?.creditsBeforeScorePayout ?? null,
    continuation: reserve
      ? {
          advance: reserve.remainingAdvancementCounters,
          next: reserve.requiredCreditsBeforeNextCorpTurn,
          second: reserve.requiredCreditsForSecondCorpTurn ?? null,
        }
      : null,
    uncertainty: project.uncertainty?.reason ?? null,
  };
}

// A reached Runner window is a budget, never a promise that a card
// survives or that an installation at some future site will be offered.
export function scoreBudget(
  original: AiDecisionInput,
  view: Omit<PlayerView, "legalActions" | "publicEvents">,
) {
  if (
    view.activeSide !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    view.stateVersion <= original.playerView.stateVersion
  )
    return unavailable("runner_window");
  if (view.own.corpEndTurnCreditObligation?.creditsDue)
    return unavailable("settlement");
  if (restrictedRezSource(view)) return unavailable("payment_source");
  const turns = view.own.corpFutureFlexibleClicks;
  const draws = scoringTurns(view);
  if (!turns || draws === undefined) return unavailable("turn_budget");
  const current: AiDecisionInput = {
    ...original,
    playerView: { ...view, legalActions: [], publicEvents: [] },
    legalActions: [],
    eventTail: [],
  };
  return {
    status: "known" as const,
    current,
    turns,
    draws,
    gainDebt: view.own.corpCreditGainDebt ?? 0,
  };
}

// Bind each calculation to the exact visible copy and location first.
// Only scalars leave this inspection. The owner and the execution binding
// retain the identity, even when two cards have identical terms.
export function scoreAlternatives(
  original: AiDecisionInput,
  view: Omit<PlayerView, "legalActions" | "publicEvents">,
  risk: Extract<CorpAgendaWindowRisk, { knowledge: "known" }>,
) {
  const budget = scoreBudget(original, view);
  if (budget.status === "open") return budget;
  const { current, turns, draws, gainDebt } = budget;
  const jointRez = risk.jointRezCredits;
  const free = view.own.credits - jointRez;
  if (free < 0) return unavailable("defense_budget");
  const operations = heldScoreOperations(current);
  function inspect(
    card: VisibleCard,
    placement: "installed" | "from_hq" | "from_hq_delayed",
    site: string,
  ) {
    const terms = visibleTerms(current, card);
    if (terms.status === "open") return terms;
    const { advance, afterScore, points } = terms;
    const p = risk.servers.find((s) => s.serverId === site)?.accessProbability;
    const deadline =
      operations.length && placement !== "from_hq_delayed"
        ? placementDeadline(
            current,
            card,
            view.own.gripOrHq,
            advance,
            Number(placement === "from_hq"),
            free - afterScore,
            0,
          )
        : undefined;
    return {
      ...terms,
      ...(deadline ? { deadline } : {}),
      placement,
      counters: card.advancementCounters ?? 0,
      wins: view.own.agendaPoints + points >= view.agendaPointsToWin,
      access: p ? p.numerator / p.denominator : null,
      ...scoreFundingWindow({
        operations,
        advance,
        placement,
        balance: free - advance - afterScore,
        clicks: turns,
        draws,
        gainDebt,
      }),
    };
  }
  type Quote = Extract<ReturnType<typeof inspect>, { status: "known" }>;
  const installed: Quote[] = [];
  for (const site of view.servers) {
    for (const card of visibleInstalledRoot(site)) {
      if (!card.known || card.type !== "agenda") continue;
      const plan = inspect(card, "installed", site.id);
      if (plan.status === "open") return plan;
      installed.push(plan);
    }
  }
  type HeldQuote =
    | ReturnType<typeof inspect>
    | { status: "open"; reason: "no_standard_install" | "install_timing" };
  const held: HeldQuote[] = [];
  for (const card of view.own.gripOrHq) {
    if (!card.known || card.type !== "agenda") continue;
    const agenda = card.instanceId;
    if (
      !original.legalActions.some(
        (a) =>
          a.type === "install_card" &&
          a.source === agenda &&
          a.payload?.placement === "root" &&
          !a.payload.rootReplacement &&
          a.costs.length === 1 &&
          a.costs[0]!.clicks === 1 &&
          (a.costs[0]!.credits ?? 0) === 0,
      )
    ) {
      held.push(unavailable("no_standard_install"));
      continue;
    }
    const delay = scoreDelayOnInstall(original, agenda);
    held.push(
      delay === undefined
        ? unavailable("install_timing")
        : inspect(card, delay ? "from_hq_delayed" : "from_hq", "hq"),
    );
  }
  return {
    status: "known" as const,
    installed,
    held,
    turns,
    draws,
    jointRez,
    free,
    gainDebt,
  };
}
