import { scorePreparation } from "../corp/score/score-preparation";
import { linearResources } from "./corp-linear-comparison";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { RunEconomy } from "../corp/defense/agenda-run-economy";
import { successfulRunIncome } from "../corp/defense/run-payment-review";
import { reviewRunEconomy, sustainedPressure } from "./corp-run-economy-review";
import { compareFundedDefense, type DefenseComparison } from "./corp-funded-window";
import { drawInventory } from "../corp/hand-management/stock-draw-terms";
import { beatsHeldDraw, compareStockIncome, preparedHand, reviewHandDraws } from "./corp-hand-outlook";
import { assessRootPlacement } from "../corp/defense/root-placement-value";
import { openVirusDeadline } from "../corp/virus-pressure/virus-outlook";
import type { CorpTurnForecast, CorpTurnStep } from "@netgrid/engine";
import { isRemoteServerId, type AiDecisionInput, type LegalAction } from "@netgrid/shared";
import { currentLegalActionsById } from "../actions/current-legal-action";
import { inactiveCampaignTerms } from "../corp/economy/deferred-start-campaign";
import type {
  CorpStrategySources,
  Frozen,
  describeStrategyLine,
} from "../plans/corp-strategic-offers";
import type {
  CorpStrategicInput,
  compareCorpStrategies,
} from "../plans/corp-strategy-choice";
import { freesCredits } from "../plans/corp-position-tie";
import {
  bestEndingSlots,
  independentSearchLimit,
  compareHandRoutes,
  positionContinuation,
  positionFirstAssessment,
  type VerifiedNext,
  type PlanCheck,
  completedSiblings,
  type CorpPositionOutlook,
} from "../plans/corp-position-search";
import { visibleInstalledRoot, type RootProjection } from "../visible-installed-root";
import { protectedInTime } from "./corp-agenda-last-click";
import { forecastScoreWindows } from "./corp-score-windows";
import { scoringTurns, accessBound } from "./corp-score-schedule";
import {
  rankCorpPlans,
  reviewPlanSwitch,
  reviewContinuations,
  reviewOffense,
  scoreRaceAdjustment,
  leadingCommandPrices,
  prefersMeasuredPlan,
  protectedScoreInsteadOfSearch,
  protectedAdvanceTie,
  fundedSearchTie,
  type Hold,
  type Price,
  type EconomicOpportunity,
} from "./corp-plan-ranking";
import { compareDrawOrder } from "./corp-draw-order";
import { inspectIceSupply } from "./corp-ice-supply";
import { profitableIceSearch, reviewIceSearch } from "./corp-ice-search";
import { unconfirmedHqCover } from "./corp-planned-hq-draw";
import { remoteCapacity } from "../corp/scoring-remote/scoring-remote-sites";
import { earlyFortRefusal } from "./corp-early-fort";
import {
  fortContribution,
  fortOpportunity,
  trialFortUse,
  preparedAgendaSite,
  transferReceipt,
} from "./corp-fort-opportunity";
import {
  ambushPriceBoundary,
  isAgendaTransferLayer,
  isFortReuse,
} from "../plans/corp-strategic-offers";
import {
  assessDrawWindow,
  remainingAgendaInHq,
  type DrawProject,
} from "./corp-draw-runner-window";
import {
  compareHolding,
  holdSiteQuote,
  type HoldWindows,
} from "./corp-agenda-hq";
import { heldScoreOperations } from "../corp/score/score-placement";
import { scoreDelayOnInstall } from "../corp/score/score-alternatives";
import { fixedIncome } from "./corp-funding-paths";
import {
  compareLinearEndings,
  priceDevelopment,
  priceHeldAgenda,
  priceScheduledScore,
  ordinary,
} from "./corp-linear-comparison";

export { rankCorpPlans } from "./corp-plan-ranking";

type Entry = ReturnType<typeof describeStrategyLine>;
type ExcludedEnding = NonNullable<NonNullable<Price["endings"]>[number]["excluded"]>;

function installedAgendas(servers: readonly RootProjection[]) {
  return servers.flatMap((server) =>
    visibleInstalledRoot(server)
      .filter((card) => card.known && card.type === "agenda")
      .map((card) => ({ id: card.instanceId, site: server.id })),
  );
}

// Compare the very same agenda at the same site with an additional
// layer or a paid click gain. The actual Runner windows include breaker pools, joint rez costs
// and (for a second turn) the Runner's opportunity to save. Keep identities
// local to this comparison. Different projects cannot lend each other time.
function compareScoreInvestments(
  windows: HoldWindows,
  paths: readonly { outlook?: Frozen<CorpPositionOutlook> }[],
  prices: readonly Pick<Price, "schedule" | "development" | "total" | "components">[],
) {
  const finishes = prices.flatMap((price, slot) => {
    const plan = price.schedule;
    const path = paths[slot]!.outlook;
    const board = path?.after;
    if (!plan || !price.development || !board?.attack || board.agendas !== 1 ||
        path?.stop !== "turn_complete" || plan.kind === "none") return [];
    const window = windows.get(board);
    if (!window?.complete) return [];
    const sites = window.projectedView.servers;
    const [agenda] = installedAgendas(sites);
    if (!agenda || !isRemoteServerId(agenda.site)) return [];
    const site = sites.find(s => s.id === agenda.site)!;
    const acceleration = path.steps.reduce((cost, step, i) =>
      step.type === "play_operation" &&
        step.clicksAfter > (i ? path.steps[i - 1]!.clicksAfter : path.before.clicks)
        ? cost + step.credits : cost, 0);
    return [{ slot, price, plan, attack: board.attack, agenda, ice: site.ice, acceleration,
      access: accessBound(plan), base: price.development.base }];
  });
  const result = new Map<number, NonNullable<Price["scoreTrade"]>>();
  for (const slow of finishes) {
    if (slow.plan.kind !== "second" && !slow.acceleration) continue;
    for (const early of finishes) {
      if (early.plan.kind !== "next" || early.agenda.id !== slow.agenda.id ||
          early.agenda.site !== slow.agenda.site ||
          early.ice.length > slow.ice.length ||
          !early.ice.every(c => slow.ice.some(x => x.instanceId === c.instanceId)))
        continue;
      const delayed = slow.plan.kind === "second" && early.ice.length + 1 === slow.ice.length;
      const sameDate = slow.plan.kind === "next" && early.ice.length === slow.ice.length &&
        slow.acceleration > 0 && !early.acceleration && !early.plan.funding &&
        !slow.plan.funding && early.plan.jointRez === slow.plan.jointRez;
      if (!delayed && !sameDate) continue;
      const gain = early.access - slow.access;
      const protection = slow.price.components.exposure - early.price.components.exposure +
        slow.price.components.threat - early.price.components.threat;
      const delay = early.base - slow.base;
      // Do not pay a second penalty for a delay already in the two
      // endpoint prices. A conversion premium must not erase the ordinary
      // deadline gap when the earlier fort already stops the same attack.
      const redundant = early.access === 0 && slow.access === 0 &&
        early.attack.maximum <= slow.attack.maximum &&
        early.attack.exposure <= slow.attack.exposure &&
        (!early.attack.terminal || slow.attack.terminal);
      if (sameDate && !redundant) continue;
      const next = ordinary("next", early.plan.points);
      const later = ordinary("second", slow.plan.points);
      const gap = next.timing + next.potential - later.timing - later.potential;
      const premium = Math.max(0, slow.base - later.timing - later.potential);
      // A paid extra click can buy progress at an unchanged deadline.
      // Charge only the actual loss of spare credits still invisible
      // above the liquidity cap, never the marker paid early itself.
      const spare = early.plan.free - early.plan.advance -
        (slow.plan.free - slow.plan.advance);
      const paid = early.price.components.liquidity - slow.price.components.liquidity;
      const correction = sameDate
        ? -Math.max(0, Math.min(spare, slow.acceleration) - Math.max(0, paid))
        : redundant && slow.price.development?.kind === "second"
          ? -Math.min(premium, Math.max(0, gap - delay)) : 0;
      const trade = { kind: sameDate ? "same_date" as const : "extra_layer" as const,
        accessGain: gain, protection, delay, correction,
        reserveDelta: slow.plan.jointRez - early.plan.jointRez,
        margin: slow.price.total - early.price.total + correction };
      const previous = result.get(slow.slot);
      if (!previous || trade.correction < previous.correction ||
          (trade.correction === previous.correction && trade.margin < previous.margin)) result.set(slow.slot, trade);
    }
  }
  return result;
}

// Only an additional copy at the requested site may join the comparison.
// All previous agendas must still be present at their original sites.
function agendaPlacement(
  before: readonly RootProjection[],
  after: readonly RootProjection[],
  agenda: string | undefined,
  target: string | undefined,
) {
  const end = installedAgendas(after);
  const copy = end.find((p) => p.id === agenda);
  if (!copy || (target === "new_remote"
    ? before.some((s) => s.id === copy.site)
    : copy.site !== target)) return;
  if (end.length === 1) return "sole";
  const prior = installedAgendas(before);
  if (end.length === prior.length + 1 &&
      prior.every((p) => p.id !== agenda &&
        end.some((e) => e.id === p.id && e.site === p.site)))
    return "additional";
}

// The single-project experiment may only use the best installed
// project's price when that project is the only one at the endpoint.
export function soleAgendaAtTarget(
  before: readonly RootProjection[],
  after: readonly RootProjection[],
  agenda: string | undefined,
  target: string | undefined,
) {
  return agendaPlacement(before, after, agenda, target) === "sole";
}

function open(reason: string) {
  return { reason, rows: null, leaders: [] };
}

