import { decisionScopeValue } from "../../decision-derived-cache";
import { recordRunPair, runEconomy, type RunEconomy, type RunPair } from "./agenda-run-economy";
import { legalActionResourceCost } from "../../runtime/action-cost";
import { readCorpIceInstallFacts } from "./ice-install-facts";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import {
  type CorpTurnForecast,
  visibleRunnerNextTurnPreparationCreditGain,
  visibleRunnerPreparationIncomePerClick,
} from "@netgrid/engine";
import type { AiDecisionInput, CorpRunnerWindowRiskProjection } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { corpServerProtectionClaims } from "./corp-server-protection-reserve";
import {
  assessBestFundedCorpScoreProtection,
  type CorpBestFundedScoreProtectionInput,
} from "../../runtime/corp-funded-score-protection";
import {
  type CorpAccessPathLedger,
  type ExactProbability,
  compareExactProbabilities,
  UNQUOTED_IN_RUN_INSTALL,
  visibleRunnerInRunStackInstallPotential,
} from "../../runtime/corp-score-protection-assessment";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import {
  type AccessAttack,
  type VacantSites,
  agendaAccessEntries,
  agendaRunStarts,
  boundAgendaAccess,
} from "./agenda-access-budget";
import { corpRunnerRiskWindowViews, hasCorpActionRiskProjection, readCorpActionRiskProjection } from "./corp-action-risk-projection";
import {
  agendaAccessRecorder,
  type AgendaAccessObservation,
} from "./agenda-access-observation";

export type CorpAgendaWindowRisk =
  | {
      knowledge: "unknown";
      stateVersion: number;
      reason: string;
    }
  | {
      knowledge: "known";
      stateVersion: number;
      horizon: "next_runner_turn";
      /** Upper bounds on access exposure, never a steal or win probability. */
      maximumAccessiblePoints: number;
      conditionalPointExposure: number;
      terminalAccessPossible: boolean;
      runnerClicks: number;
      runnerCredits: number;
      reservedScoreCredits: number;
      jointRezCredits: number;
      servers: Array<{
        serverId: string;
        accessProbability: ExactProbability;
        conditionalExpectedPoints: number;
        maximumPoints: number;
      }>;
      uncertainties: string[];
    };

// Optional local explanation only. Keep the strategic risk object unchanged.
export type AgendaRiskObstacle =
  | {
      kind: "protection";
      server: string;
      preparationClicks: number;
      evidence: string[];
      inRunInstallers: { source: string; title: string | null }[];
      effects: {
        source: string;
        title: string | null;
        active: boolean;
        kind: string;
      }[];
    }
  | {
      kind: "joint_budget";
      available: number;
      reserve: number;
      rez: number;
      shortfall: number;
      items: { source: string; server: string; credits: number }[];
    };
export type AgendaRiskNotes = WeakMap<CorpAgendaWindowRisk, AgendaRiskObstacle> & {
  // Only for the private install/wait comparison. Other users of
  // obstacle notes (including draw pricing) need no path recording.
  access?: WeakMap<CorpAgendaWindowRisk, AgendaAccessObservation>;
  vacantPairs?: RunPair[];
  economy?: WeakMap<CorpAgendaWindowRisk, RunEconomy> & {
    captureRezScenarios?: true;
  };
};
// Optional receipt for private re-pricing. This is the union actually used
// in the upper bound, not a plan to activate every eligible ICE.
export type AgendaRezLedger = WeakMap<
  CorpAgendaWindowRisk,
  ReadonlyMap<string, number>
>;

/** Defense-owned finite access bound. Distinct runs share one cash and click
 * budget. Central inventory and installed agendas cap repeat-access payoff.
 * It deliberately does not predict the opponent's chosen target or steals. */
export function assessCorpAgendaWindowRisk(
  input: AiDecisionInput,
  reservedScoreCredits = 0,
  eligibleRezSources?: ReadonlySet<string>,
  notes?: AgendaRiskNotes,
  ledger?: AgendaRezLedger,
  // Quote requested vacant targets together with the occupied ones. They
  // contribute activation costs but no points to access combinations.
  vacantSite?: VacantSites,
): CorpAgendaWindowRisk {
  return assessBudget(
    input,
    reservedScoreCredits,
    eligibleRezSources,
    notes,
    ledger,
    vacantSite,
  );
}

/** All publicly certified Runner-window alternatives must give the same
 * access and joint-reserve bounds. Credits may differ; expose the maximum
 * as a bound (not a selected future response). Never return a branch-specific
 * payment ledger for an unresolved opponent choice. */
export function assessBoundCorpRunnerWindowRisk(
  input: AiDecisionInput,
  window: CorpRunnerWindowRiskProjection | undefined,
  reservedScoreCredits: number,
  eligibleRezSources?: ReadonlySet<string>,
  notes?: AgendaRiskNotes,
  ledger?: AgendaRezLedger,
  vacantSite?: VacantSites,
): CorpAgendaWindowRisk {
  const unknown = (reason: string): CorpAgendaWindowRisk => ({
    knowledge: "unknown", stateVersion: input.playerView.stateVersion, reason,
  });
  const views = corpRunnerRiskWindowViews(window);
  if (!views.length) return unknown(window && !window.complete ? window.reason : "runner_window_unknown");
  if (views.length > 1 && ledger) return unknown("public_reserve_trade_payment_ledger_unresolved");
  const risks = views.map((view) => assessCorpAgendaWindowRisk({
    ...input, playerView: { ...view, legalActions: [], publicEvents: [] }, legalActions: [],
  }, reservedScoreCredits, eligibleRezSources, views.length === 1 ? notes : undefined, ledger, vacantSite));
  if (risks.length === 1) return risks[0]!;
  const known = risks.filter((risk): risk is Extract<CorpAgendaWindowRisk, { knowledge: "known" }> => risk.knowledge === "known");
  if (known.length !== risks.length) return unknown("public_reserve_trade_access_unknown");
  const signature = (risk: typeof known[number]) => {
    const { runnerCredits: _cash, ...facts } = risk;
    return JSON.stringify(facts);
  };
  if (!known.every((risk) => signature(risk) === signature(known[0]!)))
    return unknown("public_reserve_trade_access_differs");
  const maximumCash = Math.max(...known.map((risk) => risk.runnerCredits));
  return {
    ...known[0]!,
    runnerCredits: maximumCash,
    uncertainties: [...known[0]!.uncertainties, "public_reserve_trade_all_alternatives_agree_credit_upper_bound"],
  };
}

