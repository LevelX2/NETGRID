import {
  corpStartCreditProfile,
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import {
  isRemoteServerId,
  type AiDecisionInput,
  type LegalAction,
  type PlayerView,
} from "@netgrid/shared";
import {
  assessCorpAgendaWindowRisk,
  assessAccessAfterSaving,
  type AgendaRezLedger,
} from "../corp/defense/corp-agenda-window-risk";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import { isCorpOpeningTurnSerial } from "../runtime/corp-opening-rush";
import { corpConditionalScoreCreditProfile } from "../runtime/corp-canonical-credit-facts";
import type { AiDecisionInputWithDeckCapabilities } from "../runtime/ai-decision-input-types";
import { remoteCapacity } from "../corp/scoring-remote/scoring-remote-sites";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import type { CorpPositionOutlook } from "../plans/corp-position-search";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import type { HoldWindows } from "./corp-agenda-hq";
import {
  scoreDelayOnInstall,
  restrictedRezSource,
} from "../corp/score/score-alternatives";
import { heldAgendaFacts } from "./corp-draw-runner-window";
import { protectedTransferValue } from "./corp-linear-comparison";
import { scoringTurns } from "./corp-score-schedule";
import { spareIce } from "./corp-ice-supply";
import {
  fortWindow,
  iceForts,
  openFort,
  type FortPlacement,
} from "./corp-fort-window";
import {
  fortTiming,
  preparedAgendaDeadlines,
  missingReserve,
  missingSecondAgendaReserve,
  fortUseValue,
  fortChange,
  type FortUse,
  type ReserveDemand,
} from "./corp-fort-value";

type End = Pick<
  CorpPositionOutlook["after"],
  "attack" | "free" | "ice" | "agendas" | "pressureHQ"
> & { defenseBudget?: { readonly eligible: readonly string[] } };

// The same proof applies to a direct installation, a second layer and a
// new fort. The selected end must still contain the original agenda and
// every existing layer. Never infer reuse just from a server label.
export function transferReceipt(
  input: AiDecisionInput,
  action: LegalAction,
  view: Pick<PlayerView, "servers" | "own"> | undefined,
  funded: boolean,
) {
  const rejected = { hqTransfer: "unproved" as const };
  const requested = action.payload?.serverId;
  const agendas = input.playerView.own.gripOrHq.filter(
    (c) => c.known && c.type === "agenda",
  );
  if (
    !view ||
    !funded ||
    // The receipt certifies the exact agenda and its protected target.
    // Remaining central exposure belongs to the actual comparative risk gate.
    agendas.length !== 1 ||
    view.own.gripOrHq.some((c) => c.type === "agenda") ||
    action.type !== "install_card" ||
    typeof requested !== "string" ||
    action.payload?.rootReplacement
  )
    return rejected;
  const agenda = agendas[0]!.instanceId;
  const target = view.servers.find(
    (s) =>
      isRemoteServerId(s.id) &&
      visibleInstalledRoot(s).some((c) => c.instanceId === agenda),
  );
  if (!target) return rejected;
  const added = action.payload?.placement === "ice";
  if (
    added
      ? !target.ice.some((c) => c.instanceId === action.source)
      : action.payload?.placement !== "root" || action.source !== agenda
  )
    return rejected;
  const before = input.playerView.servers.find((s) => s.id === target.id);
  if (requested === "new_remote")
    return added && !before ? { hqTransfer: "secured" as const } : rejected;
  if (
    requested !== target.id ||
    !before?.ice.length ||
    remoteCapacity(input.playerView, before) !== "vacant" ||
    !before.ice.every((c) =>
      target.ice.some((d) => d.instanceId === c.instanceId),
    )
  )
    return rejected;
  return {
    hqTransfer: "secured" as const,
    reuse: {
      layers: before.ice.length,
      active: before.ice.filter((c) => c.rezzed).length,
      added,
    },
  };
}

function prospectiveUse(
  id: number,
  goal: number,
  economy: boolean,
): FortUse | undefined {
  const card = planningCardFactsByDefinitionId(id);
  const engine = planningCardByDefinitionId(id)?.engine;
  if (!card || !engine) return;
  if (
    card.type === "agenda" &&
    card.advancementRequirement !== undefined &&
    card.agendaPoints
  ) {
    return {
      kind: "agenda",
      advance: card.advancementRequirement,
      afterScore:
        card.agendaPoints >= goal
          ? 0
          : (corpConditionalScoreCreditProfile(id)?.threshold ?? 0),
      delay: engine.scoreRestriction?.kind === "not_installed_this_turn",
    };
  }
  if (card.type !== "asset" || !economy || card.rezCost === undefined) return;
  const terms = corpStartCreditProfile(engine);
  if (!terms) return;
  return {
    kind: "income",
    cost: card.rezCost + (card.installCost ?? 0),
    payout: terms.reduce((sum, t) => sum + t.credits, 0),
  };
}

function priorFortObstacle(
  current: AiDecisionInput,
  origin: End,
  windows: HoldWindows,
) {
  // Existing vacant forts, including an already sufficient inner layer,
  // have to be compared before crediting another construction action.
  const before = windows.get(origin);
  if (!before?.complete) return "no_origin";
  const old = before.projectedView;
  const allowed =
    origin.defenseBudget && new Set(origin.defenseBudget.eligible);
  for (const prior of iceForts(old)) {
    const capacity = remoteCapacity(old, prior);
    if (capacity === "unknown") return "prior_placement";
    if (capacity !== "vacant") continue;
    const existing = assessCorpAgendaWindowRisk(
      {
        ...current,
        playerView: { ...old, legalActions: [], publicEvents: [] },
      },
      0,
      allowed,
      undefined,
      undefined,
      prior.id,
    );
    if (existing.knowledge !== "known") return "prior_protection";
    if (
      existing.servers.find((s) => s.serverId === prior.id)?.accessProbability
        .numerator === 0
    )
      return "already_protected";
  }
}

// Only an actual ICE installation with one known use in HQ qualifies.
// The endpoint belongs to the selected line, not to the pre-install board.
export function preparedAgendaSite(
  input: AiDecisionInput,
  action: LegalAction,
  before: End,
  after: End,
  windows: HoldWindows,
) {
  const view = input.playerView;
  if (
    view.turnSerial === undefined ||
    isCorpOpeningTurnSerial(view.turnSerial) ||
    action.type !== "install_card" ||
    action.payload?.placement !== "ice" ||
    after.ice !== before.ice + 1 ||
    after.agendas ||
    !after.attack
  )
    return;
  const close = windows.get(after);
  if (!close?.complete) return;
  const v = close.projectedView;
  const site = v.servers.find(
    (s) =>
      isRemoteServerId(s.id) &&
      remoteCapacity(v, s) === "vacant" &&
      s.ice.some((c) => c.instanceId === action.source),
  );
  if (
    !site ||
    !view.own.gripOrHq.some(
      (c) => c.instanceId === action.source && c.known && c.type === "ice",
    )
  )
    return;
  const requested = action.payload.serverId;
  if (
    requested === "new_remote"
      ? view.servers.some((s) => s.id === site.id)
      : requested !== site.id
  )
    return;
  const agenda = view.own.gripOrHq.find((c) => c.known && c.type === "agenda");
  if (!agenda) return;
  const held = heldAgendaFacts({ input, agenda: agenda.instanceId }, close);
  if (
    held.status !== "known" ||
    !held.info.points ||
    !held.turns ||
    v.own.corpEndTurnCreditObligation?.creditsDue ||
    v.own.corpCreditGainDebt
  )
    return;
  const placement = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === agenda.instanceId &&
      a.payload?.placement === "root" &&
      a.payload.serverId === requested &&
      !a.payload.rootReplacement,
  );
  if (
    !placement ||
    placement.costs.length !== 1 ||
    placement.costs[0]!.clicks !== 1 ||
    (placement.costs[0]!.credits ?? 0) !== 0
  )
    return;
  const delay = scoreDelayOnInstall(input, agenda.instanceId);
  const draws = scoringTurns(v);
  if (delay === undefined || draws === undefined || !draws) return;
  const obstacle = priorFortObstacle(held.current, before, windows);
  if (obstacle) return { status: "open" as const, reason: obstacle };
  const { advance, afterScore, points } = held.info;
  const ledger: AgendaRezLedger = new WeakMap();
  const risk = assessCorpAgendaWindowRisk(
    held.current,
    0,
    after.defenseBudget && new Set(after.defenseBudget.eligible),
    undefined,
    ledger,
    site.id,
  );
  if (risk.knowledge !== "known")
    return { status: "open" as const, reason: risk.reason };
  const access = (server: string) =>
    risk.servers.find((s) => s.serverId === server)?.accessProbability
      .numerator;
  if (access(site.id) !== 0)
    return { status: "open" as const, reason: "no_stop" };
  const costs = ledger.get(risk);
  if (!costs)
    return { status: "open" as const, reason: "joint_payment_unknown" };
  // The Runner can save first. Reprice the same ICE union with that budget
  // before trusting a stop in the window after the transfer.
  const saved = assessAccessAfterSaving(held.current, risk, ledger, site.id);
  const later = saved?.servers.find((s) => s.serverId === site.id);
  if (!later || later.accessProbability.numerator !== 0)
    return {
      status: "open" as const,
      reason: later ? "saved_runner_access" : "later_window_unknown",
    };
  const hq = v.servers.find((s) => s.id === "hq"),
    rd = v.servers.find((s) => s.id === "rd");
  if (
    !hq ||
    !rd ||
    access("hq") === undefined ||
    access("rd") === undefined ||
    !saved?.rdAfterSaving
  )
    return { status: "open" as const, reason: "central_protection_unknown" };
  const bill = (server: PlayerView["servers"][number]) =>
    server.ice.reduce((sum, c) => sum + (costs.get(c.instanceId) ?? 0), 0);
  const facts = {
    points,
    advance,
    afterScore,
    delay,
    turns: held.turns,
    draws,
    cash: v.own.credits,
    jointRez: risk.jointRezCredits,
    siteRez: bill(site),
    hqRez: bill(hq),
    rdRez: bill(rd),
    hqSafe: access("hq") === 0,
    rdSafe: access("rd") === 0 && saved.rdAfterSaving.access === 0,
  };
  if (facts.hqRez + facts.rdRez + facts.siteRez !== facts.jointRez)
    return { status: "open" as const, reason: "additional_access_route" };
  return {
    status: "known" as const,
    ...facts,
    ...preparedAgendaDeadlines(facts),
  };
}