// A single HQ project must carry the very same reserve on every path.
// Only an actual offer by its owner identifies the agenda, fort and limit.
function finalClick(
  s: CorpStrategySources,
  entries: Entry[],
  roots: ReadonlyMap<string, CorpTurnStep>,
  reference: number,
  slots: number[],
  sourceFor: (entry: Entry) => CorpStrategySources,
  discount?: number,
  hqHold = false,
  contestedInstall = false,
  transfer = false,
  scoreHorizon = false,
  independentActions = false,
  preparationFor?: (index: number) => Price["preparation"],
  separateBudgets = false,
  commands?: readonly number[],
  compareFree = false,
) {
  const { input } = s;
  const view = input.playerView;
  const moves = entries.map(
    (e) => input.legalActions.find((a) => a.actionId === e.binding.action)!,
  );
  const agendaMove = (i: number) =>
    moves[i]!.type === "install_card" &&
    moves[i]!.payload?.placement === "root" &&
    view.own.gripOrHq.some(
      (c) => c.instanceId === moves[i]!.source && c.type === "agenda",
    );
  const first = entries.findIndex((_, i) => agendaMove(i));
  if (first < 0 || view.own.clicks !== 1) return;
  const agenda = moves[first]!.source;
  const separateProjects = independentActions && hqHold && contestedInstall &&
    scoreHorizon && discount !== undefined;
  // A mixed-hand trial quotes its own budget. A committed conversion
  // on a full agenda hand still needs the common reserve on every path.
  const mixedOffer = separateProjects && entries.some((entry, i) =>
    agendaMove(i) && sourceFor(entry).domain.scoreProjects.some(
      (p) => p.capacityAttempt?.comparisonOnly &&
        p.capacityAttempt.action === entry.binding.action,
    ),
  );
  const ownEndpoints =
    mixedOffer ||
    (separateProjects && entries.some((e) => e.option.exposedInstall));
  const existing = separateProjects ? installedAgendas(view.servers) : [];
  let extendedTurn = false;
  const projects = new Map<number, DrawProject>();
  for (const [i, move] of moves.entries()) {
    if (!agendaMove(i)) {
      // An operation granting extra clicks is not a last-click endpoint.
      // Compare its completed path alongside the bound agenda placements.
      const root = roots.get(move.actionId);
      // A face-down installation has a measured end like any other
      // independent placement. Its economic owner need not activate it.
      if (
        ownEndpoints && move.type === "install_card" &&
        move.payload?.placement === "root" &&
        root?.known && !root.terminal && root.view.own.clicks === 0 &&
        root.view.servers.some(s => s.root.some(
          c => c.instanceId === move.source && c.rezzed === false,
        ))
      ) {
        separateBudgets = true;
        continue;
      }
      // A voluntary root rez has its own measured Runner window and
      // defense invoice. Keep it alongside the contested installation.
      if ((ownEndpoints || (compareFree && separateProjects && (existing.length > 0 ||
          view.servers.some(site => site.root.some(card =>
            card.instanceId === move.source && card.counterBankPreparationQuote))))) &&
          move.type === "rez_card" &&
          move.payload?.rootRez === true && root?.known && !root.terminal) {
        separateBudgets = true;
        continue;
      }
      // A mandatory placement has already been resolved by the Engine.
      // Compare its measured position, with the installed target unchanged.
      if (
        independentActions &&
        move.type === "play_operation" &&
        root?.known &&
        root.view.stateVersion === view.stateVersion + 2 &&
        existing.some((p) => {
          const before = view.servers.find((s) => s.id === p.site)?.root
            .find((a) => a.instanceId === p.id);
          const after = root.view.servers.find((s) => s.id === p.site)?.root
            .find((a) => a.instanceId === p.id);
          return before && after &&
            (after.advancementCounters ?? 0) > (before.advancementCounters ?? 0);
        })
      ) {
        separateBudgets = true;
        continue;
      }
      // A fully resolved counter distribution with no agenda on the
      // board cannot disqualify the other measured last-click endings.
      if (compareFree && separateProjects && move.type === "play_operation" &&
          !existing.length && root?.known && !root.terminal &&
          root.view.own.clicks === 0 && root.view.stateVersion === view.stateVersion + 2 &&
          view.own.gripOrHq.some(c => c.instanceId === move.source && c.definitionId &&
            planningCardByDefinitionId(c.definitionId)?.engine.abilities?.some(a =>
              a.kind === "on_play" && a.effects.length === 1 &&
              a.effects[0]?.kind === "distribute_advancement_counters"))) {
        separateBudgets = true;
        continue;
      }
      if (separateProjects && move.type === "play_operation" &&
          root?.known && !root.terminal && root.view.own.clicks > 0) {
        extendedTurn = true;
        continue;
      }
      if (
        move.type === "gain_credit" ||
        (independentActions &&
          entries[i]!.option.virusPressure?.responses.length &&
          root?.known) ||
        (independentActions && root?.known && root.activation === "payout") ||
        (move.type === "advance_card" &&
          existing.some((p) => p.id === move.source) &&
          entries[i]!.option.provider === "score") ||
        (move.type === "play_operation" &&
          view.own.gripOrHq.some(
            (c) => c.instanceId === move.source && fixedIncome(c),
          )) ||
        (move.type === "install_card" &&
          (move.payload?.placement === "ice" ||
            entries[i]!.option.rootActivation === "included" ||
            (independentActions &&
              (entries[i]!.option.provider === "action" ||
                entries[i]!.option.rootActivation === "unpriced"))))
      )
        continue;
      return open("other_effect");
    }
    const e = entries[i]!;
    if (independentActions && e.option.exposedInstall) {
      separateBudgets = true;
      continue;
    }
    const source = sourceFor(e);
    const head = source.offers.find(
      (o) => o.head.candidateId === e.binding.candidate,
    )?.head;
    const project = source.domain.scoreProjects.find(
      (p) =>
        p.projectId === head?.rootPlanDedupeKey &&
        p.phase === "install_agenda" &&
        p.actionIds?.includes(move.actionId) &&
        p.agendaInstanceId === move.source &&
        p.serverId === move.payload?.serverId,
    );
    if (move.source !== agenda && !separateProjects)
      return open("different_projects");
    if (
      hqHold &&
      (e.option.immediate.clicks !== 1 || e.option.immediate.credits !== 0)
    )
      return open("hq_install_cost");
    if (
      e.option.role !== "score" ||
      e.option.provider !== "score" ||
      !project?.feasible ||
      !project.protectionNeed ||
      project.protectionNeed.targetServerId !== project.serverId
    )
      return open("missing_protection_contract");
    projects.set(i, {
      input,
      agenda: move.source,
      target: project.protectionNeed.targetServerId,
      maximum:
        project.protectionNeed.objective.maximumRunnerAccessSuccessProbability,
    });
  }
  // A single reserve cannot represent different copies. For separate
  // projects use the same common-origin comparison as on earlier clicks,
  // with an individual protection contract for every concrete install.
  // Even a single choice of new agenda competes with the clocks
  // already on the board. A one-copy quote would erase these clocks.
  // A hidden draw has no linear price. Its measured siblings can still
  // be compared from the common origin, never against a made-up reference.
  if (
    !slots.includes(reference) ||
    extendedTurn ||
    separateBudgets ||
    existing.length ||
    [...projects.values()].some((p) => p.agenda !== agenda)
  ) {
    const placements = new Map<number, DrawProject>();
    for (const [i, project] of projects) placements.set(slots[i]!, project);
    return { placements };
  }
  return compareFinalAgendaPlans(
    projects.get(first)!,
    moves.map((move, i) => ({
      index: slots[i]!,
      end: roots.get(move.actionId),
      project: projects.get(i),
      preparation: preparationFor?.(slots[i]!),
      ...(transfer && isFortReuse(entries[i]!.option)
        ? { reuseAction: move }
        : {}),
    })),
    reference,
    discount,
    hqHold,
    contestedInstall,
    scoreHorizon,
    commands,
    compareFree,
  );
}

// Each projected ending either keeps this agenda in HQ or installs it
// under the protection contract for the exact target in that branch.
export function compareFinalAgendaPlans(
  held: DrawProject,
  endings: readonly {
    index: number;
    end: CorpTurnStep | undefined;
    project: DrawProject | undefined;
    reuseAction?: LegalAction;
    preparation?: Price["preparation"];
  }[],
  reference: number,
  discount?: number,
  hqHold = false,
  contestedInstall = false,
  scoreHorizon = false,
  commands?: readonly number[],
  compareFree = false,
) {
  if (scoreHorizon && (!hqHold || discount === undefined))
    throw Error("corp_competition:horizon_config");
  const delay = hqHold
    ? scoreDelayOnInstall(held.input, held.agenda)
    : undefined;
  if (hqHold && delay === undefined) return open("hq_install_timing");
  const rows: Price[] = [];
  let reserve: number | undefined;
  for (const { index, end, project, reuseAction, preparation } of endings) {
    if (!end?.known || end.terminal || end.view.own.clicks !== 0)
      return open("incomplete");
    if (
      project &&
      (project.agenda !== held.agenda || project.input !== held.input)
    )
      throw Error("corp_competition:mixed_projects");
    const fort =
      project &&
      assessDrawWindow(project, end.runnerWindow, 0, undefined, scoreHorizon);
    if (fort?.status === "open") return open(fort.reason);
    if (
      scoreHorizon &&
      fort &&
      (fort.defense.status !== "known" || fort.scoring.status !== "known")
    )
      return open("unknown_protection");
    const kept = fort
      ? undefined
      : remainingAgendaInHq(held, end.runnerWindow, 0, hqHold, scoreHorizon);
    const price = fort ? fort.linear : kept!.linear;
    if (price.status !== "known")
      return open(price.status === "open" ? price.reason : "joint_rez_choice");
    reserve ??= price.reserve;
    if (reserve !== price.reserve) return open("different_reserves");
    const schedule =
      scoreHorizon && project
        ? forecastScoreWindows(
            held.input,
            end.runnerWindow,
            price.attack.rez,
            project.agenda,
            undefined,
            held.input.profileId === "corp-maestro-v0.1-hard" &&
              held.input.playerView.own.gripOrHq.filter(
                (c) => c.known && c.type === "agenda",
              ).length === 1 &&
              installedAgendas(held.input.playerView.servers).length === 0,
          )?.[0]
        : undefined;
    if (scoreHorizon && project && !schedule) return open("unknown_protection");
    const secured = schedule
      ? schedule.kind !== "none" && accessBound(schedule) === 0
      : fort &&
        project &&
        protectedInTime({ price, protection: fort.scoring }, project.maximum);
    if (secured === null) return open("unknown_protection");
    const components = { ...price.components };
    let hold: Hold | undefined;
    if (delay !== undefined && kept) {
      if (kept.hq.status === "open") return open(kept.hq.reason);
      const p = price.targetAccess;
      if (
        discount === undefined ||
        !p ||
        !kept.holdTerms?.turns ||
        !kept.holdTerms.points
      )
        return open("hq_terms");
      const draws =
        scoreHorizon && end.runnerWindow.complete
          ? scoringTurns(end.runnerWindow.projectedView)
          : kept.holdTerms.draws;
      if (draws === undefined) return open("unknown_draw_cost");
      const value = priceHeldAgenda(
        {
          cards: kept.hq.cards,
          accesses: kept.hq.accesses,
          reach: p.numerator / p.denominator,
          points: Math.min(
            kept.holdTerms.points,
            held.input.playerView.agendaPointsToWin - end.view.own.agendaPoints,
          ),
          advance: kept.holdTerms.advance,
          operations: scoreHorizon
            ? heldScoreOperations(kept.holdTerms.current)
            : [],
          delay,
          turns: kept.holdTerms.turns,
          draws,
          balance: price.balance,
          gainDebt:
            scoreHorizon && end.runnerWindow.complete
              ? (end.runnerWindow.projectedView.own.corpCreditGainDebt ?? 0)
              : 0,
        },
        discount,
        scoreHorizon ? "future_clicks" : "reserved",
        scoreHorizon
          ? holdSiteQuote(
              held.input,
              kept.holdTerms.current,
              held.agenda,
              price.attack.rez,
            )
          : undefined,
      );
      components.timing = value.timing;
      components.potential = value.potential;
      hold = { ...value.hold, counted: value.hold.credited > 0 };
    }
    let development: Price["development"];
    if (schedule) {
      const value = priceScheduledScore(
        schedule,
        end.view.agendaPointsToWin - end.view.own.agendaPoints,
        price.attack.terminal,
        discount!,
      );
      if (price.kind !== value.kind)
        throw Error("corp_competition:agenda_timing_mismatch");
      components.timing = value.timing;
      components.potential = value.potential;
      development = value.development;
    } else if (
      discount !== undefined &&
      (price.kind === "next" || price.kind === "second")
    ) {
      const p = price.targetAccess;
      if (!p) return open("unknown_protection");
      const adjusted = priceDevelopment(
        price.kind,
        components,
        p.numerator / p.denominator,
        discount,
      );
      components.timing = adjusted.timing;
      components.potential = adjusted.potential;
      development = adjusted.development;
    }
    const contested =
      contestedInstall &&
      hqHold &&
      fort &&
      secured === false &&
      fort.scoring.status === "known"
        ? {
            next: price.kind === "next" || price.kind === "win_next",
            funded: schedule
              ? schedule.kind !== "none"
              : price.balance >= 0 &&
                fort.scoring.cashAfterRez >= fort.scoring.reserve &&
                (fort.scoring.shortBy === null || fort.scoring.shortBy === 0),
            theftWins:
              end.view.opponent.agendaPoints + fort.points >=
              end.view.agendaPointsToWin,
          }
        : undefined;

    rows.push({
      index,
      total: Object.values(components).reduce((a, b) => a + b, 0),
      components,
      ...(schedule ? { schedule } : {}),
      ...(development ? { development } : {}),
      ...(hold ? { hold } : {}),
      attack: price.attack,
      ...(preparation ? { preparation } : {}),
      ...(reuseAction
        ? transferReceipt(
            held.input,
            reuseAction,
            end.runnerWindow.complete
              ? end.runnerWindow.projectedView
              : undefined,
            secured === true,
          )
        : {}),
      ...(secured === undefined ? {} : { protected: secured }),
      ...(contested ? { contested } : {}),
    });
  }
  return {
    ...rankCorpPlans(
      rows, reference, undefined, undefined, undefined, false, false,
      undefined, compareFree, undefined, commands,
    ),
    reserve,
  };
}