/** Reprice an existing funded terminal reserve only when a current permanent
 * root-ICE support rez proves the very same next Runner window still has zero
 * access. The old cash-only claim cannot price its own change to ICE quotes. */
export function corpPersistentRezTerminalReserveAfterAction(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  reservedScoreCredits: number,
): number | undefined {
  const view = input.playerView;
  const cost = candidate.costProfile;
  const actions = currentLegalActionsById(input);
  const action = actions.get(candidate.actionId);
  if (
    input.side !== "corp" ||
    view.activeSide !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.run ||
    view.pendingChoice ||
    view.own.clicks !== 0 ||
    (view.own.installRezOnlyCredits ?? 0) !== 0 ||
    (view.own.corpCreditGainDebt ?? 0) !== 0 ||
    candidate.stateVersion !== view.stateVersion ||
    candidate.actorSide !== "corp" ||
    candidate.semanticActionType !== "corp_window.rez" ||
    candidate.legalActionRef.actionId !== candidate.actionId ||
    candidate.actionType !== "rez_card" ||
    action?.type !== "rez_card" ||
    action.payload?.rootRez !== true ||
    action.payload.cardId !== action.source ||
    candidate.sourceCardInstanceId !== action.source ||
    cost.costKnownStatus !== "known" ||
    cost.clickCost !== 0 ||
    cost.paidBy !== "corp" ||
    cost.additionalCosts.length !== 0 ||
    !Number.isSafeInteger(cost.creditCost) ||
    !cost.creditCost ||
    cost.creditCost < 0 ||
    view.own.credits < cost.creditCost ||
    action.costs.length !== 1 ||
    Object.keys(action.costs[0]!).length !== 1 ||
    action.costs[0]!.credits !== cost.creditCost ||
    !Number.isSafeInteger(reservedScoreCredits) ||
    reservedScoreCredits < 0 ||
    candidate.economyProjection?.kind !== "non_economy" ||
    candidate.economyProjection.creditRestriction !== "general" ||
    candidate.economyProjection.creditCost !== cost.creditCost ||
    candidate.economyProjection.clickCost !== 0 ||
    (candidate.economyProjection.grossLiquidCreditGain ?? 0) !== 0 ||
    (candidate.economyProjection.netLiquidCreditGain ?? 0) > 0 ||
    candidate.economyProjection.restrictedCreditPayout ||
    action.targetRequirements.length !== 0 ||
    (action.choiceRequirements?.length ?? 0) !== 0
  )
    return undefined;
  const server = view.servers.find((s) => s.id === action.payload?.serverId);
  const source = server?.root.find((c) => c.instanceId === action.source);
  if (
    !source?.known ||
    source.rezzed ||
    typeof source.definitionId !== "number" ||
    source.definitionId !== candidate.sourceDefinitionId ||
    (source.type !== "asset" && source.type !== "upgrade")
  )
    return undefined;
  const spec = planningCardByDefinitionId(source.definitionId);
  if (
    !spec ||
    spec.engine.variableRez ||
    spec.engine.rezTargetBinding ||
    spec.engine.lifecycle?.on_rez?.length ||
    !spec.engine.modifiers?.some(
      (m) =>
        (m.kind === "ice_strength" || m.kind === "rez_cost") &&
        m.activeWhile === "rezzed" &&
        m.sourceZone === "corp_root",
    )
  )
    return undefined;
  const wait = [...actions.values()].find(
    (a) => a.type === "end_turn" && a.source === "game_rule",
  );
  if (
    !wait ||
    !hasCorpActionRiskProjection(input, wait) ||
    !hasCorpActionRiskProjection(input, action)
  )
    return undefined;
  const waitQuote = readCorpActionRiskProjection(input, wait);
  const rezQuote = readCorpActionRiskProjection(input, action);
  if (
    !waitQuote.complete ||
    !waitQuote.runnerWindow.complete ||
    !rezQuote.complete ||
    !rezQuote.runnerWindow.complete
  )
    return undefined;
  const next = rezQuote.projectedView;
  const before = waitQuote.runnerWindow.projectedView;
  const after = rezQuote.runnerWindow.projectedView;
  const paidCredits = view.own.credits - cost.creditCost;
  if (
    next.activeSide !== "corp" ||
    next.timingPoint !== view.timingPoint ||
    next.turnSerial !== view.turnSerial ||
    next.own.credits !== paidCredits ||
    next.own.clicks !== 0 ||
    before.own.credits !== view.own.credits ||
    after.own.credits !== paidCredits ||
    (next.own.installRezOnlyCredits ?? 0) !== 0 ||
    (before.own.installRezOnlyCredits ?? 0) !== 0 ||
    (after.own.installRezOnlyCredits ?? 0) !== 0 ||
    (next.own.corpCreditGainDebt ?? 0) !== 0 ||
    (before.own.corpCreditGainDebt ?? 0) !== 0 ||
    (after.own.corpCreditGainDebt ?? 0) !== 0 ||
    before.turnSerial !== (view.turnSerial ?? 0) + 1 ||
    after.turnSerial !== before.turnSerial ||
    before.activeSide !== "runner" ||
    after.activeSide !== "runner" ||
    [next, before, after].some((v) => v.pendingChoice || v.run) ||
    before.timingPoint !== "runner_action.main" ||
    after.timingPoint !== before.timingPoint ||
    ![next, after].every((v) =>
      v.servers.some(
        (s) =>
          s.id === server!.id &&
          s.root.some(
            (c) =>
              c.instanceId === source.instanceId &&
              c.known &&
              c.rezzed === true &&
              c.definitionId === source.definitionId,
          ),
      ),
    )
  )
    return undefined;
  const projectedInput = (projectedView: typeof before): AiDecisionInput => ({
    ...input,
    legalActions: [],
    playerView: { ...projectedView, legalActions: [], publicEvents: [] },
  });
  const waitInput = projectedInput(before);
  const rezInput = projectedInput(after);
  const notes: AgendaRiskNotes = new WeakMap();
  const waitRisk = assessCorpAgendaWindowRisk(
    waitInput,
    reservedScoreCredits,
    undefined,
    notes,
  );
  const rezRisk = assessCorpAgendaWindowRisk(
    rezInput,
    reservedScoreCredits,
    undefined,
    notes,
  );
  if (
    waitRisk.knowledge === "unknown" &&
    rezRisk.knowledge === "unknown" &&
    waitRisk.reason === "joint_defense_and_score_budget_unfunded" &&
    rezRisk.reason === waitRisk.reason
  ) {
    return repriceFundedTerminalClaimInTwoSourceBudget(
      input,
      waitInput,
      rezInput,
      reservedScoreCredits,
      notes.get(waitRisk),
      notes.get(rezRisk),
    );
  }
  if (
    waitRisk.knowledge !== "known" ||
    rezRisk.knowledge !== "known" ||
    waitRisk.maximumAccessiblePoints !== 0 ||
    rezRisk.maximumAccessiblePoints !== 0 ||
    waitRisk.conditionalPointExposure !== 0 ||
    rezRisk.conditionalPointExposure !== 0 ||
    waitRisk.terminalAccessPossible ||
    rezRisk.terminalAccessPossible ||
    waitRisk.runnerCredits !== rezRisk.runnerCredits ||
    waitRisk.runnerClicks !== rezRisk.runnerClicks ||
    waitRisk.servers.length !== rezRisk.servers.length ||
    rezRisk.jointRezCredits + reservedScoreCredits > paidCredits ||
    !waitRisk.servers.every(
      (s) =>
        s.accessProbability.numerator === 0 &&
        rezRisk.servers.some(
          (t) =>
            t.serverId === s.serverId &&
            t.maximumPoints === s.maximumPoints &&
            t.conditionalExpectedPoints === s.conditionalExpectedPoints &&
            t.accessProbability.numerator === 0,
        ),
    )
  )
    return undefined;
  const prior = corpServerProtectionClaims(input, undefined, {
    centralOnly: true,
    availableCorpCredits: view.own.credits,
    includeMaterialTax: false,
    terminalOnly: true,
  });
  if (
    prior.unknownServerIds.length ||
    !prior.claims.length ||
    !prior.claims.every(
      (c) =>
        c.terminal &&
        waitRisk.servers.some((s) => s.serverId === c.serverId) &&
        rezRisk.servers.some((s) => s.serverId === c.serverId),
    )
  )
    return undefined;
  return rezRisk.jointRezCredits + reservedScoreCredits;
}