export type PreparedAgendaSite = NonNullable<
  ReturnType<typeof preparedAgendaSite>
>;

// Only one slot can move the next scoring or income milestone forward.
// Use identical dates and the same reserve at both ends.
function quoteFort(
  input: AiDecisionInput,
  origin: End,
  end: End,
  windows: HoldWindows,
  renew: boolean,
  placements: () => readonly FortPlacement[],
) {
  const close = windows.get(end);
  if (!close?.complete || !end.attack) return openFort("no_window");
  const v = close.projectedView;
  const hand = input.playerView.own.gripOrHq;
  const sites = iceForts(v).filter(
    (s) =>
      renew ||
      (remoteCapacity(v, s) === "vacant" &&
        s.ice.some((c) => hand.some((h) => h.instanceId === c.instanceId))),
  );
  if (!sites.length) return;
  if (!renew && sites.length !== 1) return openFort("competing_use");
  const doctrine = (input as AiDecisionInputWithDeckCapabilities)
    .ownRemoteDoctrineProfile;
  if (
    !doctrine ||
    (!(renew && end.pressureHQ) &&
      (doctrine.dependency === "none" ||
        doctrine.protectionTarget === "none" ||
        !doctrine.investmentBudget.backgroundActionsPerTurn ||
        !doctrine.purposes.some((p) => p === "scoreline" || p === "mixed")))
  )
    return openFort("doctrine");
  const turns = v.own.corpFutureFlexibleClicks;
  const draws = scoringTurns(v);
  if (
    !turns ||
    draws === undefined ||
    v.own.corpCreditGainDebt ||
    restrictedRezSource(v) ||
    v.own.corpEndTurnCreditObligation?.creditsDue
  )
    return openFort("budget");
  const current: AiDecisionInput = {
    ...input,
    playerView: { ...v, legalActions: [], publicEvents: [] },
    legalActions: [],
    eventTail: [],
  };
  if (!renew) {
    const obstacle = priorFortObstacle(current, origin, windows);
    if (obstacle) return openFort(obstacle);
  }
  const eligible = end.defenseBudget && new Set(end.defenseBudget.eligible);
  const installs = placements();
  const quotes = sites.map((site) =>
    fortWindow(input, current, site, installs, eligible),
  );
  const unknown = quotes.find((q) => q.status === "open");
  if (unknown) return unknown;
  const protectedSites = quotes.filter((q) => q.status === "protected");
  const unavailable = quotes.filter((q) => q.status === "unavailable");
  if (!protectedSites.length)
    return { ...unavailable[0]!, alternatives: unavailable.slice(1) };
  const inventory = knownCorpRdDefinitionCounts(current);
  const cards = v.own.stackOrRdCount;
  if (!inventory || cards < 2) return openFort("inventory");
  const prebuild = doctrine.buildTiming === "prebuild";
  const economy = doctrine.purposes.some(
    (p) => p === "asset_economy" || p === "mixed",
  );
  const goal = v.agendaPointsToWin - v.own.agendaPoints;
  const candidates = protectedSites.map(({ afterSaving, ...slot }) => {
    const { funds, hqCovered } = slot;
    const timing = (use: FortUse) => fortTiming(use, funds, turns, draws);
    const uses = [];
    let protectedValue = 0;
    let saved: number | undefined;
    for (const card of v.own.gripOrHq) {
      if (!card.known || !card.definitionId) return openFort("unknown_hand");
      if (card.type === "agenda") {
        const facts = heldAgendaFacts(
          { input, agenda: card.instanceId },
          close,
        );
        const delay = scoreDelayOnInstall(input, card.instanceId);
        if (facts.status !== "known" || delay === undefined)
          return openFort("agenda_terms");
        const { advance, afterScore, points } = facts.info;
        const when = timing({ kind: "agenda", advance, afterScore, delay });
        const target = input.playerView.servers.some(s => s.id === slot.site)
          ? slot.site : "new_remote";
        const install = input.legalActions.find(a => a.type === "install_card" &&
          a.source === card.instanceId && a.payload?.placement === "root" &&
          a.payload.serverId === target && !a.payload.rootReplacement);
        if (renew && (!install || actionClickCost(install) !== 1 || actionCreditCost(install)))
          continue;
        uses.push(when);
        if (!renew || end.attack!.terminal || !points || when.prepared !== 2 ||
            facts.hq.status === "open" || !facts.hq.cards) continue;
        saved ??= afterSaving();
        if (saved === undefined) return openFort("later_window_unknown");
        const access = end.attack!.hq * Math.min(1, facts.hq.accesses / facts.hq.cards);
        protectedValue = Math.max(protectedValue, protectedTransferValue(
          points, v.agendaPointsToWin - v.opponent.agendaPoints, access, saved,
          1 + advance + Math.max(0, advance + afterScore - funds),
        ));
      } else if (card.type === "asset") {
        const use = prospectiveUse(card.definitionId, goal, economy);
        if (use) uses.push(timing(use));
      }
    }
    const inHand = uses.some((u) => u.earlier);
    if (!inHand && !protectedValue && !prebuild) return openFort("on_demand");
    let agendas = 0,
      earlierScores = 0,
      earlierIncome = 0;
    const deadlines = [];
    for (const [id, n] of inventory) {
      if (!n) continue;
      const agenda = planningCardFactsByDefinitionId(id)?.type === "agenda";
      if (agenda) agendas += n;
      if (!prebuild) continue;
      const use = prospectiveUse(id, goal, economy);
      if (!use) {
        if (agenda) return openFort("agenda_terms");
        continue;
      }
      const when = timing(use);
      if (use.kind === "agenda") {
        deadlines.push({
          definitionId: id,
          copies: n,
          advance: use.advance,
          afterScore: use.afterScore,
          ...when,
        });
        if (when.earlier) earlierScores += n;
      } else if (when.earlier) earlierIncome += n;
    }
    const earlier = inHand ? 1 : (earlierScores + earlierIncome) / cards;
    // The Runner can save through the first window. Do not promise
    // protection after an intervening draw using the original wallet.
    if (renew && earlier) {
      const later = saved ?? afterSaving();
      if (later === undefined) return openFort("later_window_unknown");
      if (later > 0)
        return {
          status: "unavailable" as const,
          reason: "saved_runner_access" as const,
          binding: {
            site: slot.site,
            ice: slot.ice,
            root: slot.root,
            capacity: slot.capacity,
            added: slot.added,
          },
          jointRez: slot.jointRez,
          funds: slot.funds,
        };
    }
    const option = fortUseValue(earlier, end.free, funds, renew, protectedValue);
    const demand: ReserveDemand =
      end.attack!.rd > 0 || (end.pressureHQ > 1 && !hqCovered)
        ? "central"
        : hqCovered
          ? "covered"
          : end.pressureHQ
            ? "next_agenda"
            : "second_agenda";
    // A card already in this fort is no longer an alternative in hand.
    // No new scarcity charge or replacement quote is needed to keep it.
    const needsReserve = slot.added && demand !== "covered";
    // With only a second-agenda demand and no held ICE, the event is exactly
    // two agenda draws. Neither can be a replacement ICE, so a projected
    // replacement-stock count is immaterial. Do not claim to know that count.
    const secondAgendaWithoutHeldIce =
      needsReserve &&
      demand === "second_agenda" &&
      !v.own.gripOrHq.some((card) => card.type === "ice");
    const reserves =
      needsReserve && !secondAgendaWithoutHeldIce
        ? spareIce(current, inventory, option.use ? funds : end.free)
        : undefined;
    if (reserves === null) return openFort("replacement_unknown");
    const missing = secondAgendaWithoutHeldIce
      ? missingSecondAgendaReserve(cards, agendas)
      : reserves
        ? missingReserve(
            demand,
            cards,
            agendas,
            reserves.inDeck,
            reserves.inHand,
          )
        : 0;
    if (missing === null) return openFort("reserve_horizon");
    return {
      ...slot,
      reason: "priced" as const,
      uses,
      deadlines,
      cards,
      earlierScores,
      earlierIncome,
      option,
      earlier: option.use ? earlier : 0,
      demand,
      reserves,
      missing,
    };
  });
  const uncertain = candidates.find((c) => c.status === "open");
  if (uncertain) return uncertain;
  // Alternative sites do not accumulate. Prefer an existing, equally
  // useful fort before requiring another layer for the same deadline.
  const priced = candidates.filter((c) => c.status === "protected");
  const best =
    priced.sort(
      (a, b) =>
        b.option.value - a.option.value ||
        Number(a.added) - Number(b.added) ||
        a.jointRez - b.jointRez ||
        (a.site < b.site ? -1 : a.site > b.site ? 1 : 0),
    )[0] ?? candidates.find((c) => c.status === "unavailable")!;
  // Preserve the other payments, lost slots and deadlines without carrying
  // a forecast closure or adding their values to the one usable opportunity.
  return {
    ...best,
    alternatives: [...unavailable, ...candidates].filter(
      (c) => c !== best && c.status !== "open",
    ),
  };
}