// An unseen draw keeps its original slot without a synthetic price.
export function planPriceSlots(
  options: CorpStrategicInput["alternatives"],
  reference: number,
  independentActions = false,
) {
  const hidden: number[] = [];
  const slots: number[] = [];
  let limited = false;
  let conditional = false;
  let unpricedEffect = false;
  options.forEach(
    (
      {
        outlook,
        forecast,
        hand,
        punish,
        campaign,
        rootActivation,
        requiresProjectQuote,
        replacesAsset,
      },
      index,
    ) => {
      // Only a native endpoint can price the inactive placement. A rank
      // or a quote for a future rez proves no activation or protection.
      if (
        (rootActivation === "unpriced" &&
          !(independentActions && outlook?.steps[0]?.inactiveRoot)) ||
        requiresProjectQuote ||
        replacesAsset
      ) {
        hidden.push(index);
        return;
      }
      // The native first-action forecast accepts only the action ID, not our
      // previous plan's investment target and future mandatory option. Keep the
      // exact bound slot unpriced rather than using a default liquid forecast.
      if (campaign?.investmentAllocation) {
        hidden.push(index);
        return;
      }
      // These payoffs participate in the common search and receive their own
      // forecast. A Corp-only end price cannot also value a change to the
      // Runner's credits, hand or rig. Keep its slot without vetoing siblings.
      const effect = punish?.route?.outcome;
      if (
        (independentActions && options[index]!.punishment?.affectsRunner) ||
        (effect &&
          (effect.creditsLost > 0 ||
            effect.damage > 0 ||
            effect.hardwareLost > 0 ||
            effect.tags > 0 ||
            outlook?.stop !== "turn_complete"))
      ) {
        unpricedEffect = true;
        return;
      }
      // A voluntary access has no unconditional end price. Preserve its binding
      // and still compare the other, measured starts at their original indices.
      const access = ambushPriceBoundary(options[index]!, independentActions);
      if (access === "unpriced_asset_loss") {
        hidden.push(index);
        return;
      }
      if (access === "conditional_access") {
        conditional = true;
        return;
      }
      // One unsupported effect or unfinished branch cannot erase the
      // measured endings of independent siblings. It keeps its own slot.
      if (
        independentActions &&
        outlook &&
        (outlook.limited ||
          (outlook.stop === "turn_complete" && openVirusDeadline(outlook.steps)) ||
          (outlook.stop !== "turn_complete" && outlook.stop !== "game_over") ||
          (outlook.stop === "turn_complete" &&
            (!outlook.after.attack ||
              outlook.after.window !== "measured" ||
              outlook.after.free < 0)))
      ) {
        hidden.push(index);
        return;
      }
      if (outlook?.limited) limited = true;
      if (
        outlook?.stop === "information_boundary" &&
        !outlook.steps.length &&
        (forecast.steps[0]!.use === "draw_card" || hand?.search !== undefined)
      )
        hidden.push(index);
      else slots.push(index);
    },
  );
  // A missing reference price prevents a switch, not a comparison
  // between the measured alternatives. Keep their original slots.
  const boundary = limited
    ? "limited"
    : hidden.includes(reference) && !independentActions
      ? "open_reference"
      : slots.length >= 2
        ? null
        : unpricedEffect
          ? "unpriced_punish_effect"
          : conditional
            ? "conditional_access"
            : "single_known";
  return { hidden, slots, boundary };
}

function compareInactiveCampaign(
  campaign: Parameters<typeof inactiveCampaignTerms>[0],
  { immediate, outlook }: CorpStrategicInput["alternatives"][number],
): EconomicOpportunity["inactiveCampaign"] {
  if (
    !outlook?.steps[0]?.inactiveRoot ||
    outlook.stop !== "turn_complete" ||
    outlook.limited ||
    !outlook.after.attack ||
    outlook.after.window !== "measured" ||
    outlook.steps.some((step) => step.type === "rez_card")
  )
    return;
  const { steps, after } = outlook;
  const terms = inactiveCampaignTerms(campaign, after);
  const effort = campaign.trashEffort;
  // A positive starting gap requires a verified source in the same line.
  // A projected balance alone does not establish how it was funded.
  const covered =
    terms.initialGap === 0 ||
    (campaign.fundingDelayTurns === 0 &&
      steps.length - 1 >= terms.initialGap &&
      steps.every((step, i) =>
        i === 0 ||
        (step.type === "gain_credit" &&
          !step.financed &&
          step.clicks === 1 &&
          step.credits === 0 &&
          step.cashAfter === steps[i - 1]!.cashAfter + 1),
      ));
  return {
    ...terms,
    fundedClickAdvantage:
      covered &&
      terms.fundingGapAfterDefense === 0 &&
      terms.fundingGapAfterReserve === 0 &&
      (effort.route === "readily_paid_trash" ||
        effort.route === "full_turn_paid_trash") &&
      effort.totalClicks !== null &&
      effort.totalClicks > immediate.clicks &&
      effort.paymentIfTrashed > immediate.credits &&
      immediate.credits === 0 &&
      immediate.clicks > 0,
  };
}

export function economicOpportunityForOffer(option: CorpStrategicInput["alternatives"][number]): EconomicOpportunity | undefined {
  if (option.funding?.kind === "remaining_capacity")
    return {
      kind: "residual_credit",
      status: "known",
      netCreditAdvantage: 0,
    };
  const independent = option.campaign?.comparisonInstall;
  const campaign =
    option.campaign?.deferredStart ?? independent?.campaign;
  const investment =
    option.campaign?.deferredInvestment ?? independent?.investment;
  if (campaign) {
    const inactiveCampaign = compareInactiveCampaign(campaign, option);
    const effort = campaign.trashEffort;
    // A protected or delayed investment and the click trade for an exposed
    // setup have different evidence. Neither supplies current cash.
    const protectedOrCostly =
      effort.route === "visible_protected" ||
      effort.route === "funded_ice" ||
      effort.route === "not_visible_payable" ||
      effort.route === "full_turn_paid_trash";
    return {
      kind: "deferred_campaign",
      status:
        protectedOrCostly || inactiveCampaign?.fundedClickAdvantage
          ? "conditional"
          : "unpriced",
      reason: campaign.trashEffort.route,
      netCreditAdvantage: campaign.conditionalNetCredits,
      lossIfTrashed: campaign.ifTrashedAfterRezNet,
      payoffTurns: campaign.fundingDelayTurns + campaign.requiredPayouts,
      runnerEffort: campaign.trashEffort,
      ...(inactiveCampaign ? { inactiveCampaign } : {}),
    };
  }
  if (investment)
    return {
      kind: "credit_diversion_setup",
      status:
        investment.allocationRoute === "visible_protected"
          ? "conditional"
          : "unpriced",
      reason: investment.allocationRoute,
      netCreditAdvantage: investment.conditionalNetCredits,
      lossIfTrashed: investment.ifTrashedAfterSetupNet,
      payoffTurns: investment.latestConditionalPayoutTurn,
      runnerEffort: investment.trashEffort,
    };
  if (independent)
    return {
      kind:
        independent.income === "finite_automatic"
          ? "deferred_campaign"
          : "credit_diversion_setup",
      status: "unpriced",
      reason:
        independent.funding.fundingDelayTurns === null
          ? "current_funding_unresolved"
          : "no_proved_conditional_payback_route",
      ...(independent.trashEffort
        ? { runnerEffort: independent.trashEffort }
        : {}),
    };
}

