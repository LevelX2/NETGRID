import { projectedExitBoundary, type projectedCompletion } from "./corp-turn-completion";
import {
  openVirusDeadline,
  type projectedVirusWindow,
} from "../corp/virus-pressure/virus-outlook";
import { hasPunishSource, punishWindow } from "../corp/punish/punish-outlook";
import {
  prepareAmbushReview,
  preparesAmbush,
} from "../corp/ambush/ambush-outlook";
import { remoteCapacity } from "../corp/scoring-remote/scoring-remote-sites";
import type {
  CorpTurnForecast,
  CorpTurnOption,
  CorpTurnStep,
} from "@netgrid/engine";
import type {
  CorpStrategicContext,
  CorpStrategySources,
  describeStrategyLine,
  Frozen,
} from "./corp-strategic-offers";
import {
  isMaterialCentralInstall,
  isAgendaTransferLayer,
  isScoreFortLayer,
  isFortReuse,
  singleAgendaOpening,
} from "./corp-strategic-offers";
import {
  positionBoard,
  positionDelta,
  totalPosition,
  traceIncome,
  type IncomeUse,
} from "./corp-position-value";

import { hasCorpActionRiskProjection, readCorpActionRiskProjection } from "../corp/defense/corp-action-risk-projection";
import { protectedSaleTargets } from "../corp/defense/corp-ice-liquidation";
import { economyBalance, operationFundingTargets } from "../corp/economy/economy-alternatives";
import { creditUse } from "./corp-credit-use";
import { corpRezHostedCreditPayoutProfile } from "../runtime/corp-canonical-credit-facts";
import { isRemoteServerId } from "@netgrid/shared";
import { actionCapacityProjectionForLegalAction } from "../actions/action-capacity-projection";
import type { AgendaWindowObservation } from "./corp-agenda-observation";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import {
  orderedContinuations,
  scheduleCorpSearch,
  type CorpSearchPlan,
  type Refinement,
} from "./corp-search-schedule";
import {
  agendaAfterIce,
  scoreLayerSite,
  freeAgendaAfterIce,
  type AgendaAfterIceReview,
} from "./corp-agenda-after-ice";
type Entry = ReturnType<typeof describeStrategyLine>;
type Position = ReturnType<typeof positionBoard>;
type Move = Pick<
  CorpTurnOption,
  "type" | "clicks" | "credits" | "activation"
> & {
  cashAfter: number;
  restrictedAfter?: number;
  forfeitAfter?: number;
  clicksAfter: number;
  inactiveRoot?: true;
  ambushSetup?: true;
  completion?: ReturnType<typeof projectedCompletion>;
  virusPressure?: ReturnType<typeof projectedVirusWindow>["window"];
  punishment?:
    | { status: "game_over" | "out_of_time" | "source_lost" | "unknown" }
    | { status: "reviewed"; window: ReturnType<typeof punishWindow> };
  financed: boolean;
};
type ReviewStep = Pick<CorpTurnOption, "matches"> & {
  openingScore?: true;
  exposedInstall?: true;
  exposedRecipient?: string;
  acceleration?: true;
};
type HoldAlternative = { step: ReviewStep; end: CorpTurnStep };
type InstallComparison = NonNullable<
  import("./corp-decision-observation").CorpDecisionObservation["previews"][number]["incomeComparison"]
>;
type InstallReview = (
  install: CorpTurnStep,
  alternatives: readonly HoldAlternative[],
  observe?: (comparison: InstallComparison) => void,
) => string | null;
type InspectPosition = (
  head: string,
  path: readonly ReviewStep[],
  view: Extract<CorpTurnStep, { known: true }>["view"],
) => (
  step: ReviewStep,
  provider: Entry["option"]["provider"],
  recordIce?: (
    quote: ReturnType<
      typeof import("./corp-installation-review").observeIceInstall
    >,
  ) => void,
  compareWithHold?: (review: InstallReview) => void,
) => string | null;
export type PlanCheck = InspectPosition & {
  completion?: (
    ...position: Parameters<InspectPosition>
  ) => ReturnType<typeof projectedCompletion>;
  virus?: (
    ...position: Parameters<InspectPosition>
  ) => ReturnType<typeof projectedVirusWindow>;
  punish?: (
    ...position: Parameters<InspectPosition>
  ) => ReturnType<typeof punishWindow>;
};
export type CorpPositionOutlook = {
  // Private index of the actual Engine projection, not a plan or action ID.
  endVisit?: number;
  review?: {
    pruned?: number;
    checked: number;
    refused: {
      depth: number;
      type: string;
      provider: Entry["option"]["provider"];
      reason: string;
    }[];
  };
  goalPressure?: true;
  before: Position;
  after: Position;
  steps: Move[];
  unlocked: Move[][];
  income?: IncomeUse;
  earlyDefense?: true;
  receipts?: {
    payouts: number;
    sales: number;
    protectedSales: number;
    funded: boolean;
  };
  nodes: number;
  limited: boolean;
  stop: string;
};
// Never serialize the projection functions, source, target or order into
// strategic facts. They are private evidence used when a real step is offered.
export type VerifiedNext = Pick<
  CorpTurnOption,
  "matches" | "source" | "server"
> & { buildsFort?: boolean; provider?: Entry["option"]["provider"] };
const nextSteps = new WeakMap<
  Frozen<CorpPositionOutlook>,
  readonly VerifiedNext[]
>();
const projects = new WeakMap<CorpPositionOutlook, AgendaAfterIceReview>();
export function projectReviews(roots: CorpPositionOutlook[]) {
  return roots.flatMap((root) => projects.get(root) ?? []);
}
// Only complete endpoints are collected. Their exact action matchers
// remain private even when the search still has unexplored branches.
type CompletedEnd = Pick<
  CorpPositionOutlook,
  "steps" | "after" | "income" | "endVisit"
> & {
  path: readonly VerifiedNext[];
};
const completed = new WeakMap<CorpPositionOutlook, CompletedEnd[]>();
const firstAssessments = new WeakMap<
  CorpPositionOutlook,
  CorpPositionOutlook
>();
/** The first complete measured path is distinct from exhaustive search. */
export function positionFirstAssessment(outlook: CorpPositionOutlook) {
  return firstAssessments.get(outlook);
}
export type EndCollection = "funded" | "measured" | "competition";

export function completedSiblings(
  roots: CorpPositionOutlook[],
  collection: EndCollection,
) {
  if (
    roots.some(
      (r) =>
        r.limited ||
        r.stop !== "turn_complete" ||
        r.after.window !== "measured" ||
        (collection === "funded" ? r.after.free < 0 : !r.after.attack),
    )
  )
    return [];
  return roots.flatMap((root, option) =>
    (completed.get(root) ?? []).flatMap(({ path, ...end }) => {
      if (path === nextSteps.get(root)) return [];
      const outlook = { ...root, ...end };
      nextSteps.set(outlook, path);
      return [
        {
          option,
          outlook,
          followUps: path.map(({ source, server }) => ({ source, server })),
        },
      ];
    }),
  );
}

// Each sibling belongs to its original executable head. A binding with
// a proven improvement must keep its best admissible end. Without one,
// retain the measured peak so the owner can explain its veto.
export function bestEndingSlots(
  count: number,
  extra: readonly { option: number }[],
  scores: readonly number[],
  preferEqual?: (next: number, current: number) => boolean,
  improves?: (slot: number) => boolean,
) {
  const selected = Array.from({ length: count }, (_, i) => i);
  extra.forEach(({ option }, i) => {
    const slot = count + i;
    const current = selected[option]!;
    const candidate = improves?.(slot);
    if (
      candidate !== improves?.(current)
        ? candidate
        : scores[slot]! > scores[current]! ||
          (scores[slot] === scores[current] && preferEqual?.(slot, current))
    ) selected[option] = slot;
  });
  return selected;
}

export function positionContinuation(o: Frozen<CorpPositionOutlook>) {
  const path = nextSteps.get(o);
  if (!path || path.length !== o.steps.length - 1)
    throw Error("corp_position:missing_path");
  return path;
}
type Node = {
  effect?: Refinement;
  finishesDefense?: true;
  cashTail?: true;
  installReview?: InstallReview;
  remoteUsed: number;
  path: VerifiedNext[];
  root: number;
  steps: Move[];
  move: Pick<CorpTurnOption, "type" | "credits" | "clicks" | "project">;
  financed: boolean;
};
function followUps(n: Node, extra?: CorpTurnOption) {
  const targets = n.path.map(({ source, server }) => ({ source, server }));
  if (extra) targets.push({ source: extra.source, server: extra.server });
  return targets;
}