/** An unfunded union is not a safe board. For the finite case of exactly one
 * optional ICE on each of the only two relevant entry forts, preserve the
 * original full terminal stop at its real new cost only if every affordable
 * alternative is independently known and no worse in the same next window. */
function repriceFundedTerminalClaimInTwoSourceBudget(
  input: AiDecisionInput,
  wait: AiDecisionInput,
  after: AiDecisionInput,
  reserve: number,
  oldBudget: AgendaRiskObstacle | undefined,
  newBudget: AgendaRiskObstacle | undefined,
): number | undefined {
  if (
    oldBudget?.kind !== "joint_budget" ||
    newBudget?.kind !== "joint_budget" ||
    oldBudget.reserve !== reserve ||
    newBudget.reserve !== reserve ||
    oldBudget.available !== wait.playerView.own.credits ||
    newBudget.available !== after.playerView.own.credits ||
    oldBudget.items.length !== 2 ||
    newBudget.items.length !== 2 ||
    newBudget.shortfall >= oldBudget.shortfall ||
    newBudget.shortfall <= 0
  )
    return undefined;
  const oldEntries = agendaAccessEntries(wait).entries;
  const newEntries = agendaAccessEntries(after).entries;
  if (oldEntries?.length !== 2 || newEntries?.length !== 2) return undefined;
  const paired = (["hq", "rd"] as const).map((fort) => {
    const oldEntry = oldEntries.find((e) => e.server.id === fort);
    const newEntry = newEntries.find((e) => e.server.id === fort);
    if (
      !oldEntry ||
      !newEntry ||
      oldEntry.routes.length !== 1 ||
      newEntry.routes.length !== 1
    )
      return;
    const [a] = oldEntry.routes,
      [b] = newEntry.routes;
    if (
      !a ||
      !b ||
      a.entry !== fort ||
      b.entry !== fort ||
      a.access !== fort ||
      b.access !== fort ||
      a.clicks !== 1 ||
      b.clicks !== 1 ||
      a.overload ||
      b.overload ||
      a.count !== b.count ||
      a.exposure.maximumPoints !== b.exposure.maximumPoints ||
      a.exposure.expectedPoints !== b.exposure.expectedPoints
    )
      return;
    const oldIce = oldEntry.server.ice.filter((c) => !c.rezzed);
    const newIce = newEntry.server.ice.filter((c) => !c.rezzed);
    if (
      oldIce.length !== 1 ||
      newIce.length !== 1 ||
      !oldIce[0]?.known ||
      !newIce[0]?.known ||
      oldIce[0].instanceId !== newIce[0].instanceId ||
      oldIce[0].definitionId !== newIce[0].definitionId
    )
      return;
    const source = oldIce[0].instanceId;
    const oldItem = oldBudget.items.find(
      (i) => i.server === fort && i.source === source,
    );
    const newItem = newBudget.items.find(
      (i) => i.server === fort && i.source === source,
    );
    if (
      !oldItem ||
      !newItem ||
      newItem.credits > oldItem.credits ||
      oldItem.credits + reserve > oldBudget.available ||
      newItem.credits + reserve > newBudget.available
    )
      return;
    const [oldQuote, newQuote] = [
      oldIce[0].effectiveRezCostQuote,
      newIce[0].effectiveRezCostQuote,
    ];
    const bound = (q: typeof oldQuote, version: number, credits: number) =>
      q?.complete === true &&
      q.costKind === "fixed" &&
      q.context === "installed" &&
      q.cardId === source &&
      q.targetServerId === fort &&
      q.projectedServerId === fort &&
      q.expiresAtStateVersion === version &&
      q.mandatoryAdditionalCosts.agendaPoints === 0 &&
      q.finalCredits === credits;
    if (
      !bound(oldQuote, wait.playerView.stateVersion, oldItem.credits) ||
      !bound(newQuote, after.playerView.stateVersion, newItem.credits)
    )
      return;
    return {
      fort,
      source,
      oldCredits: oldItem.credits,
      newCredits: newItem.credits,
    };
  });
  const [hq, rd] = paired;
  if (
    !hq ||
    !rd ||
    hq.source === rd.source ||
    hq.oldCredits + rd.oldCredits !== oldBudget.rez ||
    hq.newCredits + rd.newCredits !== newBudget.rez ||
    oldBudget.rez + reserve <= oldBudget.available ||
    newBudget.rez + reserve <= newBudget.available
  )
    return undefined;
  const claim = (i: AiDecisionInput) => {
    const claims = corpServerProtectionClaims(i, undefined, {
      centralOnly: true,
      availableCorpCredits: i.playerView.own.credits,
      includeMaterialTax: false,
      terminalOnly: true,
    });
    if (claims.unknownServerIds.length || claims.claims.length !== 1) return;
    const c = claims.claims[0]!;
    if (!c.terminal || c.effect || c.encounterPayment || c.iceIds.length !== 1)
      return;
    return c;
  };
  const prior = claim(input),
    oldClaim = claim(wait),
    nextClaim = claim(after);
  if (!prior || !oldClaim || !nextClaim) return undefined;
  const retained = [hq, rd].find(
    (x) => x.fort === prior.serverId && x.source === prior.iceIds[0],
  );
  if (
    !retained ||
    prior.credits !== retained.oldCredits ||
    ![oldClaim, nextClaim].every(
      (c) =>
        c.serverId === retained.fort &&
        c.iceIds[0] === retained.source &&
        c.expectedPoints === prior.expectedPoints,
    ) ||
    oldClaim.credits !== retained.oldCredits ||
    nextClaim.credits !== retained.newCredits
  )
    return undefined;
  for (const option of [undefined, hq, rd]) {
    const ids = new Set(option ? [option.source] : []);
    const a = assessCorpAgendaWindowRisk(wait, reserve, ids);
    const b = assessCorpAgendaWindowRisk(after, reserve, ids);
    if (
      a.knowledge !== "known" ||
      b.knowledge !== "known" ||
      a.runnerClicks !== b.runnerClicks ||
      a.runnerCredits !== b.runnerCredits ||
      a.maximumAccessiblePoints < b.maximumAccessiblePoints ||
      a.conditionalPointExposure < b.conditionalPointExposure ||
      (!a.terminalAccessPossible && b.terminalAccessPossible) ||
      a.jointRezCredits !== (option?.oldCredits ?? 0) ||
      b.jointRezCredits !== (option?.newCredits ?? 0) ||
      a.uncertainties.length !== b.uncertainties.length ||
      !a.uncertainties.every((u) => b.uncertainties.includes(u)) ||
      a.servers.length !== 2 ||
      b.servers.length !== 2 ||
      !a.servers.every((s) => {
        const t = b.servers.find((x) => x.serverId === s.serverId);
        const change =
          t &&
          compareExactProbabilities(t.accessProbability, s.accessProbability);
        return (
          t &&
          t.maximumPoints === s.maximumPoints &&
          t.conditionalExpectedPoints === s.conditionalExpectedPoints &&
          (change === -1 || change === 0)
        );
      })
    )
      return undefined;
    if (
      option === retained &&
      ![a, b].every((r) =>
        r.servers.some(
          (s) =>
            s.serverId === retained.fort && s.accessProbability.numerator === 0,
        ),
      )
    )
      return undefined;
  }
  return retained.newCredits + reserve;
}