// A search for an unknown ICE has no end price before the draw.
// Recheck the exact fort and score deadline against the new Runner window.
function protectedScoreInstall(
  input: AiDecisionInput,
  ice: string,
  action: string,
  end: CorpPositionOutlook,
  windows: HoldWindows,
) {
  const view = input.playerView;
  const move = currentLegalActionsById(input).get(action);
  const attack = end.after.attack;
  const window = windows.get(end.after);
  if (
    move?.type !== "install_card" ||
    move.payload?.placement !== "root" ||
    !view.servers.some(
      (site) =>
        site.id === move.payload?.serverId &&
        site.ice.some((card) => card.instanceId === ice),
    ) ||
    view.own.gripOrHq.filter((c) => c.type === "agenda").length !== 1 ||
    installedAgendas(view.servers).length ||
    !attack?.terminal ||
    attack.rd !== 1 ||
    attack.hq !== 0 ||
    attack.remote !== 0 ||
    end.stop !== "turn_complete" ||
    end.steps.length !== 2 ||
    end.steps[1]?.type !== "advance_card" ||
    !window?.complete ||
    !installedAgendas(window.projectedView.servers).some(
      (p) => p.id === move.source && p.site === move.payload?.serverId,
    )
  )
    return;
  const schedule = forecastScoreWindows(
    input,
    window,
    attack.rez,
    move.source,
    undefined,
    true,
    end.after.defenseBudget && new Set(end.after.defenseBudget.eligible),
  )?.[0];
  const adjustment = scoreRaceAdjustment(schedule);
  if (!schedule || !adjustment || adjustment.timing <= adjustment.price + 1e-9)
    return;
  return { schedule, price: adjustment.price, timing: adjustment.timing };
}