// A trial values one newly protected, usable slot, not the number of forts.
// The source must still be in hand. This is no forecast of a payout or score.
export function trialFortUse(
  input: AiDecisionInput,
  origin: End,
  end: End,
  windows: HoldWindows,
  installs: readonly FortPlacement[],
) {
  const close = windows.get(end);
  if (!close?.complete || !end.attack || end.agendas || end.ice <= origin.ice)
    return;
  const v = close.projectedView;
  if (v.own.corpEndTurnCreditObligation?.creditsDue ||
      restrictedRezSource(v) || v.own.corpCreditGainDebt ||
      !v.own.corpFutureFlexibleClicks?.[0] || !scoringTurns(v) ||
      v.own.gripOrHq.length > v.own.maxHandSize)
    return;
  const candidates = iceForts(v).filter(site =>
    site.ice.some(c => installs.some(a => a.source === c.instanceId)) &&
    remoteCapacity(v, site) === "vacant");
  if (!candidates.length) return;
  const current: AiDecisionInput = {
    ...input, playerView: { ...v, legalActions: [], publicEvents: [] },
    legalActions: [], eventTail: [],
  };
  if (priorFortObstacle(current, origin, windows)) return;
  const eligible = end.defenseBudget && new Set(end.defenseBudget.eligible);
  for (const site of candidates) {
    const target = input.playerView.servers.some(s => s.id === site.id)
      ? site.id : "new_remote";
    const slot = fortWindow(input, current, site, installs, eligible);
    if (slot.status !== "protected" || !slot.added) continue;
    for (const card of v.own.gripOrHq) {
      if (!card.known || (card.type !== "agenda" && card.type !== "asset")) continue;
      const install = input.legalActions.find(a =>
        a.type === "install_card" && a.source === card.instanceId &&
        a.payload?.placement === "root" && a.payload.serverId === target &&
        !a.payload.rootReplacement);
      if (!install || actionClickCost(install) !== 1 ||
          install.costs.some(c => Object.keys(c).some(
            key => key !== "clicks" && key !== "credits",
          ))) continue;
      const cost = actionCreditCost(install);
      if (cost > slot.funds) continue;
      return { site: site.id, use: card.type, jointRez: slot.jointRez,
        installCredits: cost, value: 24 };
    }
  }
}

