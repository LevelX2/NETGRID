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
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import type { CorpPositionOutlook } from "../plans/corp-position-search";
import { scoreDelayOnInstall, type HoldWindows } from "./corp-agenda-hq";
import {
  heldAgendaFacts,
  restrictedRezSource,
} from "./corp-draw-runner-window";
import { scoringTurns } from "./corp-score-schedule";
import { spareIce } from "./corp-ice-supply";
import {
  fortTiming,
  preparedAgendaDeadlines,
  missingReserve,
  priceFort,
  type FortUse,
  type ReserveDemand,
} from "./corp-fort-value";

type End = Pick<
  CorpPositionOutlook["after"],
  "attack" | "free" | "ice" | "agendas" | "pressureHQ"
>;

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
    visibleInstalledRoot(before).length ||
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
  for (const prior of old.servers) {
    if (
      !isRemoteServerId(prior.id) ||
      !prior.ice.length ||
      visibleInstalledRoot(prior).length
    )
      continue;
    const existing = assessCorpAgendaWindowRisk(
      {
        ...current,
        playerView: { ...old, legalActions: [], publicEvents: [] },
      },
      0,
      undefined,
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
      !visibleInstalledRoot(s).length &&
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
    undefined,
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

const neutral = (reason: string) => ({ reason, total: 0 }) as const;

// A single marginal installation. Already occupied sites and simultaneous
// score bonuses cannot sell the same free slot or click a second time.
export function fortOpportunity(
  input: AiDecisionInput,
  origin: End,
  end: End,
  windows: HoldWindows,
  counted: boolean,
) {
  if (
    !isCorpOpeningTurnSerial(input.playerView.turnSerial) ||
    end.ice <= origin.ice
  )
    return;
  const close = windows.get(end);
  if (!close?.complete || !end.attack) return neutral("no_window");
  const v = close.projectedView;
  const hand = input.playerView.own.gripOrHq;
  const sites = v.servers.filter(
    (s) =>
      isRemoteServerId(s.id) &&
      !visibleInstalledRoot(s).length &&
      s.ice.some((c) => hand.some((h) => h.instanceId === c.instanceId)),
  );
  if (!sites.length) return;
  if (sites.length !== 1 || counted || end.agendas)
    return neutral("competing_use");
  const site = sites[0]!;
  const doctrine = (input as AiDecisionInputWithDeckCapabilities)
    .ownRemoteDoctrineProfile;
  if (
    !doctrine ||
    doctrine.dependency === "none" ||
    doctrine.protectionTarget === "none" ||
    !doctrine.investmentBudget.backgroundActionsPerTurn ||
    !doctrine.purposes.some((p) => p === "scoreline" || p === "mixed")
  )
    return neutral("doctrine");
  const turns = v.own.corpFutureFlexibleClicks;
  if (
    !turns ||
    restrictedRezSource(v) ||
    v.own.corpEndTurnCreditObligation?.creditsDue
  )
    return neutral("budget");
  const current: AiDecisionInput = {
    ...input,
    playerView: { ...v, legalActions: [], publicEvents: [] },
    legalActions: [],
    eventTail: [],
  };
  const inventory = knownCorpRdDefinitionCounts(current);
  const cards = v.own.stackOrRdCount;
  if (!inventory || cards < 2) return neutral("inventory");
  const risk = assessCorpAgendaWindowRisk(
    current,
    0,
    undefined,
    undefined,
    undefined,
    site.id,
  );
  if (risk.knowledge !== "known") return neutral(risk.reason);
  const access = risk.servers.find(
    (s) => s.serverId === site.id,
  )?.accessProbability;
  if (access?.numerator !== 0) return neutral("no_stop");
  const obstacle = priorFortObstacle(current, origin, windows);
  if (obstacle) return neutral(obstacle);
  const funds = v.own.credits - risk.jointRezCredits;
  const economy = doctrine.purposes.some(
    (p) => p === "asset_economy" || p === "mixed",
  );
  const timing = (use: FortUse) => fortTiming(use, funds, turns, cards);
  const goal = v.agendaPointsToWin - v.own.agendaPoints;
  const uses = [];
  for (const card of v.own.gripOrHq) {
    if (!card.known || !card.definitionId) return neutral("unknown_hand");
    if (card.type === "agenda") {
      const facts = heldAgendaFacts({ input, agenda: card.instanceId }, close);
      const delay = scoreDelayOnInstall(input, card.instanceId);
      if (facts.status !== "known" || delay === undefined)
        return neutral("agenda_terms");
      uses.push(
        timing({
          kind: "agenda",
          advance: facts.info.advance,
          afterScore: facts.info.afterScore,
          delay,
        }),
      );
    } else if (card.type === "asset") {
      const use = prospectiveUse(card.definitionId, goal, economy);
      if (use) uses.push(timing(use));
    }
  }
  const inHand = uses.some((u) => u.earlier);
  const prebuild = doctrine.buildTiming === "prebuild";
  if (!inHand && !prebuild) return neutral("on_demand");
  let agendas = 0,
    earlierScores = 0,
    earlierIncome = 0;
  for (const [id, n] of inventory) {
    if (!n) continue;
    if (planningCardFactsByDefinitionId(id)?.type === "agenda") agendas += n;
    if (!prebuild) continue;
    const use = prospectiveUse(id, goal, economy);
    if (!use || !timing(use).earlier) continue;
    if (use.kind === "agenda") earlierScores += n;
    else earlierIncome += n;
  }
  const earlier = inHand ? 1 : (earlierScores + earlierIncome) / cards;
  // With no points in HQ the ordinary risk proof omits that server.
  // An installed card alone cannot certify cover against the visible rig.
  const hq = v.servers.find((s) => s.id === "hq");
  let hqCovered = end.pressureHQ > 0 && end.attack.hq === 0;
  if (!end.pressureHQ && hq?.ice.length) {
    const central = assessCorpAgendaWindowRisk(
      current,
      risk.jointRezCredits - end.attack.rez,
      undefined,
      undefined,
      undefined,
      "hq",
    );
    if (central.knowledge !== "known") return neutral("hq_protection");
    hqCovered =
      central.servers.find((s) => s.serverId === "hq")?.accessProbability
        .numerator === 0;
  }
  const demand: ReserveDemand =
    end.attack.rd > 0 || (end.pressureHQ > 1 && !hqCovered)
      ? "central"
      : hqCovered
        ? "covered"
        : end.pressureHQ
          ? "next_agenda"
          : "second_agenda";
  const reserves = spareIce(current, inventory, funds);
  if (!reserves && demand !== "covered") return neutral("replacement_unknown");
  const missing =
    demand === "covered"
      ? 0
      : missingReserve(
          demand,
          cards,
          agendas,
          reserves!.inDeck,
          reserves!.inHand,
        );
  if (missing === null) return neutral("reserve_horizon");
  return {
    reason: "priced" as const,
    uses,
    cards,
    earlierScores,
    earlierIncome,
    earlier,
    demand,
    reserves,
    missing,
    funds,
    jointRez: risk.jointRezCredits,
    ...priceFort(earlier, missing, end.free, funds),
  };
}

export type FortReceipt = NonNullable<ReturnType<typeof fortOpportunity>>;