// Reuse the engine projections already visited by the bounded portfolio
// search. No extra starts, speculative command or future binding escape.
export function preparePlanCompetition(
  engine: CorpTurnForecast,
  planCheck: PlanCheck,
  options: Extract<
    import("./ai-simulation-config").AiSimulationConfig["corpOrderTrial"],
    { mode: "plan_competition" }
  >,
  captureRezScenarios = false,
  trial: import("../runtime/maestro").MaestroTrial = "A",
) {
  const {
    developmentDiscount: discount,
    hqHold,
    contestedInstall,
    centralDefense,
    earlyFort,
    scoreHorizon,
    plannedHqDraw,
    earlierAgenda,
  } = options;
  const runs = new WeakMap<ReturnType<CorpTurnForecast["wait"]>, RunEconomy>();
  const roots = new Map<string, CorpTurnStep>();
  const windows: HoldWindows | undefined =
    hqHold || earlyFort ? new WeakMap() : undefined;
  const forecast: CorpTurnForecast & {
    windows?: HoldWindows;
    rootEnds: WeakMap<object, CorpTurnStep>;
    openingFort?: true;
    compareDefense?: DefenseComparison;
  } = {
    ...(discount !== undefined && scoreHorizon
      ? { compareDefense: compareFundedDefense(discount, runs, captureRezScenarios) }
      : {}),
    ...(windows ? { windows } : {}),
    rootEnds: new WeakMap(),
    ...(earlyFort ? { openingFort: true as const } : {}),
    ...engine,
    start(id) {
      const step = roots.get(id) ?? engine.start(id);
      roots.set(id, step);
      return step;
    },
  };
  return {
    ...(contestedInstall
      ? { contestedInstall: earlierAgenda ? ("earlier" as const) : (true as const) }
      : {}),
    ...(centralDefense ? { centralDefense: true as const } : {}),
    ...(earlyFort ? { earlyFort: earlyFortRefusal } : {}),
    ...(centralDefense || earlyFort ? { inspectIceSupply } : {}),
    forecast,
    goalPressure: true as const,
    incomeActions: true as const,
    planCheck,
    compete(
      s: CorpStrategySources,
      entries: Entry[],
      facts: CorpStrategicInput,
      reference: number,
      outlooks: CorpPositionOutlook[] | undefined,
      sourceFor: (entry: Entry) => CorpStrategySources,
      {
        central,
        transfer,
        independentActions,
        commandGroups,
        preStage2,
        freeComparison,
        reviewedCandidate,
        predicted,
        parallelAdvances,
        soleRd,
        rdDraw,
      }: {
        central: boolean;
        transfer: boolean;
        independentActions?: boolean;
        commandGroups?: readonly number[];
        preStage2?: true;
        freeComparison?: boolean;
        reviewedCandidate?: string;
        predicted?: import("./corp-plan-ranking").PredictedContinuation;
        parallelAdvances?: boolean;
        soleRd?: boolean;
        rdDraw?: string;
      },
    ) {
      const v = s.input.playerView;
      if (
        engine.version !== v.stateVersion ||
        entries.length !== facts.alternatives.length
      )
        throw Error("corp_competition:stale");
      if (!outlooks || outlooks.length !== entries.length)
        throw Error("corp_competition:missing_forecast");
      // Free independent paths use the measured balance after expiration.
      // An outstanding compulsory payment stays with the bound planner.
      if (
        (v.own.installRezOnlyCredits && !(independentActions && freeComparison)) ||
        v.own.corpEndTurnCreditObligation?.creditsDue
      )
        return { receipt: { basis: "turn", ...open("restricted_credits") } };
      // Unknown draws stay outside the measured price vector. A search
      // recommendation alone does not establish a productive continuation.
      const searchCoverage = independentActions
        ? outlooks.map((o, index) => ({
            index,
            visits: o.nodes,
            stop: o.stop,
            complete: !o.limited,
            firstMeasured: !!positionFirstAssessment(o),
          }))
        : undefined;
      const partial = !!independentActions && outlooks.some((o) => o.limited);
      if (partial) {
        const first = outlooks.map((o) => positionFirstAssessment(o) ?? o);
        // Start each slot with its first measured path. Additional complete
        // endpoints are attached to this same slot by completedSiblings.
        // An unknown first draw and exact unforecast allocation keep their
        // slots unpriced. No extra quote or budget is purchased here.
        outlooks = first;
        facts = {
          ...facts,
          alternatives: facts.alternatives.map((o, i) => ({
            ...o,
            outlook: first[i]!,
          })),
        };
      }
      const estimates = independentActions
        ? facts.alternatives.map((option, index) => ({
            index,
            economy: economicOpportunityForOffer(option),
            draw: option.handEffect?.basic?.mixedEstimate,
            reason: option.campaign?.investmentAllocation
              ? "exact_allocation_not_in_action_only_forecast"
              : option.rootActivation === "unpriced"
                ? "root_activation_not_in_native_forecast"
                : undefined,
          }))
        : undefined;
      const projectionLimit = independentSearchLimit(
        commandGroups ? new Set(commandGroups).size : entries.length,
        !!independentActions && compareHandRoutes(s.input),
      );
      const searchEvidence = searchCoverage
        ? {
            searchCoverage,
            projectionLimit,
            estimates,
            comparisonScope: partial
              ? ("first_measured_paths" as const)
              : ("completed_search" as const),
          }
        : {};
      const comparisonOptions = partial ? {options:facts.alternatives} : {};
      const { hidden, slots, boundary } = planPriceSlots(
        facts.alternatives,
        reference,
        independentActions,
      );
      if (boundary) {
        const index = slots[0];
        const proof =
          rdDraw &&
          independentActions &&
          boundary === "single_known" &&
          hidden.includes(reference) &&
          slots.length === 1 &&
          index !== undefined &&
          windows &&
          scoreHorizon
            ? protectedScoreInstall(
                s.input,
                rdDraw,
                entries[index]!.binding.action,
                outlooks[index]!,
                windows,
              )
            : undefined;
        if (proof && index !== undefined)
          return {
            followUp: { index, ...proof },
            receipt: {
              basis: "turn",
              hidden,
              ...searchEvidence,
              ...open("single_known"),
            },
          };
        const stockIncome =
          boundary === "single_known" && slots[0] === reference && !partial &&
          independentActions && freeComparison
            ? compareStockIncome(facts.alternatives, reference, null)
            : undefined;
        return {
          ...comparisonOptions,
          receipt: {
            basis: "turn",
            hidden,
            ...searchEvidence,
            ...open(stockIncome?.preferred ? "conditional_draw" : boundary),
            ...(stockIncome ? { stockIncome } : {}),
          },
        };
      }
      // Only the planner can attest that removing the agenda discharges
      // the sole generic HQ obligation. A site name alone cannot do so.
      if (transfer && (!earlyFort || !windows))
        throw Error("corp_competition:missing_transfer_windows");
      // Both the one-agenda comparator and the ordinary turn comparison
      // must inspect the same completed ICE placement before ranking.
      const singleProject =
        independentActions === true &&
        v.own.gripOrHq.filter((c) => c.known && c.type === "agenda").length +
          installedAgendas(v.servers).length ===
          1;
      const preparationFor = (
        index: number,
        outlook: Frozen<CorpPositionOutlook> = outlooks[index]!,
      ) => {
        if (
          !freeComparison ||
          !singleProject ||
          !earlyFort ||
          !scoreHorizon ||
          !windows ||
          transfer ||
          central ||
          soleRd ||
          outlook.stop !== "turn_complete" ||
          outlook.limited ||
          outlook.steps[0]?.type !== "install_card"
        )
          return;
        const action = currentLegalActionsById(s.input).get(
          entries[index]!.binding.action,
        );
        if (!action) throw Error("corp_competition:unbound");
        return preparedAgendaSite(
          s.input,
          action,
          outlook.before,
          outlook.after,
          windows,
        );
      };
      const pricedReference = slots.includes(reference);
      const final =
        (pricedReference ||
          (independentActions &&
            contestedInstall &&
            hqHold &&
            scoreHorizon &&
            facts.alternatives[reference]?.role === "score")) &&
        finalClick(
          s,
          slots.map((i) => entries[i]!),
          roots,
          reference,
          slots,
          sourceFor,
          discount,
          hqHold,
          contestedInstall,
          transfer,
          scoreHorizon,
          independentActions,
          preparationFor,
          // A joint invoice resolved for one endpoint must not be sent
          // back through the single-reserve last-click comparator.
          independentActions &&
            slots.some((i) => outlooks[i]!.after.defenseBudget?.restricted),
          commandGroups,
          !!(independentActions && freeComparison && !preStage2 && !soleRd),
        );
      if (final && !("placements" in final))
        return {
          receipt: {
            basis: "agenda",
            hidden,
            ...(!pricedReference ? searchEvidence : {}),
            ...final,
          },
        };
      const placements = final ? final.placements : undefined;
      // Compare all measured continuations already admitted for each start.
      // One executable first step still owns exactly one vote.
      const extra = completedSiblings(
        slots.map((i) => outlooks[i]!),
        "competition",
      ).filter(
        ({ outlook }) =>
          !independentActions ||
          (!outlook.steps.some((step) => step.ambushSetup) &&
            !openVirusDeadline(outlook.steps)),
      );
      const first = slots.map((i) => facts.alternatives[i]!);
      const offers = [
        ...first,
        ...extra.map(({ option, outlook }) => ({ ...first[option]!, outlook })),
      ];
      const reviewEarlier =
        (earlierAgenda || (independentActions && contestedInstall)) &&
        v.own.clicks > 1;
      const checkAdvances =
        parallelAdvances || entries.some((entry) => entry.recipient?.advanceTrial);
      const directAdvance = (entry: Entry) =>
        checkAdvances &&
        entry.option.provider === "score" &&
        entry.option.investment === "advance_card";
      if (checkAdvances && (!windows || !scoreHorizon || !independentActions))
        return { receipt: { basis: "turn", hidden, ...open("unknown_protection") } };
      const installs = placements || reviewEarlier || checkAdvances
        ? new Map<number, string>()
        : undefined;
      const targetClocks = new Map<object, {
        agenda: string;
        schedule?: import("./corp-score-schedule").ScoreSchedule;
      }>();
      if (installs) {
        for (const [k, offer] of offers.entries()) {
          const sibling = extra[k - first.length];
          const index = slots[sibling ? sibling.option : k]!;
          const entry = entries[index]!;
          if (directAdvance(entry)) {
            const recipient = entry.recipient;
            const end = offer.outlook!.after;
            const window = windows!.get(end);
            if (!recipient || !window?.complete ||
                !installedAgendas(window.projectedView.servers).some(
                  (p) => p.id === recipient.agenda && p.site === recipient.site,
                ))
              return { receipt: { basis: "turn", hidden, ...open("unbound_advance") } };
            targetClocks.set(end, { agenda: recipient.agenda });
            continue;
          }
          if (placements) {
            const placement = placements.get(index);
            if (!placement) continue;
            const outlook = offer.outlook!;
            const endpoint = windows!.get(outlook.after);
            if (outlook.steps.length !== 1 || !endpoint?.complete)
              return { receipt: { basis: "agenda", hidden, ...open("agenda_site") } };
            const kind = agendaPlacement(v.servers, endpoint.projectedView.servers,
              placement.agenda, placement.target);
            if (!kind || (kind === "sole" && outlook.before.agendas !== 0))
              return { receipt: { basis: "agenda", hidden, ...open("agenda_site") } };
            if (kind === "additional")
              targetClocks.set(outlook.after, { agenda: placement.agenda });
            const fort = assessDrawWindow(placement, endpoint, 0, undefined, true);
            if (fort.status !== "reached" || fort.defense.status !== "known" ||
                fort.scoring.status !== "known" || fort.linear.status !== "known")
              return { receipt: { basis: "agenda", hidden, ...open("unknown_protection") } };
            installs.set(index, placement.agenda);
            continue;
          }
          const project = sourceFor(entry).domain.scoreProjects.find((p) =>
            p.routeAssessment === "corp_contested_install_trial" &&
            p.actionIds?.includes(entry.binding.action));
          if (!project) continue;
          const endpoint = windows!.get(offer.outlook!.after);
          const agenda = project.agendaInstanceId;
          if (!agenda || !endpoint?.complete)
            return { receipt: { basis: "turn", hidden, ...open("unbound_early_agenda") } };
          const placement = agendaPlacement(v.servers,
            endpoint.projectedView.servers, agenda, project.serverId);
          if (!placement || (placement === "additional" &&
              !(independentActions && scoreHorizon)))
            return { receipt: { basis: "turn", hidden, ...open("unbound_early_agenda") } };
          if (placement === "additional")
            targetClocks.set(offer.outlook!.after, { agenda });
          installs.set(index, agenda);
        }
      }
      const holding =
        hqHold && windows && discount !== undefined
          ? compareHolding(
              s.input,
              offers.map((_, slot) => {
                const sibling = extra[slot - first.length];
                const index = slots[sibling ? sibling.option : slot]!;
                const { action } = entries[index]!.binding;
                const move = s.input.legalActions.find(
                  (a) => a.actionId === action,
                );
                if (!move) throw Error("corp_competition:unbound");
                return {
                  outlook: sibling ? sibling.outlook : outlooks[index]!,
                  head: move.source,
                };
              }),
              windows,
              discount,
              scoreHorizon,
            )
          : undefined;
      if (holding?.status === "open")
        return {
          ...comparisonOptions,
          receipt: {
            basis: "turn",
            hidden,
            ...searchEvidence,
            ...open(holding.reason),
          },
        };
      const permitted = new Map<object, ReadonlySet<string>>();
      for (const { outlook } of offers) {
        for (const board of [outlook!.before, outlook!.after]) {
          if (board.defenseBudget)
            permitted.set(board, new Set(board.defenseBudget.eligible));
        }
      }
      const eligibleFor = (key: object) => permitted.get(key);
      // Keep compulsory defenses, HQ transfers and the special F&E race
      // on their existing terms. Reprice all completed siblings together.
      const experiment = independentActions && freeComparison && !preStage2 &&
        !transfer && !soleRd && s.input.profileId === "corp-maestro-v0.1-hard";
      const priced = compareLinearEndings(
        facts.context.pointsToWin,
        offers,
        0,
        discount,
        holding?.values,
        scoreHorizon && windows
          ? (key, rez) => {
              const target = targetClocks.get(key);
              return forecastScoreWindows(
                s.input,
                windows.get(key),
                rez,
                undefined,
                target &&
                  ((id, plan) => {
                    if (target.agenda === id) target.schedule = plan;
                  }),
                singleProject,
                eligibleFor(key),
              );
            }
          : undefined,
        !!(independentActions && freeComparison && scoreHorizon && windows &&
          s.input.profileId === "corp-maestro-v0.1-hard"),
        !!(independentActions && freeComparison && scoreHorizon &&
          s.input.profileId === "corp-maestro-v0.1-hard"),
        !!experiment && (trial === "B" || trial === "D"),
      );
      if (!priced.rows)
        return {
          ...comparisonOptions,
          receipt: {
            basis: "turn",
            hidden,
            ...searchEvidence,
            ...open(priced.reason),
          },
        };
      for (const target of targetClocks.values()) {
        if (!target.schedule)
          return { receipt: { basis: "turn", hidden,
            ...open(checkAdvances ? "unbound_advance" : "unbound_early_agenda") } };
      }
      const measureFort =
        earlyFort && windows
          ? fortOpportunity(
              s.input,
              offers[0]!.outlook!.before,
              windows,
              // Earlier H priced a newly built fort only on its construction
              // path. Both comparisons use today's shared protection quotes.
              !!(
                !preStage2 &&
                independentActions &&
                freeComparison &&
                !transfer &&
                !soleRd &&
                s.input.profileId === "corp-maestro-v0.1-hard"
              ),
            )
          : undefined;
      const placementsFor = (k: number) => {
        const { outlook } = offers[k]!;
        const index = slots[extra[k - first.length]?.option ?? k]!;
        const head = currentLegalActionsById(s.input).get(
          entries[index]!.binding.action,
        );
        if (!head) throw Error("corp_competition:unbound");
        const path = positionContinuation(outlook!);
        return outlook!.steps.flatMap((step, n) => {
          if (step.type !== "install_card") return [];
          const source = n ? path[n - 1]!.source : head.source;
          const server = n ? path[n - 1]!.server : head.payload?.serverId;
          if (typeof server !== "string")
            throw Error("corp_competition:unbound_install");
          return [{ source, server }];
        });
      };
      const forts = measureFort && offers.map(({ outlook }, k) =>
        measureFort(outlook!.after, !!priced.rows[k]!.hold?.counted, () => placementsFor(k)),
      );
      const readiness = experiment && windows && (trial === "C" || trial === "D")
        ? offers.map(({ outlook }, k) => {
            const price = priced.rows[k]!;
            const fort = forts?.[k];
            // Retain scarcity costs. An existing option already pays for use.
            if (price.hold?.counted || price.schedule ||
                (fort && (fort.status !== "protected" || fort.option.use)) ||
                outlook!.after.ice <= outlook!.before.ice)
              return;
            return trialFortUse(s.input, outlook!.before, outlook!.after, windows, placementsFor(k));
          })
        : undefined;
      // Price each completed continuation before choosing the best ending
      // for a first action. Preserve the linear price of every other ending.
      const adjustments =
        soleRd && singleProject && pricedReference
          ? priced.rows.map((row, k) => {
              const offer = offers[k]!;
              const end = offer.outlook!.after;
              return offer.defense?.kind === "score_protection_install" &&
                end.agendas === 1 &&
                end.attack?.terminal &&
                end.attack.rd === 1 &&
                end.attack.hq === 0 &&
                end.attack.remote === 0 &&
                !row.hold?.counted
                ? scoreRaceAdjustment(row.schedule)
                : undefined;
            })
          : undefined;
      const inventory =
        freeComparison &&
        independentActions &&
        !transfer &&
        !soleRd &&
        hidden.length
          ? drawInventory(s.input)
          : undefined;
      const tempo =
        inventory && windows
          ? offers.map(({ outlook }) =>
              preparedHand(
                s.input,
                outlook!,
                windows.get(outlook!.after),
                inventory,
              ),
            )
          : undefined;
      const scoreTrades = windows && freeComparison && independentActions &&
        scoreHorizon && !transfer && !soleRd &&
        s.input.profileId === "corp-maestro-v0.1-hard"
        ? compareScoreInvestments(windows, offers, priced.rows)
        : undefined;
      const money = experiment && windows && offers.find(({ outlook }) =>
        outlook!.steps.length && outlook!.steps.every(s => s.type === "gain_credit"));
      const baseline = money && money.outlook!.after;
      const referenceWindow = baseline && windows?.get(baseline);
      const report = referenceWindow && runs.get(referenceWindow);
      const pressure = baseline && baseline.attack && report && windows
        ? offers.map(({ outlook }, k) => {
            const end = outlook!.after;
            const a = end.attack, b = baseline.attack!;
            if (!a || a.terminal || b.terminal || end.ice <= baseline.ice ||
                a.maximum !== b.maximum || a.exposure !== b.exposure ||
                a.hq !== b.hq || a.rd !== b.rd || a.remote !== b.remote ||
                priced.rows[k]!.hold?.counted || priced.rows[k]!.schedule ||
                fortContribution(forts?.[k]) || readiness?.[k]) return;
            const window = windows.get(end);
            const current = window?.complete && runs.get(window);
            if (current && window.complete)
              return sustainedPressure(report, current,
                successfulRunIncome(window.projectedView.opponent.rig));
          }) : undefined;
      const setup = experiment && windows && scoreHorizon ? scorePreparation(s.input) : undefined;
      const preparations = setup && windows && offers.map(({outlook},k) => {
        const path = outlook!, end = path.after;
        const window = windows!.get(end);
        if (!window?.complete || end.agendas || end.overload ||
            path.stop !== "turn_complete" || priced.rows[k]!.hold?.counted) return;
        const index = slots[extra[k - first.length]?.option ?? k]!;
        const head = currentLegalActionsById(s.input).get(entries[index]!.binding.action);
        if (!head || (head.type !== "install_card" && head.type !== "advance_card")) return;
        for (const site of window.projectedView.servers) {
          const info = setup.get(head.source + ":" + site.id);
          if (!info) continue;
          const placed = site.root.find(c => c.instanceId === head.source);
          if (!placed) continue;
          const gained = Math.min(info.target, placed.advancementCounters ?? 0) - info.ready;
          if (gained < 0 || (head.type === "advance_card" && gained === 0)) continue;
          const wasActive = s.input.playerView.servers.some(s =>
            s.root.some(c => c.instanceId === head.source && c.rezzed));
          const paidRez = placed.rezzed && !wasActive ? placed.rezCost ?? 0 : 0;
          const remaining = info.cost - gained - paidRez;
          if (end.free < remaining || window.projectedView.own.credits < remaining + info.reserve) continue;
          // At most one future action. Charge only actual progress, scaled
          // by remaining matching draws and the cost of removing the tool.
          const progress = (Number(head.type === "install_card") + gained) /
            (Number(head.type === "install_card") + info.target - info.ready);
          const effort = info.protected ? 1 : info.price / (1 + info.price);
          const value = linearResources(0,1,0).clicks * progress * effort * info.hits / info.stock;
          return { hits: info.hits, stock: info.stock, target: info.target, progress, value };
        }
      });
      // The best existing agenda cannot pay for putting a second copy
      // into a free access. Its own schedule was not the credited one.
      const exposedExtra = priced.rows.map((row,k) => {
        const plan = targetClocks.get(offers[k]!.outlook!.after)?.schedule;
        return experiment && plan?.newInstallation && plan !== row.schedule &&
          plan.cover?.kind === "open" ? -linearResources(0,1,0).clicks : 0;
      });
      const scores = priced.rows.map(
        (row, k) =>
          row.total +
          exposedExtra[k]! +
          (preparations?.[k]?.value ?? 0) +
          (pressure?.[k]?.value ?? 0) +
          (fortContribution(forts?.[k]) ?? 0) +
          (readiness?.[k]?.value ?? 0) +
          (tempo?.[k]?.value ?? 0) +
          (scoreTrades?.get(k)?.correction ?? 0) +
          (adjustments?.[k]?.credit ?? 0),
      );

      const compareTurns = freeComparison && independentActions && !transfer && !soleRd;
      // During an HQ transfer the same ICE installation can lead to
      // either a second layer or a payout. Keep the funded R&D response
      // for the subsequent comparison of distinct first actions.
      const preferEqual = compareTurns
        ? (a: number, b: number) => freesCredits(offers[a]!.outlook!, offers[b]!.outlook!)
        : transfer && independentActions && !soleRd
          ? (a: number, b: number) =>
              isAgendaTransferLayer(offers[a]!) &&
              priced.rows[a]!.schedule?.opportunity?.rdFollowUp?.status === "funded" &&
              priced.rows[b]!.schedule?.opportunity?.rdFollowUp?.status !== "funded" &&
              freesCredits(offers[a]!.outlook!, offers[b]!.outlook!)
          : undefined;
      // Preserve the incumbent and all measured holds as a common baseline.
      // Keep bindings distinct until their own endpoints have been checked.
      const measured = bestEndingSlots(first.length, extra, scores, preferEqual);
      const pointsNeeded = facts.context.pointsToWin - v.opponent.agendaPoints;
      const priceAt = (slot: number, i: number): Price => {
        const index = slots[i]!;
        const { components, development, hold, schedule } = priced.rows[slot]!;
        const fort = forts?.[slot];
        const fortDelta = fortContribution(fort);
        const scoreTrade = scoreTrades?.get(slot);
        const displaced =
          transfer &&
          (isFortReuse(offers[slot]!) ||
            isAgendaTransferLayer(offers[slot]!));
        const move = displaced
          ? s.input.legalActions.find(
              (a) => a.actionId === entries[index]!.binding.action,
            )
          : undefined;
        if (displaced && !move)
          throw Error("corp_competition:unbound_transfer");
        const site = offers[slot]!.site;
        const end = offers[slot]!.outlook!.after;
        const agenda = installs?.get(index);
        const target = targetClocks.get(end);
        const exact = target ? target.schedule : agenda ? schedule : undefined;
        // The schedule object comes from this exact Runner window. A
        // different project's higher score cannot certify this project.
        const counted = !hold?.counted && exact === schedule;
        const secured = !!exact && exact.kind !== "none" && accessBound(exact) === 0;
        const clocks = agenda ? holding?.byAgenda.get(agenda) : undefined;
        // The risk review sees only original slots and the clock for
        // this copy. No agenda identifier enters the price receipt.
        const holdingWindows = clocks && measured.flatMap((k, j) => {
          const timing = clocks.get(offers[k]!.outlook!.after);
          return timing ? [{ index: slots[j]!, window: timing }] : [];
        });
        const window = move ? windows!.get(end) : undefined;
        // The transferred HQ card must itself be affordable and defended.
        // A more attractive agenda elsewhere cannot supply that receipt.
        // Without a target-specific score horizon, free cash alone is
        // insufficient to certify a safe transfer. Only a closed access
        // window proves it. The live horizon below can distinguish the
        // defended agenda from residual exposure elsewhere.
        let funded = end.free >= 0 && end.attack?.maximum === 0;
        if (move && scoreHorizon) {
          const agendas = v.own.gripOrHq.filter(
            (c) => c.known && c.type === "agenda",
          );
          const transferred =
            agendas.length === 1 && end.attack
              ? forecastScoreWindows(
                  s.input,
                  window,
                  end.attack.rez,
                  agendas[0]!.instanceId,
                  undefined,
                  false,
                  eligibleFor(end),
                )?.[0]
              : undefined;
          funded =
            !!transferred &&
            transferred.kind !== "none" &&
            accessBound(transferred) === 0;
        }
        return {
          index,
          total: scores[slot]!,
          ...(priced.rows[slot]!.demand
            ? { demand: priced.rows[slot]!.demand }
            : {}),
          ...(preparations?.[slot] ? { scoreSetup: preparations[slot] } : {}),
          ...(tempo?.[slot] ? { handTempo: tempo[slot] } : {}),
          ...(scoreTrade ? { scoreTrade } : {}),
          ...(pressure?.[slot] ? { pressure: pressure[slot] } : {}),
          components: {
            ...components,
            ...(exposedExtra[slot] ? { exposedExtra: exposedExtra[slot] } : {}),
            ...(preparations?.[slot] ? { scoreSetup: preparations[slot].value } : {}),
            ...(pressure?.[slot] ? { pressure: pressure[slot].value } : {}),
            ...(fortDelta !== undefined ? { fort: fortDelta } : {}),
            ...(readiness?.[slot] ? { readiness: readiness[slot].value } : {}),
            ...(tempo?.[slot] ? { handTempo: tempo[slot].value } : {}),
            ...(scoreTrade ? { scoreCost: scoreTrade.correction } : {}),
            ...(adjustments?.[slot]
              ? { threat: components.threat + adjustments[slot].credit }
              : {}),
          },
          ...(adjustments?.[slot] ? { rdRace: adjustments[slot] } : {}),
          ...(fort ? { fort } : {}),
          ...(readiness?.[slot] ? { readiness: readiness[slot] } : {}),
          ...(move
            ? transferReceipt(
                s.input,
                move,
                window?.complete ? window.projectedView : undefined,
                funded,
              )
            : {}),
          ...(development ? { development } : {}),
          ...(schedule ? { schedule } : {}),
          ...(hold ? { hold } : {}),
          ...(directAdvance(entries[index]!) && exact
            ? {
                advanceProject: {
                  schedule: exact,
                  counted,
                  ...(entries[index]!.recipient?.advanceTrial &&
                  end.agendas === 1
                    ? { onlyInstalled: true as const }
                    : {}),
                },
              }
            : {}),
          ...(agenda
            ? {
                protected: secured,
                // A more valuable card still in HQ cannot justify exposing
                // the installed card to gain time.
                ...(target && exact
                  ? { additionalProject: { schedule: exact, counted } }
                  : {}),
                ...(exact && counted && !(placements && secured)
                  ? {
                      contested: {
                        ...(holdingWindows ? { holdingWindows } : {}),
                        next: exact.kind === "next",
                        funded: exact.kind !== "none",
                        theftWins:
                          v.opponent.agendaPoints + exact.points >=
                          v.agendaPointsToWin,
                      },
                    }
                  : {}),
              }
            : {}),
          attack: end.attack!,
          ...(central && centralDefense && (site === "hq" || site === "rd")
            ? { centralTarget: site }
            : {}),
        };
      };
      const measuredRows = measured.map(priceAt);
      const prior = measuredRows.find((r) => r.index === reference);
      const options = [...facts.alternatives];
      const bySlot = new Map<number, Price>();
      measuredRows.forEach((row, i) => {
        const slot = measured[i]!;
        options[row.index] = offers[slot]!;
        bySlot.set(slot, row);
      });
      const excluded = new Map<number, ExcludedEnding>();
      let selected = measured;
      if (prior && extra.length && independentActions && freeComparison && !preStage2 && !soleRd) {
        // Only a measurable, strictly better alternative may displace a
        // veto. Never change the comparison baseline or an open reference.
        const improved = new Set<number>();
        const siblings = new Set(extra.map((e) => e.option));
        for (const [slot, ending] of offers.entries()) {
          const i = extra[slot - first.length]?.option ?? slot;
          if (!siblings.has(i) || slots[i] === reference || scores[slot]! <= prior.total + 1e-9)
            continue;
          const price = bySlot.get(slot) ?? priceAt(slot, i);
          bySlot.set(slot, price);
          const { reason } = reviewPlanSwitch(price, prior, measuredRows, {
            pointsNeeded, centralOptions: options, ending,
            independentActions, freeComparison,
          });
          if (reason === "change") {
            improved.add(slot);
            continue;
          }
          const { attack, components, protected: covered, contested, hqTransfer } = price;
          excluded.set(slot, {
            reason, attack, components,
            ...(slot === measured[i] ? { measuredPeak: true as const } : {}),
            ...(covered !== undefined ? { protected: covered } : {}),
            ...(contested ? { contested } : {}),
            ...(hqTransfer ? { hqTransfer } : {}),
          });
        }
        selected = bestEndingSlots(
          first.length, extra, scores, preferEqual, (slot) => improved.has(slot),
        );
      }
      // Only spend unused search capacity on conditional root activations.
      // Reserve a complete round or abstain for all sites, regardless of order.
      const reviewRoots =
        freeComparison && searchCoverage && !partial && !transfer && !soleRd &&
        v.own.clicks >= 1 && v.own.clicks <= 3 &&
        searchCoverage.reduce((count, row) => count + row.visits, 0) +
          measured.filter((slot) => {
            const path = offers[slot]!.outlook?.steps;
            return path?.[0]?.inactiveRoot;
          }).length <=
          projectionLimit;
      const rows = selected.map<Price>((slot, i) => {
        const index = slots[i]!;
        options[index] = offers[slot]!;
        const price = bySlot.get(slot)!;
        const end = options[index]!.outlook!.after;
        const preparation =
          !price.schedule && !price.development && !price.fort
            ? preparationFor(index, options[index]!.outlook!)
            : undefined;
        // A selected sibling can reserve different amounts for defense.
        // Price and explain the same endpoint, including on partial searches.
        const economy = independentActions
          ? economicOpportunityForOffer(options[index]!)
          : undefined;
        if (estimates) estimates[index]!.economy = economy;
        const root =
          reviewRoots &&
          options[index]!.outlook?.steps[0]?.inactiveRoot
            ? currentLegalActionsById(s.input).get(entries[index]!.binding.action)
            : undefined;
        const rootEnd = root && forecast.rootEnds.get(end);
        const placement = root && rootEnd
          ? assessRootPlacement(s.input, root, forecast, s.domain.scoreProjects, rootEnd)
          : undefined;
        // A last feasible start is conditional on surviving the Runner.
        // Confirm it with the post-discard hand and the selected defense bill.
        const clock = options[index]!.exposedInstall?.schedule;
        const scoring = end.horizon?.scoring;
        const target =
          scoring?.status === "known" && scoring.installed.length === 1
            ? scoring.installed[0]
            : undefined;
        const lastStart =
          clock?.lastStart &&
          !v.servers.some((s) => s.root.some((c) => c.type === "agenda")) &&
          target?.wins &&
          target.deadline?.slack === 0
            ? { credits: target.deadline.credits, turns: target.deadline.turns }
            : undefined;
        return {
          ...price,
          ...(lastStart ? { lastStart } : {}),
          endings: [
            i,
            ...extra.flatMap((e, j) =>
              e.option === i ? [first.length + j] : [],
            ),
          ].map((k) => ({
            ...(offers[k]!.outlook!.endVisit !== undefined
              ? { visit: offers[k]!.outlook!.endVisit }
              : {}),
            path: offers[k]!.outlook!.steps.map((step) => step.type),
            free: offers[k]!.outlook!.after.free,
            total: scores[k]!,
            ...(measured[i] !== slot && excluded.has(k)
              ? { excluded: excluded.get(k)! }
              : {}),
            ...(priced.rows[k]!.demand
              ? { demand: priced.rows[k]!.demand }
              : {}),
            ...(tempo?.[k] ? { handTempo: tempo[k] } : {}),
            ...(scoreTrades?.has(k) ? { scoreTrade: scoreTrades.get(k)! } : {}),
            ...(priced.rows[k]!.schedule
              ? { schedule: priced.rows[k]!.schedule }
              : {}),
            ...(forts?.[k] ? { fort: forts[k] } : {}),
            ...(readiness?.[k] ? { readiness: readiness[k] } : {}),
            ...(priced.rows[k]!.hold ? { hold: priced.rows[k]!.hold } : {}),
            ...(priced.rows[k]!.development
              ? { development: priced.rows[k]!.development }
              : {}),
          })),
          ...(options[index]!.investment === "install_card" &&
          (options[index]!.provider === "action" ||
            (independentActions &&
              options[index]!.rootActivation === "unpriced" &&
              options[index]!.outlook?.steps[0]?.inactiveRoot)) &&
          !entries[index]!.recipient
            ? { optionalPlacement: true as const }
            : {}),
          ...(economy ? { economicOpportunity: economy } : {}),
          ...(placement ? { placement } : {}),
          ...(preparation ? { preparation } : {}),
        };
      });
      // Keep independent site prices visible without giving an equivalent
      // unbound installation precedence over its own scored continuation.
      if (installs?.size) {
        for (const row of rows) {
          if (!options[row.index]!.exposedInstall) continue;
          const source = currentLegalActionsById(s.input).get(entries[row.index]!.binding.action)?.source;
          if (!source) continue;
          const projects = rows.filter(other =>
            other.contested && installs.get(other.index) === source);
          if (projects.length === 1) row.sameAgendaProject = projects[0]!.index;
        }
      }
      // Only compare displacement for this exact held agenda and its
      // measured alternative. A second vacant ICE fort defeats uniqueness.
      const priorRoot = rows.find(row => row.index === reference);
      const old = priorRoot?.placement;
      if (old && priorRoot.hold && holding && installs && compareTurns &&
          s.input.profileId === "corp-maestro-v0.1-hard" &&
          v.servers.some(site => site.id === old.server && site.ice.length &&
            remoteCapacity(v, site) === "vacant")) {
        const path = options[reference]!.outlook!;
        const site = windows?.get(path.after);
        if (site?.complete && !site.projectedView.servers.some(other =>
            other.id !== old.server && isRemoteServerId(other.id) &&
            other.ice.length &&
            ["vacant", "unknown"].includes(remoteCapacity(site.projectedView, other))) &&
            path.steps.slice(1).every(step => step.type === "gain_credit")) {
          for (const row of rows) {
            const card = installs.get(row.index);
            const held = card && holding.usable.get(card)?.get(path.after);
            if (!held || !path.after.attack || row.schedule?.points !== held.points ||
                (row.additionalProject && !row.additionalProject.counted) ||
                !(row.protected || (row.contested?.funded && !row.contested.theftWins)))
              continue;
            const action = currentLegalActionsById(s.input).get(entries[row.index]!.binding.action);
            if (action?.payload?.serverId !== old.server || action.payload.rootReplacement)
              continue;
            // The held quote may already include extra defense at a
            // different site. Charge the larger reserve once, never both.
            const included = held.site?.status === "protected" ? held.site.extra : 0;
            const extraRez = Math.max(0,
              row.schedule.jointRez - path.after.attack.rez - included);
            if (held.balance < extraRez) continue;
            priorRoot.siteUse = {
              route: row.index, required: held.required, points: held.points,
              balance: held.balance - extraRez,
            };
            break;
          }
        }
      }
      // Only measured, selected endings. This observation does not add
      // votes, extend the search, or change any action's primary price.
      if (independentActions && windows)
        reviewRunEconomy(s.input, rows, options, windows, runs);
      // Show measured siblings even when their incumbent is conditional.
      // No risk comparison or switch can be certified against an unpriced path.
      const proposal = reviewedCandidate
        ? entries.findIndex((e) => e.binding.candidate === reviewedCandidate)
        : undefined;
      const continuation = compareTurns
        ? reviewContinuations(rows, options, proposal, predicted)
        : undefined;
      const reviewedIndex = continuation?.retained;
      const ranked: ReturnType<typeof rankCorpPlans> = !pricedReference
        ? {
            rows,
            leaders: leadingCommandPrices(rows, reference, commandGroups)
              .map((row) => row.index),
            reason: "conditional_reference",
          }
        : rankCorpPlans(
            rows,
            reference,
            pointsNeeded,
            soleRd ||
              (central && centralDefense) ||
              (transfer && independentActions)
              ? options
              : undefined,
            (index) =>
              currentLegalActionsById(s.input).get(
                entries[index]!.binding.action,
              )?.source,
            independentActions,
            soleRd,
            reviewedIndex,
            independentActions && freeComparison,
            compareTurns
              ? { options, bindings: entries.map((e) => e.binding) }
              : undefined,
            commandGroups,
            preStage2,
          );
      if (checkAdvances && ranked.reason === "change") {
        const leader = rows.find((row) => row.index === ranked.leaders[0]);
        const project = leader?.advanceProject;
        // A better clock on another agenda cannot justify this marker.
        // Overriding exposure pressure additionally requires protected
        // conversion of the actual alternative on the next turn.
        const needsProof =
          parallelAdvances ||
          (leader && entries[leader.index]!.recipient?.advanceTrial);
        if (
          needsProof &&
          (!project?.counted ||
            (parallelAdvances &&
              (!leader ||
                leader.attack.terminal ||
                project.schedule.kind !== "next" ||
                accessBound(project.schedule) !== 0)))
        )
          ranked.reason = "unconfirmed_advance";
      }
      if (
        pricedReference &&
        plannedHqDraw &&
        unconfirmedHqCover(ranked, reference, options, entries) &&
        v.own.gripOrHq.some((card) => card.known && card.type === "agenda")
      )
        ranked.reason = "unconfirmed_hq_cover";
      const drawOrder =
        freeComparison &&
        independentActions &&
        central &&
        !transfer &&
        !priced.origin &&
        (ranked.reason === "change" || ranked.reason === "reference") &&
        ranked.leaders.length === 1 &&
        v.own.clicks === 3
          ? compareDrawOrder(
              s.input,
              options,
              entries.map((e) => e.binding.action),
              rows,
              ranked.leaders[0]!,
            )
          : undefined;
      const drawReview =
        inventory && !drawOrder
          ? reviewHandDraws(
              s.input,
              inventory,
              hidden.flatMap((index) => {
                if (options[index]!.outlook?.stop !== "information_boundary")
                  return [];
                const action = currentLegalActionsById(s.input).get(
                  entries[index]!.binding.action,
                );
                if (!action) throw Error("corp_competition:unbound");
                const hand = options[index]!.handEffect;
                return hand ? [{ index, action, hand }] : [];
              }),
              offers.map(({ outlook }, slot) => {
                const index =
                  slots[
                    slot < first.length
                      ? slot
                      : extra[slot - first.length]!.option
                  ]!;
                return {
                  index,
                  head: currentLegalActionsById(s.input).get(
                    entries[index]!.binding.action,
                  )!,
                  slot,
                  path: outlook!,
                  value: priced.rows[slot]!.total,
                  window: windows?.get(outlook!.after),
                  demand: priced.rows[slot]!.demand?.target,
                  credited: priced.rows[slot]!.hold?.counted
                    ? priced.rows[slot]!.hold!.credited
                    : 0,
                };
              }),
              ["reference", "change", "tie", "conditional_reference"].includes(
                ranked.reason,
              )
                ? Math.max(...rows.map((r) => r.total))
                : undefined,
              !pricedReference ? reference : undefined,
            )
          : undefined;
      if (
        !pricedReference &&
        ranked.reason === "conditional_reference" &&
        beatsHeldDraw(drawReview, reference, ranked.leaders, rows)
      )
        ranked.reason = "change";
      else if (
        !pricedReference &&
        ranked.reason === "conditional_reference" &&
        reviewedIndex !== undefined &&
        ranked.leaders.includes(reviewedIndex)
      ) {
        const kept = rows.find((row) => row.index === reviewedIndex)!;
        if (
          kept.protected !== false &&
          kept.hqTransfer !== "unproved" &&
          beatsHeldDraw(
            drawReview,
            reference,
            [reviewedIndex],
            rows,
            reviewedIndex,
          )
        ) {
          ranked.tieBreak = {
            method: "retained_plan",
            target: "continuation",
            selected: reviewedIndex,
            linearLeaders: ranked.leaders,
            comparisons: [...ranked.leaders, reference]
              .filter((i) => i !== reviewedIndex)
              .map((against) => ({
                against,
                criterion: "revalidated",
                delta: 1,
              })),
          };
          ranked.leaders = [reviewedIndex];
          ranked.reason = "change";
        }
      }
      const search = options[reference]!;
      const scoreOverSearch =
        compareTurns && !pricedReference &&
        s.input.profileId === "corp-maestro-v0.1-hard" &&
        search.defense?.kind === "score_protection_draw" &&
        search.defense.phase === "draw_for_ice" &&
        search.outlook?.stop === "information_boundary" &&
        entries[reference]!.binding.need &&
        ranked.reason === "conditional_reference" &&
        drawReview?.preferred === undefined &&
        !drawReview?.draws.some(d => d.index === reference && d.best)
          ? protectedScoreInsteadOfSearch(rows, ranked.leaders, options)
          : undefined;
      if (scoreOverSearch) {
        if (scoreOverSearch.tie) {
          ranked.leaders = [scoreOverSearch.index];
          ranked.tieBreak = scoreOverSearch.tie;
        }
        ranked.reason = "change";
      }
      const measuredSearch =
        compareTurns && !pricedReference &&
        s.input.profileId === "corp-maestro-v0.1-hard" &&
        search.defense?.kind === "generic" && search.defense.phase === "draw_for_ice" &&
        search.outlook?.stop === "information_boundary" &&
        (search.site === "hq" || search.site === "rd") &&
        !entries[reference]!.binding.need &&
        !drawReview?.draws.some(d => d.index === reference && d.best) &&
        ranked.reason === "conditional_reference"
          ? search.site
          : undefined;
      const allocation = s.domain.centralDefenseAllocation;
      const drawIndex = inventory && !drawOrder && drawReview?.preferred === undefined &&
        s.input.profileId === "corp-maestro-v0.1-hard" &&
        (measuredSearch || pricedReference) &&
        allocation?.status === "known" &&
        allocation.evidence[allocation.selectedServerId].threat === "terminal"
          ? hidden.find(i => {
              if (measuredSearch && (reference !== i || measuredSearch !== allocation.selectedServerId))
                return false;
              const action = currentLegalActionsById(s.input).get(entries[i]!.binding.action);
              return action?.type === "draw_card" && action.source === "basic_action" &&
                options[i]?.outlook?.stop === "information_boundary" &&
                !drawReview?.draws.some(d => d.index === i && d.best);
            })
          : undefined;
      const iceSearch = drawIndex !== undefined && inventory && allocation?.status === "known"
        ? reviewIceSearch(s.input, allocation.selectedServerId, inventory, drawIndex,
            allocation.evidence[allocation.selectedServerId], allocation.evidence.hq.accessibleCardCount,
            rows.flatMap(row => {
              const option = options[row.index]!;
              if (!option.outlook || option.site === allocation.selectedServerId ||
                  row.hold?.counted || row.preparation || row.fort)
                return [];
              return [{ index: row.index, value: row.total, path: option.outlook,
                reuse: option.site === "remote",
                ...(row.demand ? { demand: row.demand.target } : {}) }];
            }))
        : undefined;
      const preferIce = iceSearch && pricedReference &&
        (ranked.reason === "reference" || ranked.reason === "change") &&
        !ranked.tieBreak && !drawReview?.draws.some(d => d.best) &&
        profitableIceSearch(iceSearch, ranked.leaders, rows);
      if (measuredSearch) {
        const tie = iceSearch ? fundedSearchTie(rows, iceSearch)
          : protectedAdvanceTie(rows, options);
        if (tie) {
          ranked.tieBreak = tie;
          ranked.leaders = [tie.selected];
        }
        if (tie || prefersMeasuredPlan(rows, ranked.leaders, measuredSearch, options, iceSearch?.estimate))
          ranked.reason = "change";
      }
      const stockIncome =
        independentActions && freeComparison && !partial && !drawOrder &&
        !preferIce && drawReview?.preferred === undefined && !ranked.tieBreak &&
        (ranked.reason === "reference" || ranked.reason === "tie" ||
          (ranked.reason === "change" && ranked.economicTie))
          ? compareStockIncome(options, reference, rows, drawReview)
          : undefined;
      const offense = singleProject
        ? reviewOffense(rows, reference)
        : undefined;
      return {
        ...(offense ? { offense } : {}),
        receipt: {
          basis: priced.origin ? "delta" : "turn",
          hidden,
          ...searchEvidence,
          ...(partial && extra.length
            ? { comparisonScope: "measured_paths" as const }
            : {}),
          // Preserve the common zero point for comparison with the
          // absolute single-project quote from the preceding click.
          ...(priced.origin
            ? {
                originValue: Object.values(priced.origin.components).reduce(
                  (sum, n) => sum + n,
                  0,
                ),
              }
            : {}),
          ...(priced.origin?.demand
            ? { originDemand: priced.origin.demand }
            : {}),
          ...(priced.origin?.hold ? { originHold: priced.origin.hold } : {}),
          ...(priced.origin?.schedule
            ? { originSchedule: priced.origin.schedule }
            : {}),
          ...(priced.origin?.development
            ? { originDevelopment: priced.origin.development }
            : {}),
          ...ranked,
          ...(continuation?.review ? { continuation: continuation.review } : {}),
          ...(scoreOverSearch ? { scoreOverSearch } : {}),
          ...(measuredSearch ? { measuredSearch } : {}),
          ...(iceSearch ? { iceSearch } : {}),
          ...(stockIncome ? {
            stockIncome,
            ...(stockIncome.preferred ? { reason: "conditional_draw" } : {}),
          } : {}),
          ...(preferIce ? { preferredIce: iceSearch.index, reason: "conditional_draw" } : {}),
          ...(drawReview
            ? {
                drawReview,
                ...(drawReview.preferred !== undefined
                  ? { reason: "conditional_draw" }
                  : {}),
              }
            : {}),
          ...(drawOrder
            ? {
                drawOrder,
                ...(drawOrder.preferred ? { reason: "conditional_draw" } : {}),
              }
            : {}),
        },
        options,
        ...(extra.length && slots.length === entries.length
          ? { paths: { original: outlooks, extra, selected, scores } }
          : {}),
      };
    },
  };
}