export const corpPositionSearchLimit = 24;
// A full hand with competing central installations needs both the
// cash route and the hand-reducing alternative.
export function independentSearchLimit(size: number, compareHands = false) {
  return Math.max(corpPositionSearchLimit, size * (compareHands ? 5 : 4));
}
export function compareHandRoutes(input: CorpStrategySources["input"]) {
  const { own } = input.playerView;
  return (
    own.clicks >= 3 &&
    own.gripOrHq.length >= own.maxHandSize &&
    !own.gripOrHq.some((card) => card.type === "agenda") &&
    own.gripOrHq.filter((card) => card.known && card.type === "ice").length >=
      2 &&
    input.legalActions.some((a) => a.type === "gain_credit") &&
    input.legalActions.some((a) => a.type === "draw_card")
  );
}
// Offline experiment only. Visit order never changes offer indexes or ranking.
type SearchExperiment = Readonly<{
  mode: "breadth_first" | "first_end" | "agenda_first_end";
  visitOrder: "forward" | "reverse";
}>;
const cache = new WeakMap<
  CorpTurnForecast,
  Map<string, CorpPositionOutlook[]>
>();

// Breadth first, one next branch per head per pass. Only the current owner
// binding can ever execute. Future options are fresh native projections.
export function positionOutlooks(
  forecast: CorpTurnForecast & {
    // Opt-in comparison evidence, local to this forecast. Never serialized.
    windows?: WeakMap<object, ReturnType<CorpTurnForecast["wait"]>>;
    rootEnds?: WeakMap<object, CorpTurnStep>;
    openingFort?: true;
    compareDefense?: import("../simulation/corp-funded-window").DefenseComparison;
  },
  s: CorpStrategySources,
  c: Frozen<CorpStrategicContext>,
  entries: Entry[],
  purposeCredits = false,
  followUpOffers = false,
  incomeActions = false,
  earlyDefense = false,
  planCheck?: PlanCheck,
  goalPressure = false,
  observation?: import("./corp-decision-observation").CorpDecisionObservation,
  fundingPurposes?: ReadonlyMap<Entry, string>,
  collection?: EndCollection,
  reviewProject = false,
  experiment?: SearchExperiment,
  fairComparison = false,
  searchPlan?: CorpSearchPlan,
) {
  const { input } = s;
  if (forecast.version !== input.playerView.stateVersion)
    throw Error("corp_position:stale");
  if (experiment?.mode === "agenda_first_end" && (!reviewProject || !planCheck))
    throw Error("corp_position:missing_experiment_review");
  const compareHands =
    fairComparison && collection === "competition" && compareHandRoutes(input);
  // Extra agenda offers must not crowd the basic credit continuation
  // out of the comparison. Reuse the same round within the existing cap.
  const compareCash = compareHands ||
    (fairComparison && collection === "competition" &&
      input.playerView.own.clicks >= 3 &&
      input.playerView.own.gripOrHq.length > input.playerView.own.maxHandSize &&
      input.playerView.own.gripOrHq.filter(c => c.type === "agenda").length >= 2);
  const commandCount = searchPlan
    ? new Set(searchPlan.groups.map((g) => g.command)).size
    : entries.length;
  const limit = fairComparison
    ? independentSearchLimit(commandCount, compareHands)
    : corpPositionSearchLimit;
  const firstEnd =
    fairComparison || (experiment && experiment.mode !== "breadth_first");
  const agendaFirst = experiment?.mode === "agenda_first_end";
  const standardKey = JSON.stringify([
    purposeCredits,
    followUpOffers,
    incomeActions,
    earlyDefense,
    !!planCheck,
    goalPressure,
    !!fundingPurposes,
    collection,
    reviewProject,
    fairComparison,
    entries.map((x) => [x.binding.action, x.binding.candidate]),
  ]);
  const key = experiment
    ? JSON.stringify([experiment.mode, experiment.visitOrder, standardKey])
    : standardKey;
  const memo = cache.get(forecast) ?? new Map<string, CorpPositionOutlook[]>();
  cache.set(forecast, memo);
  const hit = memo.get(key);
  // Test observations count actual work. Warm experiment calls with an
  // observer must reproduce visits instead of returning an empty trace.
  if (!searchPlan && hit && !(experiment && observation)) return hit;
  if (observation) {
    observation.searchLimit = limit;
    observation.previews = [];
    observation.projectedIce = [];
    delete observation.search;
    delete observation.waitWindow;
  }
  const opening = earlyDefense && c.position.turnSerial <= 4;
  const trackPunish = fairComparison && collection === "competition";
  const trackVirus =
    fairComparison &&
    collection === "competition" &&
    entries.some((e) => e.option.virusPressure);
  const hadPunish = trackPunish && !!input.playerView.corpPunishRouteQuoteSet;
  const reviewAmbush =
    fairComparison && collection === "competition"
      ? prepareAmbushReview(input, s.domain.ambushes)
      : undefined;
  const wait = forecast.wait();
  const before = positionBoard(
    input,
    input.playerView,
    wait,
    opening,
    goalPressure,
    observation
      ? (w) => {
          observation.waitWindow = w;
        }
      : undefined,
    collection === "competition",
    fairComparison ? forecast.compareDefense : undefined,
    fairComparison && collection === "competition",
    reviewAmbush,
  );
  forecast.windows?.set(before, wait);
  const heads = entries.map((e) => {
    const a = input.legalActions.find((a) => a.actionId === e.binding.action);
    if (!a) throw Error("corp_position:unbound");
    return a;
  });
  const offers = entries.map((e) => e.option);
  // A break-even campaign may enter via Hand or a direct command. Its
  // terms justify looking for a rez, not a payment or a recommendation.
  // Only fresh native continuations of this exact install can pay out.
  const manualPools = incomeActions
    ? new Set(
        input.playerView.own.gripOrHq.flatMap((card) =>
          card.known &&
          card.type === "asset" &&
          corpRezHostedCreditPayoutProfile(card.definitionId, true)
            ? [card.instanceId]
            : [],
        ),
      )
    : undefined;
  // A preparation can take several clicks. Only the projected Engine
  // command and its fresh owner check can confirm the payment.
  const targets =
    fairComparison && collection === "competition" && planCheck
      ? operationFundingTargets(input)
      : undefined;
  const freeOperations = entries.flatMap(({ binding, option }, i) => {
    const effect = option.economyEffect;
    return binding.need === null &&
      binding.plan === binding.root &&
      effect?.kind === "receipt" &&
      effect.source === "operation" &&
      effect.timing === "immediate" &&
      !effect.cardsDrawn &&
      effect.net > 0
      ? [{ source: heads[i]!.source, gain: effect.net }]
      : [];
  });
  // A plan that spends two cards can make holding in HQ look worse
  // than it is. Under pressure, sample the intact hand and a single
  // payout as well as the ordinary operation chains. Pick only a unique
  // highest net receipt for the latter anchor, never an input-order tie.
  const compareHolding =
    fairComparison &&
    collection === "competition" &&
    before.agendas === 0 &&
    !!before.attack?.hq &&
    entries.some((entry) => entry.recipient?.development);
  const receipts = compareHolding ? freeOperations : [];
  const bestGain = Math.max(...receipts.map((r) => r.gain));
  const leaders = receipts.filter((r) => r.gain === bestGain);
  const singlePayout = leaders.length === 1 ? leaders[0]!.source : undefined;
  const sales = offers.map((o, i) => {
    if (!incomeActions || !o.liquidation) return;
    const paths = protectedSaleTargets(input, heads[i]!);
    const use = creditUse(c, o, offers);
    return { paths, funded: use?.closes === true };
  });
  // Ordinary current owner income can complete a transferred agenda's
  // turn even when its own P4 head was excluded from the P3 comparison.
  const fortProjects = entries.map((entry) =>
    fairComparison && isScoreFortLayer(entry.option)
      ? entry.recipient
      : undefined,
  );
  const transferComparison =
    forecast.openingFort &&
    (fortProjects.some(Boolean) ||
      (singleAgendaOpening(input) &&
        entries.some(
          ({ option }) => isAgendaTransferLayer(option) || isFortReuse(option),
        )));
  // An ordinary payment and a central installation compete for different
  // jobs. Keep both orders inside the existing search, with a new owner
  // check after each step. No score, state or permission travels with it.
  const independentIncome = new Map(
    targets
      ? freeOperations.map(({ source, gain }) => [source, gain] as const)
      : [],
  );
  const currentIncomeSources = new Map(
    (transferComparison ? s.offers : []).flatMap(({ head }) => {
      const order = s.funding.get(head.candidateId);
      const action = input.legalActions.find(
        (a) => a.actionId === head.currentBinding.actionId,
      );
      return order?.kind === "income" && action?.type === "play_operation"
        ? [[action.source, order.gain] as const]
        : [];
    }),
  );
  const accelerators = new Set(
    fairComparison && collection === "competition" && planCheck &&
      input.profileId === "corp-maestro-v0.1-hard"
      ? heads.flatMap(action => {
          if (action.type !== "play_operation") return [];
          const capacity = actionCapacityProjectionForLegalAction(action);
          return capacity.kind === "immediate_unrestricted_gain" &&
            capacity.netCurrentTurnActionDelta > 0 ? [action.source] : [];
        })
      : [],
  );
  const prepared = new Set(
    [...s.funding.values()].flatMap((f) =>
      f.kind === "prepare_operation" ? [f.operation] : [],
    ),
  );
  const best: CorpPositionOutlook[] = entries.map((_, i) => ({
    ...(planCheck ? { review: { checked: 0, refused: [] } } : {}),
    ...(goalPressure ? { goalPressure: true as const } : {}),
    ...(opening ? { earlyDefense: true as const } : {}),
    ...(incomeActions
      ? {
          receipts: {
            payouts: 0,
            sales: 0,
            protectedSales: sales[i]?.paths.length ?? 0,
            funded: sales[i]?.funded === true,
          },
        }
      : {}),
    before,
    after: before,
    steps: [],
    unlocked: [],
    nodes: 0,
    limited: false,
    stop: "budget",
  }));
  const quality = entries.map(() => -Infinity);
  let budget = limit;
  // First exhaust the unmodified queues. A new line must not evict an
  // existing leaf merely because its parent was visited earlier.
  const pendingProjects = reviewProject ? new Map<number, Node>() : undefined;
  const laterProjects: Node[] = [];
  // Siblings share the exact same prefix object. Two payments under
  // one root can lead to different hands and different defense bills.
  const holdEnds = new WeakMap<Move[], HoldAlternative[]>();
  const queues: Node[][] = entries.map((e, root) => [
    {
      root,
      remoteUsed:
        e.option.role === "remote" && e.option.provider !== "remote" ? 1 : 0,
      steps: [],
      path: [],
      financed: false,
      move: {
        type: heads[root]!.type,
        clicks: e.option.immediate.clicks,
        credits: e.option.immediate.credits,
        project: () => forecast.start(e.binding.action),
      },
    },
  ]);
  // A native quote can already certify the first draw's information
  // boundary. Keep the owner slot and estimate, but don't spend a second
  // forecast call on the same boundary. One redundant visit could prevent
  // an entire fair round from reaching the remaining turn ends.
  if (fairComparison) {
    for (const [root, action] of heads.entries()) {
      if (
        action.type !== "draw_card" ||
        !hasCorpActionRiskProjection(input, action)
      )
        continue;
      const quote = readCorpActionRiskProjection(input, action);
      if (quote.complete || quote.reason !== "information_boundary") continue;
      queues[root]!.length = 0;
      best[root]!.stop = quote.reason;
      observation?.previews.push({
        visit: "excluded",
        option: root,
        path: [action.type],
        followUps: [],
        stop: quote.reason,
        value: null,
        preferred: false,
      });
    }
  }
  const visitOrder =
    experiment?.visitOrder === "reverse" ? [...queues].reverse() : queues;
  const measurableEnd = firstEnd ? new Set<number>() : undefined;
  function visit(n: Node) {
    const b = best[n.root]!;
    b.nodes++;
    budget--;
    const q: CorpTurnStep = n.move.project();
    // The ordinary queue runs first. Reuse its exact native endings
    // instead of spending more transitions outside the shared budget.
    if (!n.installReview && n.path.length)
      holdEnds.get(n.steps)?.push({ step: n.path.at(-1)!, end: q });
    let comparison:
      | { incomeComparison: InstallComparison }
      | { fortComparison: InstallComparison }
      | undefined;
    const refused =
      n.installReview && q.known
        ? n.installReview(
            q,
            holdEnds.get(n.steps)!,
            observation
              ? (record) => {
                  comparison =
                    heads[n.root]!.type === "install_card"
                      ? { fortComparison: record }
                      : { incomeComparison: record };
                }
              : undefined,
          )
        : null;
    if (refused)
      b.review!.refused.push({
        depth: 2,
        type: n.move.type,
        provider: "score",
        reason: refused,
      });
    if (!q.known || refused) {
      observation?.previews.push({
        visit: limit - budget,
        option: n.root,
        path: [...n.steps.map((s) => s.type), n.move.type],
        followUps: followUps(n),
        ...comparison,
        stop: q.known ? refused! : q.reason,
        value: null,
        preferred: false,
      });
      if (!q.known && !b.steps.length) b.stop = q.reason;
      return q.known ? refused! : q.reason;
    }
    const { view } = q;
    const head = heads[n.root]!;
    if (q.activation && b.receipts) {
      if (q.activation === "ice_sale") b.receipts.sales++;
      else b.receipts.payouts++;
    }
    // Bind only the native result of this command. A deferred activation
    // remains a separate decision and gives this placement no protection.
    const inactiveRoot =
      fairComparison && !n.steps.length && head.type === "install_card" &&
      head.payload?.placement === "root" &&
      view.servers.some((site) =>
        (head.payload?.serverId === "new_remote"
          ? !input.playerView.servers.some((before) => before.id === site.id)
          : site.id === head.payload?.serverId) &&
        visibleInstalledRoot(site).some((card) =>
          card.instanceId === head.source && card.known &&
          (card.type === "asset" || card.type === "upgrade") &&
          card.rezzed === false,
        ),
      );
    let agendaWindow: AgendaWindowObservation | undefined;
    const after = positionBoard(
      input,
      view,
      q.runnerWindow,
      opening,
      goalPressure,
      observation
        ? (w) => {
            agendaWindow = w;
          }
        : undefined,
      collection === "competition",
      fairComparison ? forecast.compareDefense : undefined,
      fairComparison && collection === "competition",
      reviewAmbush,
    );
    // The effect of another owner's action is checked at its real prefix,
    // before spending the next click. Never promise a command after game end.
    const virusPressure =
      trackVirus &&
      !q.terminal &&
      planCheck?.virus &&
      view.timingPoint === "corp_action.main" &&
      view.activeSide === "corp" &&
      !view.pendingChoice
        ? planCheck.virus(head.actionId, n.path, view)
        : undefined;
    const source = trackPunish && hasPunishSource(view);
    const punishment: Move["punishment"] =
      !source && !hadPunish
        ? undefined
        : q.terminal
          ? { status: "game_over" }
          : !source
            ? { status: "source_lost" }
            : !view.own.clicks
              ? { status: "out_of_time" }
              : planCheck?.punish &&
                  view.timingPoint === "corp_action.main" &&
                  view.activeSide === "corp" &&
                  !view.pendingChoice
                ? {
                    status: "reviewed",
                    window: planCheck.punish(head.actionId, n.path, view),
                  }
                : { status: "unknown" };
    const reviewExit =
      fairComparison &&
      collection === "competition" &&
      !q.terminal &&
      view.own.clicks === 0;
    const completion =
      reviewExit &&
      view.timingPoint === "corp_action.main" &&
      view.activeSide === "corp" &&
      !view.pendingChoice
        ? planCheck?.completion?.(head.actionId, n.path, view)
        : undefined;
    const balance = economyBalance(view.own);
    const steps: Move[] = [
      ...n.steps,
      {
        type: n.move.type,
        ...(inactiveRoot ? { inactiveRoot: true as const } : {}),
        ...(virusPressure ? { virusPressure: virusPressure.window } : {}),
        ...(punishment ? { punishment } : {}),
        ...(completion ? { completion } : {}),
        // Keep the first setup step even if a later agenda displaces it.
        ...(preparesAmbush(after) && !n.steps.some((s) => s.ambushSetup)
          ? { ambushSetup: true }
          : {}),
        ...(q.activation ? { activation: q.activation } : {}),
        clicks: n.move.clicks,
        credits: n.move.credits,
        cashAfter: view.own.credits,
        ...(balance.installRezOnly
          ? { restrictedAfter: balance.installRezOnly }
          : {}),
        ...(balance.forfeit ? { forfeitAfter: balance.forfeit } : {}),
        clicksAfter: view.own.clicks,
        financed: n.financed,
      },
    ];
    if (n.financed) b.unlocked.push(steps);
    const skipped = (move: CorpTurnOption, stop: string) =>
      observation?.previews.push({
        visit: "excluded",
        option: n.root,
        path: [...steps.map((s) => s.type), move.type],
        followUps: followUps(n, move),
        stop,
        value: null,
        preferred: false,
      });
    let inspect: ReturnType<PlanCheck> | undefined;
    // The trials compare a contested installation only against holds of
    // this parent. A stop here must never transfer it to another queue.
    let localInstalls: Node[] | undefined;
    const continuations = searchPlan
      ? orderedContinuations(q.continuations)
      : q.continuations;
    const layerSite =
      reviewProject &&
      fairComparison &&
      collection === "competition" &&
      !q.terminal &&
      planCheck
        ? scoreLayerSite(input, entries[n.root]!, head, view)
        : undefined;
    const second = n.path.length === 1 ? n.path[0] : undefined;
    const afterLayer =
      layerSite &&
      second?.provider === "defense" &&
      second.server === layerSite.id &&
      layerSite.ice.some((c) => c.instanceId === second.source);
    const project =
      reviewProject && (!n.path.length || afterLayer) && !q.terminal
        ? agendaAfterIce(input, entries[n.root]!, head, view, continuations)
        : undefined;
    if (project) {
      projects.set(b, {
        ...project.evidence,
        option: n.root,
        extra: false,
        reason: project.move ? "already_ranked" : "not_projected",
      });
    }
    // Spend the shared branch on the still exposed central first. Only the
    // projected owner review can admit the move. Its own endpoint prices
    // the joint reserve and access after both installations.
    const centralRisk =
      collection === "competition" &&
      (fairComparison ||
        (!n.path.length && isMaterialCentralInstall(offers[n.root]!)))
        ? after.attack
        : null;
    const incomeOrders =
      independentIncome.size >= 2 &&
      (independentIncome.has(head.source) ||
        isMaterialCentralInstall(offers[n.root]!)) &&
      !entries[n.root]!.recipient;
    const chain =
      forecast.openingFort &&
      planCheck &&
      collection === "competition" &&
      head.payload?.serverId === "rd" &&
      head.payload.placement === "ice" &&
      singleAgendaOpening(input);
    const rootOffer = offers[n.root]!;
    const noContinuationValue =
      rootOffer.replacesAsset || rootOffer.requiresProjectQuote;
    const reviewDoubleLayer =
      fairComparison &&
      collection === "competition" &&
      planCheck &&
      head.type === "play_operation" &&
      steps[0]!.cashAfter - (steps[0]!.restrictedAfter ?? 0) > before.cash &&
      steps[0]!.clicksAfter >= 2 &&
      after.attack?.terminal &&
      after.attack.rd > 0 &&
      input.playerView.own.gripOrHq.filter((c) => c.type === "ice").length >= 2;
    const accelerated = fairComparison && collection === "competition" &&
      steps.some((s, i) => s.type === "play_operation" &&
        s.clicksAfter > (i ? steps[i - 1]!.clicksAfter : before.clicks));
    const scoreSite = accelerators.size && head.payload?.placement === "ice" &&
      view.servers.find(s => isRemoteServerId(s.id) &&
        remoteCapacity(view, s) === "vacant" &&
        s.ice.some(c => c.instanceId === head.source));
    // A protected, still empty site can have a financing question even
    // without an agenda in HQ. Keep the unspent-credit line as a control.
    // This is a question for the existing end evaluator, not a fort bonus.
    const emptyFort =
      searchPlan &&
      head.type === "install_card" &&
      head.payload?.placement === "ice" &&
      !entries[n.root]!.recipient &&
      view.servers.find(
        (site) =>
          isRemoteServerId(site.id) &&
          remoteCapacity(view, site) === "vacant" &&
          site.ice.some((card) => card.instanceId === head.source),
      );
    const cashPath =
      searchPlan &&
      !entries[n.root]!.recipient &&
      !entries[n.root]!.binding.need &&
      (emptyFort || head.type === "gain_credit") &&
      steps.slice(1).every((step) => step.type === "gain_credit");
    // Require a genuine increase of unrestricted cash at every step.
    // A delegated payment or a preparation has its own beneficiary.
    const receiptPath =
      fairComparison &&
      collection === "competition" &&
      view.own.clicks > 0 &&
      !entries[n.root]!.operation &&
      !entries[n.root]!.recipient &&
      rootOffer.economyEffect?.kind === "receipt" &&
      rootOffer.economyEffect.timing === "immediate" &&
      rootOffer.economyEffect.net > 0 &&
      steps.every((step, i) => {
        const prior = steps[i - 1];
        return (
          (step.type === "gain_credit" ||
            step.type === "play_operation" ||
            step.activation === "payout") &&
          step.cashAfter - (step.restrictedAfter ?? 0) >
            (prior
              ? prior.cashAfter - (prior.restrictedAfter ?? 0)
              : before.cash)
        );
      });
    const { binding } = entries[n.root]!;
    const freeIncome =
      collection === "competition" &&
      binding.need === null &&
      binding.root === binding.plan &&
      balance.general > before.cash &&
      (fairComparison
        ? receiptPath
        : view.own.clicks === 1 &&
          !n.path.length &&
          (head.type === "gain_credit" || head.type === "play_operation") &&
          rootOffer.role === "economy" &&
          rootOffer.provider === "economy");
    const options = (noContinuationValue ? [] : continuations)
      .flatMap((move) => {
        const { source, type, server } = move;
        // A later removal is a fresh Engine offer. A previously unaffordable
        // activation may have appeared after a credit, even at zero clicks.
        const forfeiture = type === "forgo_action";
        const removal =
          type === "purge_virus_counters" ||
          type === "purge_runner_virus_counters" ||
          (type === "activated_card_ability" && !move.activation);
        const effect =
          removal && virusPressure
            ? virusPressure.review(move.matches)
            : undefined;
        if ((removal && !effect) || (forfeiture && !trackVirus)) {
          skipped(move, "no_current_virus_route");
          return [];
        }
        const urgentRemoval =
          effect &&
          (effect.rescuesDraw || (effect.mode === "one" && effect.opensScore));
        // A second new_remote opens another fort. The original owner
        // offered one construction site, not a second background project.
        if (
          followUpOffers &&
          type === "install_card" &&
          server === "new_remote" &&
          view.own.gripOrHq.some(
            (a) => a.instanceId === source && a.type === "ice",
          ) &&
          ((heads[n.root]!.payload?.placement === "ice" &&
            heads[n.root]!.payload?.serverId === "new_remote") ||
            n.path.some((x) => x.server === "new_remote" && x.buildsFort))
        ) {
          skipped(move, "second_new_remote");
          return [];
        }
        const agenda = view.servers.some((s) =>
          visibleInstalledRoot(s).some(
            (a) => a.instanceId === source && a.type === "agenda",
          ),
        );
        // A direct command is bound only at the current decision. A
        // projected follow-up needs a new, independently justified route.
        const offered = heads.findIndex(
          (h, i) =>
            offers[i]!.provider !== "action" &&
            h.type === type &&
            h.source === source &&
            (h.payload?.serverId ?? null) === server,
        );
        // A later installation of this same root card has no native
        // activation forecast either. Keep its direct slot and show
        // the missing effect instead of pricing it as a money follow-up.
        if (
          fairComparison &&
          collection === "competition" &&
          offered >= 0 &&
          offers[offered]!.rootActivation === "unpriced"
        ) {
          skipped(move, "root_activation_not_in_native_forecast");
          return [];
        }
        // Only extend the offered investment. A different payout must
        // itself have an owner. A sale quote is invalid after any detour.
        const same =
          source === head.source && n.path.every((x) => x.source === source);
        const sale = sales[n.root];
        const setup =
          incomeActions &&
          (!sale || sale.funded) &&
          same &&
          type === "rez_card" &&
          n.move.type === "install_card" &&
          ((!!offers[n.root]!.campaign &&
            [
              "ice_sale_preparation",
              "finite_pool",
              "repeatable_action_income",
            ].includes(offers[n.root]!.campaign!.cadence)) ||
            (head.payload?.placement === "root" &&
              view.own.clicks > move.clicks &&
              manualPools?.has(source)));
        const collect =
          move.activation === "payout" &&
          ((same &&
            (n.move.type === "rez_card" || q.activation === "payout")) ||
            offered >= 0);
        const sell =
          move.activation === "ice_sale" &&
          same &&
          n.move.type === "rez_card" &&
          !!sale?.funded &&
          sale.paths.some((p) => p.ice === move.saleTarget);
        if (move.activation && !collect && !sell) {
          skipped(move, "activation_not_offered");
          return [];
        }
        const flexible = type === "install_card" || type === "rez_card";
        const financed =
          move.credits >
            (flexible ? input.playerView.own.credits : before.cash) &&
          (flexible ? view.own.credits : balance.general) >= move.credits;
        const entry = entries[n.root]!;
        const target = targets?.get(source);
        const preparedOperation =
          type === "play_operation" &&
          financed &&
          (entry.operation
            ? entry.operation === source
            : !targets
              ? prepared.has(source)
              : !entry.binding.need &&
                !entry.recipient &&
                (prepared.has(source) ||
                  (target?.cost === move.credits && move.clicks === 1)));
        const fundedTarget =
          type === "install_card" &&
          [...s.funding.values()].find(
            (f) =>
              (f.kind === "defense" && f.ice === source && f.fort === server) ||
              (f.kind === "score" && f.agenda === source && f.fort === server),
          );
        const build =
          chain &&
          type === "install_card" &&
          move.clicks === 1 &&
          !n.path.length &&
          view.own.clicks === 2 &&
          server === "new_remote" &&
          view.own.gripOrHq.some(
            (c) => c.type === "ice" && c.instanceId === source,
          );
        // Bind the projected fort by the exact installed ICE. A new_remote
        // request becomes a concrete id only after the actual transition.
        const projectFort = fortProjects[n.root];
        const fromNew = head.payload?.serverId === "new_remote";
        const atLayer =
          forecast.openingFort &&
          planCheck &&
          collection === "competition" &&
          head.payload?.placement === "ice" &&
          input.playerView.own.gripOrHq.some(
            (c) => c.type === "agenda" && c.instanceId === source,
          ) &&
          view.servers.some(
            (s) =>
              s.id === server &&
              s.ice.some((c) => c.instanceId === head.source) &&
              (fromNew
                ? !input.playerView.servers.some((before) => before.id === s.id)
                : s.id === head.payload?.serverId),
          );
        const freshAgenda = accelerated && scoreSite &&
          scoreSite.id === server && type === "install_card" &&
          !entries[n.root]!.recipient &&
          view.own.gripOrHq.find(c => c.type === "agenda" && c.instanceId === source);
        const directFort = !!freshAgenda || !!atLayer &&
          (projectFort
            ? projectFort.site === head.payload?.serverId &&
              projectFort.agenda === source
            : fromNew && singleAgendaOpening(input));
        const place =
          (directFort || chain) &&
          type === "install_card" &&
          move.clicks === 1 &&
          (directFort ||
            (view.own.clicks === 1 &&
              n.path.length === 1 &&
              n.path[0]?.buildsFort &&
              view.servers.some(
                (s) =>
                  s.id === server &&
                  s.ice.some((c) => c.instanceId === n.path[0]!.source),
              ))) &&
          view.own.gripOrHq.some(
            (c) => c.type === "agenda" && c.instanceId === source,
          );
        // Only explore a speed-up for an actual agenda route behind
        // this layer. Score must approve it again at the reached position.
        const accelerate =
          !n.path.length && type === "play_operation" &&
          accelerators.has(source) && !!scoreSite &&
          view.own.gripOrHq.some(card => card.type === "agenda");
        const ordinaryIncome =
          collection === "competition" &&
          planCheck &&
          type === "play_operation" &&
          (currentIncomeSources.has(source) ||
            (incomeOrders && independentIncome.has(source))) &&
          view.own.gripOrHq.some(
            (c) => c.instanceId === source && c.type === "operation",
          );
        // Once R&D is covered, one remaining gate can either defend HQ or
        // take the only agenda out of it. With an explicit funded offer,
        // keep the latter in its own branch even when both are root actions.
        // This is a search order only. Recheck both projected owners below.
        const layer = build && offered >= 0 ? offers[offered] : undefined;
        const transferFirst =
          layer &&
          isScoreFortLayer(layer) &&
          layer.protection &&
          after.attack?.rd === 0 &&
          view.own.credits >=
            after.attack.rez +
              layer.immediate.credits +
              layer.protection.rez +
              layer.protection.requiredCredits;
        // Visit the minimum promised development before optional income.
        // This is queue order only. The projected Score owner below still
        // has to admit each advance on this exact card and concrete site.
        const recipient = entries[n.root]!.recipient;
        const development = recipient?.development;
        const dueAdvance =
          fairComparison &&
          development &&
          type === "advance_card" &&
          source === recipient.agenda &&
          view.servers.some(
            (fort) =>
              fort.id === development.serverId &&
              fort.root.some(
                (card) =>
                  card.instanceId === source &&
                  card.advancementCounters !== undefined &&
                  card.advancementCounters < development.advancesDue,
              ),
          );
        // Drawing can leave HQ over capacity until the last click.
        // Then the intermediate position has no closing attack quote.
        // Still let Defense check the other central and measure the
        // actual joint payment at the completed endpoint.
        const pairedCentral =
          fairComparison &&
          collection === "competition" &&
          !n.path.length &&
          view.own.clicks === 1 &&
          move.clicks === 1 &&
          view.own.gripOrHq.length > view.own.maxHandSize &&
          (server === "hq" || server === "rd") &&
          head.payload?.serverId === (server === "hq" ? "rd" : "hq") &&
          isMaterialCentralInstall(rootOffer) &&
          offered >= 0 &&
          isMaterialCentralInstall(offers[offered]!) &&
          offers[offered]!.protection?.funded;
        // Income can open a previously unoffered two-layer defense.
        const addedLayer =
          !!layerSite &&
          server === layerSite.id &&
          type === "install_card" &&
          move.clicks === 1 &&
          ((!n.path.length && view.own.clicks >= 2) ||
            (second?.provider === "score" &&
              second.server === layerSite.id &&
              layerSite.root.some((c) => c.instanceId === entry.recipient?.agenda))) &&
          view.own.gripOrHq.some((c) => c.type === "ice" && c.instanceId === source);
        // In a losing window ask Defense again at the actual projected
        // cash level before an unrelated installation takes the branch.
        const renewedCover = addedLayer || (
          reviewDoubleLayer &&
          offered < 0 &&
          !fundedTarget &&
          server === "rd" &&
          type === "install_card" &&
          move.clicks === 1 &&
          view.own.gripOrHq.some(
            (card) => card.instanceId === source && card.type === "ice",
          ));
        // A receipt can pay for a complete score even when the initial
        // position had no funding order. With actions left after the
        // install, let Score review the normal branch and its successors.
        const incomeInstall =
          freeIncome &&
          type === "install_card" &&
          move.clicks === 1 &&
          view.own.gripOrHq.some(
            (c) => c.instanceId === source && c.type === "agenda",
          );
        const preparedScore =
          fairComparison &&
          collection === "competition" &&
          !!planCheck &&
          ((incomeInstall && view.own.clicks > move.clicks) ||
            freeAgendaAfterIce(input, entry, head, n.path, view, move));
        // A newly discovered sibling shares the ordinary installation
        // rank. Preserve the existing queue order among earlier offers.
        const additionalAgenda =
          preparedScore && !place && offered < 0 && !fundedTarget;
        const fortAsset =
          emptyFort &&
          !n.path.length &&
          type === "install_card" &&
          server === emptyFort.id &&
          view.own.gripOrHq.some(
            (card) => card.instanceId === source && card.type === "asset",
          );
        const rank =
          forfeiture || urgentRemoval || (type === "score_agenda" && agenda)
            ? 0
            : effect
              ? 3
              : accelerate
                ? 0.5
                : directFort || dueAdvance
                  ? 1
                  : preparedOperation || ordinaryIncome
                    ? 1.5
                    : type === "advance_card" && agenda
                      ? 2
                      : setup || collect || sell
                        ? 2.5
                        : transferFirst || pairedCentral || renewedCover
                          ? 2.75
                          : build || place
                            ? 3.5
                            : (offered >= 0 ||
                                fundedTarget ||
                                fortAsset ||
                                additionalAgenda) &&
                                type !== "gain_credit"
                              ? 3
                              : type === "gain_credit"
                                ? 4
                                : null;
        const provider =
          effect || forfeiture
            ? ("purge" as const)
            : build || renewedCover
              ? ("defense" as const)
              : place || accelerate || additionalAgenda
                ? ("score" as const)
                : preparedOperation ||
                    ordinaryIncome ||
                    (fortAsset && offered < 0)
                  ? ("economy" as const)
                  : offered >= 0
                    ? entries[offered]!.option.provider
                    : fundedTarget && fundedTarget.kind === "score"
                      ? ("score" as const)
                      : fundedTarget && fundedTarget.kind === "defense"
                        ? ("defense" as const)
                        : undefined;
        // A projected receipt for the shared background project uses
        // its per-turn allowance even when a sibling targets another fort.
        const support =
          offered >= 0 &&
          type === "install_card" &&
          entries[offered]!.option.role === "remote" &&
          provider === "defense";
        const slots = support ? entries[offered]!.remoteSlots : undefined;
        if (planCheck && support && slots === undefined)
          throw Error("corp_position:missing_remote_budget");
        // Last-click installs still compete with holding the same card
        // after this exact income path, including contested installations.
        const lastIncomeInstall = incomeInstall && view.own.clicks === 1;
        const offeredAgenda =
          lastIncomeInstall &&
          fairComparison &&
          offered >= 0 &&
          provider === "score" &&
          entries[offered]!.recipient?.agenda === source;
        // A delegated ICE with remaining access is not a protected
        // transfer. Revisit only the bound project after the actual layer,
        // at the concrete fort that now contains that same ICE.
        const layerOffer = offers[n.root]!;
        const staged =
          atLayer &&
          fairComparison &&
          !projectFort &&
          !n.path.length &&
          view.own.clicks === 1 &&
          move.clicks === 1 &&
          type === "install_card" &&
          layerOffer.role === "score" &&
          layerOffer.provider === "defense" &&
          layerOffer.defense?.kind === "score_protection_install" &&
          layerOffer.defense.phase === "install_ice" &&
          recipient?.agenda === source &&
          recipient.site === head.payload?.serverId;
        const newAgenda =
          staged ||
          (lastIncomeInstall &&
            (rank === null ||
              (offeredAgenda && entries[offered]!.recipient?.contested)));
        if (newAgenda || (rank === null && project?.move === move)) {
          if (!planCheck || !b.review || !pendingProjects)
            throw Error("corp_agenda_followup:missing_review");
          inspect ??= planCheck(head.actionId, n.path, view);
          let installReview: InstallReview | undefined;
          const reason = inspect(
            layerSite && project?.move === move
              ? { matches: move.matches, exposedInstall: true }
              : move,
            "score",
            undefined,
            newAgenda
              ? (review) => {
                  installReview = review;
                  if (!holdEnds.has(steps)) holdEnds.set(steps, []);
                }
              : undefined,
          );
          b.review.checked++;
          const record = newAgenda ? undefined : projects.get(b);
          if (!newAgenda && !record)
            throw Error("corp_agenda_followup:missing_project");
          const refusal = reason === null ? null : reason.split(":", 1)[0]!;
          if (record) record.reason = refusal;
          if (refusal !== null) {
            b.review.refused.push({
              type,
              depth: steps.length + 1,
              provider: "score",
              reason: refusal,
            });
            skipped(move, refusal);
          } else {
            const node: Node = {
              root: n.root,
              remoteUsed: n.remoteUsed,
              ...(installReview ? { installReview } : {}),
              steps,
              move,
              financed,
              path: [
                ...n.path,
                { source, server, matches: move.matches, provider: "score" },
              ],
            };
            if (record) {
              record.extra = true;
              pendingProjects.set(n.root, node);
            } else if (searchPlan) (localInstalls ??= []).push(node);
            else laterProjects.push(node);
          }
          return [];
        }
        if (rank === null) {
          skipped(move, "no_continuation_rank");
          return [];
        }
        // Re-evaluate the exact ICE and site that the funding order
        // was meant to enable, before merging equal-rank continuations.
        const fundedCentral =
          fairComparison &&
          (server === "hq" || server === "rd") &&
          !!fundedTarget &&
          fundedTarget.kind === "defense" &&
          input.playerView.own.credits < fundedTarget.target &&
          after.cash >= fundedTarget.target;
        const exposed =
          fundedCentral ||
          (centralRisk !== null &&
            (server === "hq" || server === "rd") &&
            centralRisk[server] > 0 &&
            offered >= 0 &&
            isMaterialCentralInstall(offers[offered]!) === true);
        // On competing income paths prefer the cheaper up-front payment
        // to keep the second operation feasible. Neither ordering nor a
        // printed price can substitute for the projected owner review.
        const income = ordinaryIncome
          ? (currentIncomeSources.get(source) ?? independentIncome.get(source)!)
          : 0;
        const coverCost =
          exposed && offered >= 0
            ? offers[offered]!.protection?.rez
            : undefined;
        return [
          {
            move,
            rank,
            financed,
            provider,
            slots,
            build,
            place: directFort,
            scorePoints: freshAgenda ? freshAgenda.agendaPoints : undefined,
            accelerate,
            additionalAgenda,
            addedLayer,
            reviewSameRank: offeredAgenda || preparedScore || addedLayer,
            exposed,
            coverCost,
            fundedCentral,
            income,
          },
        ];
      })
      .sort(
        (a, b) =>
          a.rank - b.rank ||
          Number(b.exposed) - Number(a.exposed) ||
          Number(a.additionalAgenda) - Number(b.additionalAgenda) ||
          (a.scorePoints !== undefined && b.scorePoints !== undefined
            ? b.scorePoints - a.scorePoints
            : 0) ||
          (fairComparison &&
          a.coverCost !== undefined &&
          b.coverCost !== undefined
            ? a.coverCost - b.coverCost
            : 0) ||
          (incomeOrders && a.income && b.income
            ? a.move.credits - b.move.credits
            : 0) ||
          b.income - a.income ||
          (a.income ? a.move.source.localeCompare(b.move.source) : 0),
      );
    // A refused sibling cannot occupy the only branch of its class.
    const branches: typeof options = [];
    let laterInstalls: typeof options | undefined;
    const skippedReasons = observation
      ? new Map<(typeof options)[number], string>()
      : undefined;
    for (const option of options) {
      if (!searchPlan && branches.length === 3) {
        if (fairComparison && b.review)
          b.review.pruned =
            (b.review.pruned ?? 0) + options.length - options.indexOf(option);
        if (skippedReasons)
          for (const rest of options.slice(options.indexOf(option)))
            skippedReasons.set(rest, "branch_limit");
        break;
      }
      const admitted =
        !searchPlan && branches.find((x) => x.rank === option.rank);
      if (admitted && !option.reviewSameRank) {
        if (fairComparison && b.review)
          b.review.pruned = (b.review.pruned ?? 0) + 1;
        skippedReasons?.set(
          option,
          admitted.exposed && !option.exposed
            ? "exposed_central_first"
            : "same_rank",
        );
        continue;
      }
      const { move } = option;
      if (
        planCheck &&
        (move.type === "install_card" ||
          move.type === "advance_card" ||
          move.type === "play_operation")
      ) {
        const provider =
          option.provider ?? (move.type === "advance_card" ? "score" : undefined);
        if (!provider || !b.review)
          throw Error("corp_position:missing_provider");
        inspect ??= planCheck(head.actionId, n.path, view);
        const entry = entries[n.root]!;
        const recipient = entry.recipient;
        const funding =
          searchPlan || fundingPurposes?.has(entry)
            ? s.funding.get(entry.binding.candidate)
            : undefined;
        // A funding or protection head cannot claim the progress of a
        // different score project. The next live decision may replan.
        const switched =
          recipient &&
          move.type !== "play_operation" &&
          provider === "score" &&
          (move.source !== recipient.agenda ||
            (move.type === "install_card" &&
              recipient.site !== undefined &&
              move.server !== recipient.site &&
              !(recipient.site === "new_remote" && option.place)));
        const otherIce =
          funding?.kind === "defense" &&
          provider === "defense" &&
          move.type === "install_card" &&
          (move.source !== funding.ice || move.server !== funding.fort);
        const reason =
          option.slots !== undefined && n.remoteUsed >= option.slots
            ? "remote_investment_used"
            : otherIce
              ? "defense_recipient_changed"
              : (inspect(
                  option.addedLayer && second?.provider === "score" && recipient
                    ? { matches: move.matches, exposedRecipient: recipient.agenda }
                    : option.accelerate
                      ? { matches: move.matches, acceleration: true }
                      : option.build
                        ? { matches: move.matches, openingScore: true }
                        : move,
                  provider,
                  observation
                    ? (quote) =>
                        observation.projectedIce.push({
                          option: n.root,
                          path: [...steps.map((s) => s.type), move.type],
                          followUps: followUps(n, move),
                          quote,
                        })
                    : undefined,
                ) ?? (switched ? "score_recipient_changed" : null));
        b.review.checked++;
        if (reason !== null) {
          skippedReasons?.set(option, reason.split(":", 1)[0]!);
          b.review.refused.push({
            type: move.type,
            depth: steps.length + 1,
            provider,
            reason: reason.split(":", 1)[0]!,
          });
          continue;
        }
      }
      // Another approved copy or site may share a rank with a different
      // investment. Keep the original three branches and spend only
      // residual visits on its separately approved installation.
      if (admitted) (laterInstalls ??= []).push(option);
      else branches.push(option);
    }
    // Spend the same bounded search on the two actual installations
    // when both are available now. Keep the final money click under each.
    if (
      !searchPlan &&
      branches.some((x) => x.build) &&
      branches.some(
        (x) => x.move.type === "install_card" && x.move.server === "hq",
      )
    ) {
      const gain = branches.findIndex((x) => x.move.type === "gain_credit");
      if (gain >= 0) {
        skippedReasons?.set(branches[gain]!, "opening_installations");
        branches.splice(gain, 1);
      }
    }
    // Reserve room for the no-sale line, then a second protected target
    // when it fits. Both share the same search budget.
    if (!searchPlan && branches.some((x) => x.move.activation === "ice_sale")) {
      const keep = options.find((x) => x.move.type === "gain_credit");
      if (keep && !branches.includes(keep) && branches.at(-1)!.rank > 2.5)
        branches[branches.length - 1] = keep;
      const other = options.find(
        (x) => x.move.activation === "ice_sale" && !branches.includes(x),
      );
      if (other && branches.length < 3) branches.push(other);
    }
    // A real extra action can buy the last advance. The optional
    // cost-free score is still a separate Engine step, never a bonus.
    const depth = accelerated ? (view.own.clicks ? 5 : 6) : 4;
    const stop = q.terminal
      ? "game_over"
      : !view.own.clicks && !options.some((o) => o.rank === 0)
        ? reviewExit
          ? projectedExitBoundary(completion, q.runnerWindow)
          : "turn_complete"
        : steps.length >= depth
          ? "depth_limit"
          : branches.length ||
              (searchPlan && (pendingProjects?.has(n.root) || localInstalls?.length))
            ? "expanded"
            : "no_successor";
    if (stop === "turn_complete") {
      forecast.windows?.set(after, q.runnerWindow);
      if (steps[0]?.inactiveRoot) forecast.rootEnds?.set(after, q);
    }
    const measurement =
      fairComparison &&
      collection === "competition" &&
      stop === "turn_complete" &&
      after.attack &&
      after.window === "measured"
        ? { endVisit: limit - budget }
        : undefined;
    // A closed turn takes precedence over an unresolved prefix. Never
    // use paid income as if it still remained in the treasury.
    const income =
      purposeCredits || (fairComparison && collection === "competition")
        ? traceIncome(c, before, after, steps)
        : undefined;
    const contributions = positionDelta(
      c,
      before,
      after,
      purposeCredits ? income : undefined,
      opening,
      goalPressure,
    );
    const positionValue = totalPosition(contributions);
    if (collection === "measured" && stop === "game_over")
      throw Error("corp_endings:terminal");
    if (
      collection &&
      planCheck &&
      stop === "turn_complete" &&
      after.window === "measured"
    ) {
      const entry = entries[n.root]!;
      const order =
        collection === "funded" &&
        after.free >= 0 &&
        fundingPurposes?.has(entry)
          ? s.funding.get(entry.binding.candidate)
          : undefined;
      if (
        (collection !== "funded" && after.attack) ||
        ((order?.kind === "score" || order?.kind === "defense") &&
          n.path.some(
            (step, i) =>
              steps[i + 1]!.type === "install_card" &&
              step.provider === order.kind &&
              step.source ===
                (order.kind === "score" ? order.agenda : order.ice) &&
              step.server === order.fort,
          ))
      ) {
        const ends = completed.get(b) ?? [];
        ends.push({
          ...measurement,
          steps,
          after,
          path: n.path,
          ...(income ? { income } : {}),
        });
        completed.set(b, ends);
      }
    }
    if (
      measurableEnd &&
      (stop === "game_over" || (stop === "turn_complete" && after.attack))
    ) {
      const priorEnd = firstAssessments.get(b);
      const firstConditional =
        priorEnd &&
        (priorEnd.steps.some((s) => s.ambushSetup) ||
          openVirusDeadline(priorEnd.steps));
      if (
        fairComparison &&
        (!measurableEnd.has(n.root) ||
          (firstConditional &&
            !steps.some((s) => s.ambushSetup) &&
            !openVirusDeadline(steps)))
      ) {
        const first = {
          ...b,
          ...measurement,
          steps,
          after,
          stop,
          limited: false,
          ...(income ? { income } : {}),
        };
        firstAssessments.set(b, first);
        nextSteps.set(first, n.path);
      }
      measurableEnd.add(n.root);
    }
    // A later optional trap must not hide a measured sibling of the same
    // opening click. Compare like endpoints within each class.
    const conditional =
      steps.some((s) => s.ambushSetup) || openVirusDeadline(steps);
    const score =
      (stop === "game_over" || (stop === "turn_complete" && after.attack)
        ? 100000
        : stop === "turn_complete"
          ? 20000
          : 0) + positionValue;
    const measured = stop === "turn_complete" && after.attack;
    const previouslyMeasured = b.stop === "turn_complete" && b.after.attack;
    const preferred =
      measured &&
      previouslyMeasured &&
      conditional !==
        (b.steps.some((s) => s.ambushSetup) || openVirusDeadline(b.steps))
        ? !conditional
        : score > quality[n.root]!;
    if (observation) {
      const path = steps.map((s) => s.type);
      observation.previews.push({
        visit: limit - budget,
        option: n.root,
        path,
        followUps: followUps(n),
        ...comparison,
        stop,
        value: positionValue,
        position: {
          ...(completion ? { completion } : {}),
          contributions,
          after,
          ...(agendaWindow ? { agendaWindow } : {}),
        },
        preferred,
      });
      for (const option of options) {
        if (!branches.includes(option) && !laterInstalls?.includes(option))
          skipped(
            option.move,
            skippedReasons!.get(option) ?? "sale_branch_replaced",
          );
        else if (stop === "depth_limit") skipped(option.move, stop);
      }
    }
    if (preferred) {
      quality[n.root] = score;
      Object.assign(b, {
        ...measurement,
        steps,
        after,
        stop,
        ...(income ? { income } : {}),
      });
      nextSteps.set(b, n.path);
    }
    if (stop === "expanded") {
      const queue = queues[n.root]!;
      if (searchPlan) {
        const project = pendingProjects?.get(n.root);
        if (project) {
          project.effect = "score";
          queue.unshift(project);
          pendingProjects!.delete(n.root);
        }
        // A contested installation is checked against the actual holds
        // reached from this very parent. Do not review it before those.
        if (localInstalls) queue.push(...localInstalls);
        if (!branches.length) return stop;
      }
      const finish = measurableEnd && !measurableEnd.has(n.root);
      const extraProject =
        (finish && agendaFirst) || layerSite ? pendingProjects?.get(n.root) : undefined;
      // Only an extra, reviewed installation may jump the ordinary queue.
      // A ranked installation already has rank 3. Preserve every higher
      // priority (score, financed operation, advance and protected income).
      if (extraProject) {
        queue.unshift(extraProject);
        pendingProjects!.delete(n.root);
      }
      const free = offers[n.root]!;
      const finishHold =
        finish &&
        compareHolding &&
        !extraProject &&
        free.role === "economy" &&
        free.provider === "economy" &&
        ((head.type === "gain_credit" &&
          free.funding?.kind === "remaining_capacity") ||
          (head.type === "play_operation" && head.source === singlePayout)) &&
        steps.every((step, index) => !index || step.type === "gain_credit") &&
        branches.every(
          ({ move, rank, financed }) =>
            !financed &&
            (move.type === "gain_credit" ||
              (move.type === "play_operation" &&
                rank === 3 &&
                receipts.some((r) => r.source === move.source))),
        );
      const hold =
        finishHold && branches.find((x) => x.move.type === "gain_credit");
      // A prefix that spent its free click on protection still needs its
      // payout (and vice versa). Complete the alternative before opening
      // a third prefix. Each visit still spends one projection.
      const next = branches[0]!;
      const finishOrder =
        incomeOrders &&
        view.own.clicks === 1 &&
        next.move.clicks === 1 &&
        (next.exposed || next.income > 0);
      const lastCover =
        finishOrder && after.attack?.terminal && next.income
          ? branches.find((b) => b.exposed && b.move.clicks === 1)
          : undefined;
      const savings =
        cashPath &&
        next.rank >= 3 &&
        branches.find((b) => b.move.type === "gain_credit");
      const firstMove = savings
        ? savings.move
        : hold
          ? hold.move
          : finishOrder && !extraProject
            ? (lastCover ?? next).move
            : finish && (!extraProject || next.rank < 3)
              ? next.move
              : undefined;
      // Finish the paid campaign within its own fair share before
      // trying unrelated siblings. Score and advancement retain priority.
      const collectFirst =
        n.steps.length > 0 &&
        n.path.every((x) => x.source === head.source) &&
        (n.move.type === "rez_card" || q.activation === "payout") &&
        branches[0]?.move.activation === "payout" &&
        branches[0].move.source === head.source;
      const children = laterInstalls ? branches.concat(laterInstalls) : branches;
      for (const branch of children) {
        const { move, financed, provider, slots } = branch;
        const child: Node = {
          ...(compareCash &&
          head.type === "install_card" &&
          head.payload?.placement === "ice" &&
          (head.payload.serverId === "hq" || head.payload.serverId === "rd") &&
          move.type === "gain_credit" &&
          move.clicks === 1 &&
          steps.slice(1).every((s) => s.type === "gain_credit") &&
          !entries[n.root]!.recipient
            ? { cashTail: true as const }
            : {}),
          ...(branch.fundedCentral && view.own.clicks === move.clicks
            ? { finishesDefense: true as const }
            : {}),
          root: n.root,
          remoteUsed: n.remoteUsed + Number(slots !== undefined),
          steps,
          move,
          financed,
          path: [
            ...n.path,
            {
              source: move.source,
              server: move.server,
              matches: move.matches,
              ...(provider ? { provider } : {}),
              ...(move.server === "new_remote" &&
              move.type === "install_card" &&
              view.own.gripOrHq.some(
                (a) => a.instanceId === move.source && a.type === "ice",
              )
                ? { buildsFort: true }
                : {}),
            },
          ],
        };
        if (searchPlan) {
          if (
            move.type === "score_agenda" ||
            move.type === "advance_card" ||
            branch.place ||
            branch.accelerate
          )
            child.effect = "score";
          else if (branch.exposed || branch.fundedCentral)
            child.effect = "protection";
          else if (financed || branch.income || move.activation)
            child.effect = "income";
          else if (
            move.type === "gain_credit" &&
            (emptyFort ||
              (free.funding?.target != null && free.funding.target > after.cash))
          )
            child.effect = "funding";
        }
        if (laterInstalls?.includes(branch)) laterProjects.push(child);
        else if (
          (branch.addedLayer && second?.provider === "score") ||
          move === firstMove ||
          (collectFirst && move === branches[0]!.move)
        )
          queue.unshift(child);
        else queue.push(child);
      }
      if (searchPlan) {
        // Keep all owner-approved siblings, including equal ranks.
        // Finish a different end from the shared prefix before starting
        // another line. Delayed installations still need their own holds.
        queue.sort(
          (a, b) =>
            Number(!!a.installReview) - Number(!!b.installReview) ||
            b.steps.length - a.steps.length,
        );
      }
    } else if (agendaFirst && stop === "no_successor" && !n.path.length) {
      // A checked project can be the only successor; its depth is two.
      const projectOnly = pendingProjects?.get(n.root);
      if (projectOnly) {
        queues[n.root]!.unshift(projectOnly);
        pendingProjects!.delete(n.root);
      }
    }
    return stop;
  }
  function drain(firstPass = false, recommendedOnly = false) {
    while (budget > 0) {
      const active = visitOrder.filter(
        (q) =>
          q.length &&
          (!firstPass || !measurableEnd!.has(q[0]!.root)) &&
          (!recommendedOnly || offers[q[0]!.root]!.provider !== "action"),
      );
      if (!active.length) break;
      // Do not let an incomplete last round give a different root an extra
      // visit merely because its input order changed.
      if (fairComparison && active.length > budget) break;
      for (const q of active) {
        if (!budget) break;
        const node = q.shift();
        if (node) visit(node);
      }
    }
  }
  if (searchPlan) {
    scheduleCorpSearch(
      searchPlan,
      queues,
      limit,
      visit,
      best,
      observation
        ? (record) => {
            observation.search = record;
          }
        : undefined,
    );
  } else if (fairComparison) drain(true);
  if (
    !searchPlan &&
    (!fairComparison ||
      !queues.some((q) => q.length && !measurableEnd!.has(q[0]!.root)))
  ) {
    if (fairComparison) {
      // After one path per start, finish the funded defensive alternative
      // before deepening a different prefix. A repeatable payout can spend
      // the same last click. Both compete on their measured turn ends.
      const ready = visitOrder.filter((q) => q.some((n) => n.finishesDefense));
      if (ready.length <= budget) {
        for (const q of ready) {
          const index = q.findIndex((n) => n.finishesDefense);
          visit(q.splice(index, 1)[0]!);
        }
      }
      // After every root has had its first chance, complete the inexpensive
      // cash baseline for central protection before exploring other siblings.
      // Reserve a full round, including its last clicks, or leave the queues
      // in their original order. Each visit uses a fresh Engine continuation.
      const tails = compareCash
        ? visitOrder.filter((q) => q.some((n) => n.cashTail))
        : [];
      const required = tails.reduce(
        (sum, q) =>
          sum + before.clicks - q.find((n) => n.cashTail)!.steps.length,
        0,
      );
      if (required <= budget) {
        for (const q of tails) {
          for (let left = before.clicks - 1; left > 0 && budget > 0; left--) {
            const i = q.findIndex((n) => n.cashTail);
            if (i < 0) break;
            visit(q.splice(i, 1)[0]!);
          }
        }
      }
      drain(false, true);
    }
    drain();
  }
  if (!searchPlan && pendingProjects?.size) {
    for (const [option, node] of pendingProjects) queues[option]!.push(node);
    drain();
  }
  if (!searchPlan && laterProjects.length) {
    for (const node of laterProjects) queues[node.root]!.push(node);
    drain();
  }
  best.forEach((b, i) => {
    b.limited = queues[i]!.length > 0;
    // The first measured path is the anchor of a partial comparison.
    // Keep every other completed path that the same fair search reached
    // for this command. Pending branches and prefixes have no end price.
    if (fairComparison && collection === "competition") {
      const first = firstAssessments.get(b);
      const ends = completed.get(b);
      if (first && ends) completed.set(first, ends);
    }
    if (observation)
      for (const n of queues[i]!)
        observation.previews.push({
          visit: "pending",
          option: i,
          path: [...n.steps.map((s) => s.type), n.move.type],
          followUps: followUps(n),
          stop: "budget",
          value: null,
          preferred: false,
        });
    if (b.stop === "expanded")
      b.stop = b.limited ? "budget" : "unresolved_continuation";
  });
  if (!searchPlan) memo.set(key, best);
  return best;
}