// One origin for every completed path, independent of the recommending
// module. A protected slot can be funded, retained or consumed on later
// clicks without buying the construction again.
export function fortOpportunity(
  input: AiDecisionInput,
  origin: End,
  windows: HoldWindows,
  freeComparison: boolean,
) {
  const renew = freeComparison && !origin.agendas;
  if (
    !isCorpOpeningTurnSerial(input.playerView.turnSerial) &&
    (!renew ||
      (!origin.pressureHQ && (input as AiDecisionInputWithDeckCapabilities).ownRemoteDoctrineProfile
        ?.buildTiming !== "prebuild"))
  )
    return;
  // Avoid quoting vacant sites for a line already paid by holding,
  // an installed agenda or an immediate loss.
  let prior: ReturnType<typeof quoteFort>;
  let checked = false;
  return (
    end: End,
    counted: boolean,
    placements: () => readonly FortPlacement[],
  ) => {
    if (counted || end.agendas || (!renew && end.ice <= origin.ice) ||
        (renew && origin.pressureHQ && (end.attack?.terminal || !end.pressureHQ)))
      return;
    if (!checked && renew && iceForts(input.playerView).length > 0) {
      prior = quoteFort(input, origin, origin, windows, renew, () => []);
      checked = true;
    }
    if (prior?.status === "open") return openFort("prior_" + prior.reason);
    const previous = prior?.status === "protected" ? prior.option : undefined;
    const current = quoteFort(input, origin, end, windows, renew, placements);
    if (current?.status === "open") {
      // The end is unknown. Remove a previously proven benefit from the
      // lower bound without claiming to have proved it lost.
      return previous && previous.value > 0
        ? {
            ...current,
            previous: previous.earlier,
            optionLowerBound: -previous.value,
          }
        : current;
    }
    if (!current && !previous?.use) return;
    if (!current || current.status === "unavailable") {
      return {
        ...(current ?? {
          status: "unavailable" as const,
          reason: "lost_site" as const,
        }),
        ...fortChange(previous, undefined, 0),
      };
    }
    const purchase = current.added && prior?.status !== "protected";
    return {
      ...current,
      ...fortChange(previous, current.option, purchase ? current.missing : 0),
    };
  };
}

type FortComparison = NonNullable<ReturnType<typeof fortOpportunity>>;
export type FortReceipt = NonNullable<ReturnType<FortComparison>>;

export function fortContribution(fort: FortReceipt | undefined) {
  return fort?.status === "open" ? fort.optionLowerBound : fort?.total;
}