export type PlanExecution = {
  index: number;
  expectedSteps: number;
  confirmedSteps: number;
  status: "prefix" | "confirmed" | "replanned";
};

// Observe after application. A priced suffix is never a command. Several
// forecasts may be outstanding when the next free click is compared again.
export function createPlanExecutionTrace() {
  const rows: PlanExecution[] = [];
  let pending: {
    row: PlanExecution;
    match: string;
    turn: number | undefined;
    version: number;
    path: readonly VerifiedNext[];
  }[] = [];
  return {
    rows,
    applied(
      input: AiDecisionInput,
      action: LegalAction,
      direct: boolean,
      choice?: ReturnType<typeof compareCorpStrategies>["receipt"],
      observation?: import("../plans/corp-decision-observation").CorpDecisionObservation,
    ) {
      const index = input.actionNumber;
      const view = input.playerView;
      pending = pending.filter(({ row, match, turn, version, path }) => {
        const i = row.confirmedSteps;
        const expected = path[i - 1]!;
        if (
          !direct ||
          match !== input.matchId ||
          input.side !== "corp" ||
          view.timingPoint !== "corp_action.main" ||
          view.pendingChoice ||
          view.turnSerial !== turn ||
          view.stateVersion !== version + i ||
          index !== row.index + i ||
          !expected.matches(action) ||
          input.legalActions.filter(expected.matches).length !== 1
        ) {
          row.status = "replanned";
          return false;
        }
        row.confirmedSteps++;
        if (row.confirmedSteps < row.expectedSteps) return true;
        row.status = "confirmed";
        return false;
      });
      if (
        !choice?.competition ||
        !["change", "reference"].includes(choice.competition.reason)
      )
        return;
      const outlook = choice.options[choice.selected]?.outlook;
      if (
        !direct ||
        !input.matchId ||
        !outlook ||
        choice.index !== index ||
        choice.version !== view.stateVersion ||
        choice.bindings[choice.selected]?.action !== action.actionId
      )
        throw Error("corp_competition:execution");
      const path = positionContinuation(outlook);
      if (observation)
        observation.plannedFollowUps = path.map(({ source, server }) => ({
          source,
          server,
        }));
      const row: PlanExecution = {
        index,
        expectedSteps: path.length + 1,
        confirmedSteps: 1,
        status: path.length ? "prefix" : "confirmed",
      };
      rows.push(row);
      if (path.length)
        pending.push({
          row,
          match: input.matchId,
          turn: view.turnSerial,
          version: view.stateVersion,
          path,
        });
    },
  };
}