// Sensitivity at the SAME observed board. The Runner saves repeatable income
// instead of attacking, then has the public base action budget. A finite bank
// can be spent in the attack budget only. No new rig or future command.
export function assessAccessAfterSaving(
  input: AiDecisionInput,
  first: Extract<CorpAgendaWindowRisk, { knowledge: "known" }>,
  ledger: AgendaRezLedger,
  vacantSite?: VacantSites,
) {
  const view = input.playerView;
  const allowed = ledger.get(first);
  if (
    !allowed ||
    first.stateVersion !== view.stateVersion ||
    first.reservedScoreCredits !== 0 ||
    view.activeSide !== "runner" ||
    first.runnerCredits !== view.opponent.credits ||
    first.runnerClicks !== view.opponent.clicks
  )
    throw Error("corp_agenda:unbound_saving_budget");
  const clicks = view.runnerNextTurnBasicClicks;
  const rig = view.opponent.rig;
  if (
    !rig ||
    clicks === undefined ||
    !Number.isSafeInteger(clicks) ||
    clicks <= 0 ||
    view.runnerNextTurnCreditClicks !== clicks - 1
  )
    return;
  const income = visibleRunnerPreparationIncomePerClick(rig);
  const saved = first.runnerClicks * income;
  const credits = first.runnerCredits + saved;
  if (!Number.isSafeInteger(credits))
    throw Error("corp_agenda:saving_overflow");
  // Hold the original union once. No other ICE can take the same credits.
  const probe = assessBudget(
    input,
    view.own.credits - first.jointRezCredits,
    new Set(allowed.keys()),
    undefined,
    ledger,
    vacantSite,
    { clicks, credits, income },
  );
  if (probe.knowledge !== "known") return;
  const charged = ledger.get(probe);
  if (
    !charged ||
    [...charged].some(
      ([id, cost]) => !allowed.has(id) || cost > allowed.get(id)!,
    )
  )
    return;
  const rd = probe.servers.find((s) => s.serverId === "rd")?.accessProbability;
  return {
    saved,
    clicks,
    servers: probe.servers,
    ...(rd
      ? {
          rdAfterSaving: {
            access: rd.numerator / rd.denominator,
            maximum: probe.maximumAccessiblePoints,
            exposure: probe.conditionalPointExposure,
            terminal: probe.terminalAccessPossible,
          },
        }
      : {}),
  };
}

// A held card counts only if it is available now AND still closes the
// saved Runner's route on the repriced endpoint. Keep the first bill even
// if a later protection assessment would choose different layers.
export function heldRdDefense(
  input: AiDecisionInput,
  placement: ReturnType<CorpTurnForecast["wait"]>["heldRdIce"],
  first: Extract<CorpAgendaWindowRisk, { knowledge: "known" }>,
  ledger: AgendaRezLedger,
  saving: { clicks: number; saved: number },
  fort: string,
) {
  if (!placement) return;
  const { source, install, projectedView: view } = placement;
  const allowed = ledger.get(first);
  const rig = view.opponent.rig;
  if (
    !allowed ||
    !rig ||
    view.stateVersion !== first.stateVersion ||
    allowed.has(source)
  )
    return;
  const card = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === source,
  );
  const offers = input.legalActions.filter(
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.placement === "ice" &&
      a.payload.serverId === "rd",
  );
  if (offers.length !== 1) return;
  const action = offers[0]!;
  const facts = readCorpIceInstallFacts(input, action, card, "rd");
  if (
    facts.position !== "not_excluded_by_position" ||
    legalActionResourceCost(action, "credits") !== install ||
    legalActionResourceCost(action, "clicks") !== 1 ||
    action.payload?.postInstallRezQuoteMandatoryAgendaPointCost !== 0 ||
    action.payload.postInstallRezQuoteMandatoryAdditionalCostKind ||
    action.targetRequirements.length ||
    action.choiceRequirements?.length
  )
    return;
  const probe = assessBudget(
    {
      ...input,
      playerView: { ...view, legalActions: [], publicEvents: [] },
      legalActions: [],
      eventTail: [],
    },
    0,
    new Set([...allowed.keys(), source]),
    undefined,
    ledger,
    undefined,
    {
      clicks: saving.clicks,
      credits: first.runnerCredits + saving.saved,
      income: visibleRunnerPreparationIncomePerClick(rig),
    },
  );
  if (
    probe.knowledge !== "known" ||
    probe.terminalAccessPossible ||
    ![fort, "rd"].every((id) =>
      probe.servers.some(
        (s) => s.serverId === id && s.accessProbability.numerator === 0,
      ),
    )
  )
    return;
  const charged = ledger.get(probe);
  if (
    !charged ||
    charged.get(source) !== facts.rezCredits ||
    [...charged].some(
      ([id, cost]) =>
        id !== source && (!allowed.has(id) || cost > allowed.get(id)!),
    )
  )
    return;
  return { install, rez: facts.rezCredits };
}

// The board, score reserve and Runner preparation for each click count are
// fixed for one enumeration. Only the permissions on this fort can affect
// its local quote. The shared bill is still assembled for every subset.
export function bindAgendaDefenseWindow(
  input: AiDecisionInput,
  reserve: number,
  notes: AgendaRiskNotes,
  ledger: AgendaRezLedger,
) {
  const forts = new Map<string, ReturnType<typeof quoteFort>>();
  return (eligible: ReadonlySet<string>) =>
    assessBudget(
      input,
      reserve,
      eligible,
      notes,
      ledger,
      undefined,
      undefined,
      (protection, preparationClicks, paths) => {
        const key = JSON.stringify([
          protection.targetServerId,
          preparationClicks,
          protection.runnerCredits,
          protection.runnerActionsAfterRunStart,
          paths !== undefined,
          protection.serverIce
            .filter((ice) => eligible.has(ice.instanceId))
            .map((ice) => ice.instanceId),
        ]);
        const hit = forts.get(key);
        if (hit) return hit;
        const result = agendaFortQuote(input, protection, notes, paths);
        forts.set(key, result);
        return result;
      },
    );
}

function quoteFort(
  input: CorpBestFundedScoreProtectionInput,
  explain: boolean,
  paths: CorpAccessPathLedger | undefined,
) {
  const subsetEvidence = explain ? new Set<string>() : undefined;
  const quote = assessBestFundedCorpScoreProtection(
    input,
    subsetEvidence,
    paths,
  );
  const variants =
    quote.knowledge === "known" ? paths?.get(quote.protection) : undefined;
  return { quote, subsetEvidence, variants };
}

// One comparison only. Reuse an identical physical entrance across
// siblings. Include the complete visible rig, spendable pools, Engine
// quotes, version and budget. A changed breaker invalidates the key.
export function agendaFortQuote(
  decision: AiDecisionInput,
  input: CorpBestFundedScoreProtectionInput,
  notes: AgendaRiskNotes | undefined,
  paths: CorpAccessPathLedger | undefined,
) {
  if (decision.profileId !== "corp-maestro-v0.1-hard" || !input.serverIce.length)
    return quoteFort(input, !!notes, paths);
  const quotes = decisionScopeValue(quoteFort, () => new Map<string, ReturnType<typeof quoteFort>>());
  if (!quotes) return quoteFort(input, !!notes, paths);
  const { eligibleRezSources, ...facts } = input;
  const key = JSON.stringify([facts, !!paths,
    facts.serverIce.filter(i => !i.rezzed &&
      (!eligibleRezSources || eligibleRezSources.has(i.instanceId)))
      .map(i => i.instanceId)]);
  const found = quotes.get(key);
  if (found) return found;
  const result = quoteFort(input, true, paths);
  quotes.set(key, result);
  return result;
}

function assessBudget(
  input: AiDecisionInput,
  reservedScoreCredits: number,
  eligibleRezSources?: ReadonlySet<string>,
  notes?: AgendaRiskNotes,
  ledger?: AgendaRezLedger,
  vacantSite?: VacantSites,
  saving?: { clicks: number; credits: number; income: number },
  localProtection?: (
    protection: CorpBestFundedScoreProtectionInput,
    preparationClicks: number,
    paths: CorpAccessPathLedger | undefined,
  ) => ReturnType<typeof quoteFort>,
): CorpAgendaWindowRisk {
  const view = input.playerView;
  const unknown = (reason: string): CorpAgendaWindowRisk => ({
    knowledge: "unknown",
    stateVersion: view.stateVersion,
    reason,
  });
  if (view.activeSide === "corp") {
    const end = input.legalActions.find(
      (action) => action.type === "end_turn" && action.source === "game_rule",
    );
    if (!end) return unknown("missing_native_wait_window");
    const closing = readCorpActionRiskProjection(input, end);
    if (!closing.complete && !closing.runnerWindow)
      return unknown(`wait_window:${closing.reason}`);
    if (!corpRunnerRiskWindowViews(closing.runnerWindow).length)
      return unknown(
        `wait_window:${closing.runnerWindow && !closing.runnerWindow.complete ? closing.runnerWindow.reason : "runner_window_unknown"}`,
      );
    return assessBoundCorpRunnerWindowRisk(
      input,
      closing.runnerWindow,
      reservedScoreCredits,
      eligibleRezSources,
      notes,
      ledger,
      vacantSite,
    );
  }
  if (view.activeSide !== "runner" || view.timingPoint !== "runner_action.main")
    return unknown("not_a_native_runner_window");
  const runnerClicks = saving ? saving.clicks : view.opponent.clicks;
  if (
    input.side !== "corp" ||
    !Number.isSafeInteger(runnerClicks) ||
    runnerClicks < 0 ||
    !Number.isSafeInteger(reservedScoreCredits) ||
    reservedScoreCredits < 0 ||
    reservedScoreCredits > view.own.credits ||
    !view.opponent.rig
  )
    return unknown("invalid_window_budget");
  const targets = agendaAccessEntries(input, vacantSite);
  if (!targets.entries) return unknown(targets.reason);
  const creditClicks = Math.max(0, runnerClicks - 1);
  const rig = view.opponent.rig;
  const publicPreparations = visibleRunnerHeapBreakerPreparations(
    input,
    creditClicks,
    { atRunnerTurnStart: true },
  );
  // Public recovery routes include absolute cash after installation.
  // Only a preparation that actually offers one needs its own bound.
  const paths: CorpAccessPathLedger = new WeakMap();
  const rezCosts = new Map<string, number>();
  const serverFacts = new Map<
    string,
    Extract<CorpAgendaWindowRisk, { knowledge: "known" }>["servers"][number]
  >();
  const open = [];
  for (const entry of targets.entries) {
    const blocked = entry.server.statuses?.filter(
      (status) => status.kind === "run_prohibited",
    );
    if (!blocked?.length) {
      const starts = agendaRunStarts(entry.routes, runnerClicks);
      if (!starts) return unknown("run_source_repair_requires_quote");
      for (const [price, routes] of starts)
        open.push({ server: entry.server, price, routes });
      continue;
    }
    // A turn ban on HQ prohibits starting there. It cannot close
    // Archives as another physical way into the very same pile.
    if (
      saving ||
      (runnerClicks > 1 &&
        !blocked.some(
          (status) => status.reason === "access_prohibition_until_turn_end",
        ))
    )
      return unknown("run_entry_release_uncertain");
    for (const { access, exposure } of entry.routes)
      serverFacts.set(access, {
        serverId: access,
        accessProbability: { numerator: 0, denominator: 1 },
        conditionalExpectedPoints: exposure.expectedPoints,
        maximumPoints: exposure.maximumPoints,
      });
  }
  const economy = notes?.economy
    ? runEconomy(saving ? saving.credits : view.opponent.credits, runnerClicks)
    : undefined;
  if (economy && notes?.economy?.captureRezScenarios)
    economy.result.rezScenarios = [];
  const recorder = notes?.access ? agendaAccessRecorder() : undefined;
  const crossRunLimits = new Set<string>();
  let maximumAccessiblePoints = 0;
  let conditionalPointExposure = 0;
  let possibleAfterStop = 0;
  let conditionalAfterStop = 0;
  for (
    let preparationClicks = 0;
    preparationClicks <= creditClicks;
    preparationClicks += 1
  ) {
    const cash = saving
      ? saving.credits +
        visibleRunnerNextTurnPreparationCreditGain(
          rig,
          preparationClicks,
          saving.income,
        )
      : view.opponent.credits +
        visibleRunnerNextTurnPreparationCreditGain(rig, preparationClicks);
    const runSlots = runnerClicks - preparationClicks;
    if (economy && runSlots === 2) economy.result.twoClickCash = cash;
    const prepared =
      preparationClicks === creditClicks
        ? publicPreparations
        : visibleRunnerHeapBreakerPreparations(input, preparationClicks, {
            atRunnerTurnStart: true,
          });
    const attacks: AccessAttack[] = [];
    const afterStop: AccessAttack[] = [];
    for (const { server, price, routes } of open) {
      if (price > cash) continue;
      const availableStarts = routes.filter(
        (route) => route.clicks + (route.repairAfterClicks ?? 0) <= runSlots,
      );
      if (!availableStarts.length) continue;
      if (price && prepared.length)
        return unknown("run_source_repair_preparation_requires_quote");
      const available = cash - price;
      const traceBound = input.profileId === "corp-maestro-v0.1-hard" &&
        server.ice.some(c => c.rezzed && c.effectiveRunQuote?.subroutines.some(s =>
          s.type === "initiate_trace" && s.traceSuccessEffect?.type === "end_run_and_run_lock"));
      if (traceBound) crossRunLimits.add("trace_run_lock_access_upper_bound");
      const protection: CorpBestFundedScoreProtectionInput = {
        ...(traceBound ? { traceAccessUpperBound: true } : {}),
        serverIce: server.ice,
        ...(eligibleRezSources ? { eligibleRezSources } : {}),
        serverRoot: visibleInstalledRoot(server),
        runnerRig: rig,
        runnerDeckCount: view.opponent.deckCount,
        runnerSetAside: view.specialZones?.setAside ?? [],
        ...(view.opponent.memoryUsed === undefined
          ? {}
          : { runnerMemoryUsed: view.opponent.memoryUsed }),
        ...(view.opponent.memoryLimit === undefined
          ? {}
          : { runnerMemoryLimit: view.opponent.memoryLimit }),
        runnerCredits: available,
        runnerActionsAfterRunStart: runSlots - 1,
        runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
        runnerCreditPoolHorizon: saving ? "next_runner_turn" : "current",
        runnerPublicPreparedBreakers: prepared,
        targetServerId: server.id,
        observedAtStateVersion: view.stateVersion,
        availableCorpCredits: view.own.credits,
        availableCorpClicks: view.own.clicks,
        availableCorpAgendaPoints: view.own.agendaPoints,
        scoreReserve: {
          creditBreakdown: [
            { reserveId: "score_window", credits: reservedScoreCredits },
          ],
          hardClickReserve: 0,
        },
        maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      };
      const pointRoute = availableStarts.some(route => route.exposure.maximumPoints);
      const tolls = !preparationClicks && runSlots > 1 && !prepared.length &&
        !traceBound && availableStarts.some(route => route.entry === route.access &&
          !route.overload && route.clicks === 1)
        ? notes?.vacantPairs ?? (economy && (economy.result.repeated ??= []))
        : undefined;
      const accessPaths = runSlots > 1 && (pointRoute || tolls) ? paths : undefined;
      const { quote, subsetEvidence, variants: payments } = localProtection
        ? localProtection(protection, preparationClicks, accessPaths)
        : agendaFortQuote(input, protection, notes, accessPaths);
      if (quote.knowledge !== "known") {
        const failure = unknown(
          `unknown_protection:${server.id}:${quote.unknownReason}`,
        );
        notes?.set(failure, {
          kind: "protection",
          server: server.id,
          preparationClicks,
          evidence: [...quote.evidence],
          inRunInstallers:
            quote.unknownReason === "subset_assessment_unknown" &&
            subsetEvidence?.has(UNQUOTED_IN_RUN_INSTALL)
              ? rig
                  .filter((card) =>
                    visibleRunnerInRunStackInstallPotential(
                      [card],
                      view.opponent.deckCount,
                    ),
                  )
                  .map((card) => ({
                    source: card.instanceId,
                    title: card.title ?? null,
                  }))
              : [],
          effects: server.ice.flatMap((card) =>
            card.known
              ? (card.effectiveRunQuote?.conditionalEncounterEffects ?? []).map(
                  (effect) => ({
                    source: card.instanceId,
                    title: card.title ?? null,
                    active: card.rezzed === true,
                    kind: effect.kind,
                  }),
                )
              : [],
          ),
        });
        return failure;
      }
      for (const cost of quote.selectedRezCosts) {
        if ((cost.agendaPoints ?? 0) > 0)
          return unknown("agenda_point_rez_cost_changes_window");
        rezCosts.set(
          cost.iceInstanceId,
          Math.max(rezCosts.get(cost.iceInstanceId) ?? 0, cost.credits),
        );
      }
      const probability = quote.protection.runnerAccessSuccessProbability;
      // Capture before the zero-access branch. The most effective ICE
      // never appears in a witness for a successful breach.
      economy?.result.rezScenarios?.push({
        server: server.id,
        preparationClicks,
        entryCost: price,
        runnerCredits: available,
        selected: quote.selectedRezCosts.map((c) => ({
          source: c.iceInstanceId,
          credits: c.credits,
        })),
        stops: probability.numerator === 0,
      });
      // Optional cost evidence at an empty site cannot alter the point bound.
      const variants = pointRoute ? payments : undefined;
      if (tolls && typeof payments !== "string" &&
          probability.numerator === probability.denominator) {
        if (payments) {
          for (const p of payments) {
            if (p.probability.numerator !== p.probability.denominator ||
                p.consumed.length || p.lastRunOnly || p.actionsLost || p.breakerUses?.size)
              continue;
            recordRunPair(tolls, server.id, cash,
              p.pay ? price : cash - p.remaining, p.pay);
          }
        } else if (!quote.protection.spentBreakerIds?.length &&
            !quote.protection.runnerActionsLost) {
          recordRunPair(tolls, server.id, cash,
            cash - quote.protection.runnerCreditsRemainingOnBestAccessPath);
        }
      }
      if (typeof variants === "string") return unknown(`cross_run_${variants}`);
      if (runSlots > 1 && probability.numerator > 0) {
        if (prepared.length)
          crossRunLimits.add("cross_run_preparation_cash_cost_relaxed");
        if (!variants && quote.protection.spentBreakerIds?.length)
          return unknown("cross_run_prepared_breaker_availability_uncertain");
        if (
          probability.numerator !== probability.denominator ||
          variants?.some(
            (v) => v.probability.numerator !== v.probability.denominator,
          )
        )
          crossRunLimits.add("cross_run_random_break_cash_cost_relaxed");
      }
      const pathsToEntry = variants ?? [
        {
          probability,
          remaining: quote.protection.runnerCreditsRemainingOnBestAccessPath,
          consumed: [],
        },
      ];
      for (const route of availableStarts) {
        const { access, exposure } = route;
        const previous = serverFacts.get(access);
        const order =
          previous &&
          compareExactProbabilities(probability, previous.accessProbability);
        // Report one coherent single attack per reached pile. A better
        // access probability cannot borrow a different route's depth.
        if (
          !route.repairAfterClicks &&
          (!previous ||
            order === 1 ||
            (order === 0 &&
              exposure.expectedPoints > previous.conditionalExpectedPoints))
        )
          serverFacts.set(access, {
            serverId: access,
            accessProbability: probability,
            conditionalExpectedPoints: exposure.expectedPoints,
            maximumPoints: exposure.maximumPoints,
          });
        if (!exposure.maximumPoints) continue;
        if (quote.protection.possibleOverloadStop && route.clicks < runSlots)
          afterStop.push({
            route,
            cost: price,
            consumed: [],
            pointExposure: exposure.expectedPoints,
          });
        if (probability.numerator === 0) continue;
        const rezPlan = economy
          ? quote.selectedRezCosts.map((cost) => ({
              source: cost.iceInstanceId,
              credits: cost.credits,
            }))
          : [];
        for (const path of pathsToEntry) {
          if (!Number.isSafeInteger(path.remaining) || path.remaining < 0)
            return unknown("invalid_runner_path_balance");
          attacks.push({
            route,
            ...(economy
              ? {
                  charge: {
                    status:
                      !prepared.length && !traceBound &&
                      (variants || !quote.protection.spentBreakerIds?.length) &&
                      path.probability.numerator ===
                        path.probability.denominator &&
                      (path.pay || path.remaining <= available)
                        ? ("measured" as const)
                        : ("uncertain" as const),
                    runOnly: protection.runnerRunOnlyCredits ?? 0,
                    rezPlan,
                    ...(path.initialPools
                      ? { initial: path.initialPools }
                      : {}),
                  },
                }
              : {}),
            consumed: path.consumed,
            ...(path.actionsLost ? { actionsLost: path.actionsLost } : {}),
            ...(path.lastRunOnly ? { lastRunOnly: true } : {}),
            ...(path.breakerUses ? { breakerUses: path.breakerUses } : {}),
            ...(path.pay ? { pay: path.pay } : {}),
            cost:
              price +
              (path.pay ||
              prepared.length ||
              path.probability.numerator !== path.probability.denominator
                ? 0
                : Math.max(0, available - path.remaining)),
            pointExposure:
              (exposure.expectedPoints * path.probability.numerator) /
              path.probability.denominator,
          });
        }
      }
    }
    const sample = recorder?.sample();
    const bound = boundAgendaAccess(
      attacks,
      runSlots,
      cash,
      rig,
      sample,
      economy,
    );
    if (!bound) return unknown("access_combination_search_bound_exceeded");
    if (bound.reason !== undefined) return unknown(bound.reason);
    if (recorder && sample)
      recorder.keep(
        sample,
        preparationClicks,
        bound.maximum > maximumAccessiblePoints,
        bound.exposure > conditionalPointExposure,
      );
    maximumAccessiblePoints = Math.max(maximumAccessiblePoints, bound.maximum);
    conditionalPointExposure = Math.max(
      conditionalPointExposure,
      bound.exposure,
    );
    if (afterStop.length) {
      // A stopped attempt costs at least one action. Test whether
      // ignoring that entry's protection afterwards could raise either
      // bound. This deliberately generous probe never certifies a route.
      const probe = boundAgendaAccess(
        [...attacks, ...afterStop],
        runSlots - 1,
        cash,
        rig,
      );
      if (!probe || probe.reason !== undefined)
        return unknown("cross_run_defender_overload");
      possibleAfterStop = Math.max(possibleAfterStop, probe.maximum);
      conditionalAfterStop = Math.max(conditionalAfterStop, probe.exposure);
    }
  }
  const jointRezCredits = [...rezCosts.values()].reduce(
    (sum, cost) => sum + cost,
    0,
  );
  if (jointRezCredits + reservedScoreCredits > view.own.credits) {
    const failure = unknown("joint_defense_and_score_budget_unfunded");
    // Exactly the union used above. A physical ICE that covers several
    // preparation scenarios is charged once at its largest selected cost.
    if (notes) {
      const items = Array.from(rezCosts, ([source, credits]) => {
        const forts = view.servers.filter((s) =>
          s.ice.some((c) => c.instanceId === source),
        );
        if (forts.length !== 1) throw Error("corp_window:unbound_rez_source");
        return { source, server: forts[0]!.id, credits };
      });
      notes.set(failure, {
        kind: "joint_budget",
        available: view.own.credits,
        reserve: reservedScoreCredits,
        rez: jointRezCredits,
        shortfall: jointRezCredits + reservedScoreCredits - view.own.credits,
        items,
      });
    }
    return failure;
  }
  if (
    possibleAfterStop > maximumAccessiblePoints ||
    conditionalAfterStop > conditionalPointExposure
  )
    return unknown("cross_run_defender_overload");
  const result: CorpAgendaWindowRisk = {
    knowledge: "known",
    stateVersion: view.stateVersion,
    horizon: "next_runner_turn",
    maximumAccessiblePoints,
    conditionalPointExposure,
    terminalAccessPossible:
      maximumAccessiblePoints >=
      view.agendaPointsToWin - view.opponent.agendaPoints,
    runnerClicks,
    runnerCredits: saving ? saving.credits : view.opponent.credits,
    reservedScoreCredits,
    jointRezCredits,
    servers: [...serverFacts.values()],
    uncertainties: [
      "access_exposure_bound_not_steal_or_score_probability",
      "unseen_hand_and_future_draws_not_simulated",
      "central_repeat_access_uses_inventory_bound",
      ...crossRunLimits,
    ],
  };
  if (economy) notes!.economy!.set(result, economy.result);
  if (recorder) notes?.access?.set(result, recorder.finish(view));
  ledger?.set(result, rezCosts);
  return result;
}
