import { actionCapacityProjectionForLegalAction } from "../actions/action-capacity-projection";
import { corpCompletionWindow, corpWindowExit } from "./corp-turn-completion";
import { agendaReplacement } from "../corp/scoring-remote/scoring-remote-sites";
import { readCorpAgendaInstallFacts } from "../corp/defense/agenda-install-risk-projection";
import { prepareHandAlternatives, type HandAlternative } from "../corp/hand-management/hand-outcomes";
import { currentCorpCreditObligation } from "./corp-credit-obligation";
import { currentLegalActionsById } from "../actions/current-legal-action";
import { visibleOwnCardByInstanceId } from "../runtime/runner-action-source-facts";
import {
  compatibleCampaign,
  projectedTie,
  revalidateForecast,
} from "./corp-free-forecast";
import { centralCover } from "./corp-position-tie";
import type { CorpSearchMethod, CorpSearchPlan } from "./corp-search-schedule";
import { priceRdPointWindow } from "../corp/defense/rd-point-window";
import { basicCreditPurpose, fundedCard } from "./corp-funding-orders";
import { observeHead, observeLine } from "./corp-decision-observation";
import {
  bestEndingSlots,
  completedSiblings,
  projectReviews,
  type EndCollection,
  positionOutlooks,
  type CorpPositionOutlook,
} from "./corp-position-search";
import {
  corpAbilityEvidence,
  type CorpAbilityEvidence,
} from "./corp-ability-evidence";
import type { CorpCombination } from "../simulation/corp-deck-combinations";
import { creditUse } from "./corp-credit-use";
import { midgameWindow } from "./corp-midgame-window";
import {
  type Frozen,
  type CorpStrategicContext,
  ambushPriceBoundary,
  describeStrategyLine,
  samePlanObligations,
  isMaterialCentralInstall,
  isMaterialHqFunding,
  isAgendaTransferLayer,
  isScoreFortLayer,
  isOpeningAgendaFort,
  singleAgendaOpening,
  canTransferAgenda,
  isFortReuse,
  reusableAgendaSite,
  type CorpStrategySources,
  type CorpStrategicOffer,
} from "./corp-strategic-offers";
import type {
  TurnRemainderSearchLine,
  TurnRemainderSearchResult,
} from "./turn-remainder-search";

export type { CorpStrategicContext } from "./corp-strategic-offers";
export type CorpStrategicInput = Frozen<{
  schema: "corp-strategy-options-v2";
  portfolio?: true;
  context: CorpStrategicContext;
  alternatives: (CorpStrategicOffer & {
    runnerWindow?: ReturnType<typeof midgameWindow>;
    abilities?: CorpAbilityEvidence;
    creditUse?: ReturnType<typeof creditUse>;
    firstClick?: import("../simulation/corp-first-click").CorpFirstClick;
    freeDrawAgainstCredit?: true;
    handEffect?: HandAlternative;
    outlook?: CorpPositionOutlook;
  })[];
}>;

// The evaluator has no binding channel. An index is meaningful only in
// this exact synchronous comparison. A tie preserves the existing planner.
export type CorpStrategicEvaluator = (
  input: CorpStrategicInput,
) => readonly number[];
export type CorpStrategyExperiment =
  | {
      mode: "observe";
      scope?: "tasks" | "midgame" | "portfolio";
      /** Record the ordinary planner without supplying a strategic evaluator. */
      explainDecisions?: true;
    }
  | {
      mode: "opening";
      scope: "tasks";
      actionIndex: number;
      evaluateOpening: import("./corp-allocation-evaluation").CorpAllocationEvaluator;
    }
  | {
      mode: "protection";
      scope: "tasks";
      actionIndex: number;
      evaluateProtection: import("./corp-protection-allocation").ProtectionEvaluator;
    }
  | {
      mode: "evaluate";
      /** Private simulator only. Never part of the evaluator input. */
      explainDecisions?: true;
      scope?: "tasks" | "midgame" | "portfolio";
      positionPlanning?: true;
      /** Reuse the initial projection of each current portfolio offer. */
      firstClick?: true;
      /** Conditional samples for the immediate use of a drawn ICE. */
      drawFunding?: true;
      continuation?: "observe" | "bind";
      independentActions?: true;
      purposeCredits?: true;
      followUpOffers?: true;
      resolveTies?: true;
      incomeActions?: true;
      earlyDefense?: true;
      defenseVariants?: true;
      /** Private portfolio trial. A single legal credit may have separate recipients. */
      fundingPurposes?: true;
      /** Include all completed, owner-checked installations of the exact recipient. */
      fundedInstallations?: true;
      /** One explicit simulator decision, after the ordinary full comparison. */
      measuredAt?: number;
      /** Price all already visited measured turn ends at one simulator decision. */
      endingsAt?: number;
      /** Recheck a missing agenda installation behind the project's own ICE. */
      agendaAfterIceAt?: number;
      planReview?: true;
      goalPressure?: true;
      evaluate: CorpStrategicEvaluator;
      actionIndex?: number;
    };
export type { CorpSearchMethod } from "./corp-search-schedule";
export type CorpStrategyRequest = {
  searchMethod?: CorpSearchMethod;
  observation?: import("./corp-decision-observation").CorpDecisionObservation;
  combinations: readonly CorpCombination[];
  context: CorpStrategicContext;
  scope?: "tasks" | "midgame" | "portfolio";
  decisionId: string;
  index: number;
  version: number;
  evaluate?: CorpStrategicEvaluator;
  compete?: ReturnType<
    typeof import("../simulation/corp-plan-competition").preparePlanCompetition
  >["compete"];
  forecast?: import("@netgrid/engine").CorpTurnForecast & {
    compareDefense?: import("../simulation/corp-funded-window").DefenseComparison;
  };
  clickQuote?: import("../simulation/corp-first-click").ClickQuote;
  plan?: import("./corp-position-plan").CorpPositionPlan;
  independentActions?: true;
  purposeCredits?: true;
  followUpOffers?: true;
  resolveTies?: true;
  incomeActions?: true;
  earlyDefense?: true;
  defenseVariants?: true;
  /** Only the private competition may add a separately scheduled score offer. */
  contestedInstall?: true | "earlier";
  centralDefense?: true;
  earlyFort?: typeof import("../simulation/corp-early-fort").earlyFortRefusal;
  inspectIceSupply?: typeof import("../simulation/corp-ice-supply").inspectIceSupply;
  fundingPurposes?: true;
  fundedInstallations?: true;
  collectEndings?: true;
  agendaAfterIce?: true;
  planCheck?: import("./corp-position-search").PlanCheck;
  goalPressure?: true;
  protectionTrial?:
    | import("./corp-protection-allocation").ProtectionTaskTrial
    | import("./corp-opening-choice").OpeningTrial;
};

function freeze<T>(x: T): T {
  if (x && typeof x === "object" && !Object.isFrozen(x)) {
    Object.freeze(x);
    for (const item of Object.values(x)) freeze(item);
  }
  return x;
}

export function evaluateStrategicAlternatives(
  input: CorpStrategicInput,
  evaluate: CorpStrategicEvaluator,
) {
  const length = input.alternatives.length;
  if (length < 2) throw Error("corp_strategy:absent_competition");
  const values = evaluate(freeze(structuredClone(input)));
  if (
    !Array.isArray(values) ||
    values.length !== length ||
    Object.keys(values).length !== length ||
    !Array.from(
      { length },
      (_, i) => Object.hasOwn(values, i) && Number.isFinite(values[i]),
    ).every(Boolean)
  )
    throw Error("corp_strategy:invalid_values");
  return [...values];
}

// Let the common evaluator see the original offers AND every eligible
// sibling in one call. Keep one score and executable binding per owner.
// The original continuation wins equal scores within its own offer.
function evaluatePaths(
  input: CorpStrategicInput,
  evaluate: CorpStrategicEvaluator,
  roots: CorpPositionOutlook[] | undefined,
  collection: EndCollection | undefined,
) {
  const extra = roots && collection && completedSiblings(roots, collection);
  if (collection === "measured" && !extra?.length)
    throw Error("corp_endings:no_comparable_sibling");
  if (!extra?.length)
    return {
      values: evaluateStrategicAlternatives(input, evaluate),
      options: input.alternatives,
    };
  const first = input.alternatives;
  const alternatives = [
    ...first,
    ...extra.map(({ option, outlook }) => ({ ...first[option]!, outlook })),
  ];
  const scores = evaluateStrategicAlternatives(
    { ...input, alternatives },
    evaluate,
  );
  const selected = bestEndingSlots(first.length, extra, scores);
  return {
    values: selected.map((i) => scores[i]!),
    options: selected.map((i) => alternatives[i]!),
    paths: {
      ...(collection === "measured" ? { measured: true as const } : {}),
      original: roots!,
      extra,
      selected,
      scores,
    },
  };
}

// The execution provider serves a freely comparable task until a specific
// command is selected. Retained turns and priority obligations are checked
// separately. Only a current, exactly delegated outcome opens this path.
function lockedExecution(o: CorpStrategicOffer) {
  return (
    o.role === "execution" ||
    (o.provider === "execution" &&
      !(o.role === "punish" && o.punish?.route?.outcome))
  );
}

function strategicPurpose(x: ReturnType<typeof describeStrategyLine>) {
  const o = x.option;
  // Aggregate alternative payments and tactical implementations of one task.
  // A different beneficiary, fort or first investment can change the plan.
  return JSON.stringify([
    o.role,
    o.provider,
    x.binding.site,
    o.investment,
    o.role === "score" || o.role === "ambush" || o.role === "punish"
      ? x.binding.root
      : null,
    o.punish?.route?.outcome,
    o.hand?.phase,
    ...(o.hand?.search ? [o.hand.search] : []),
    o.defense?.phase,
    o.provider === "defense" && o.installation ? x.binding.action : null,
    o.economy,
    o.remote?.phase,
    o.funding?.target,
    o.funding?.gain,
    o.iceSale,
    o.immediate,
    o.protection,
    o.forecast.reserve,
    o.score?.timing,
    o.forecast.boundary,
  ]);
}

// Assess every Engine command, including an early end and commands without
// a multi-step price. The forecast cache is local to this exact decision.
function reviewActions(
  source: CorpStrategySources,
  entries: readonly ReturnType<typeof describeStrategyLine>[],
  rejected: readonly { candidate: string; reason: string }[],
  block: string | null,
  forecast: CorpStrategyRequest["forecast"],
  outlooks: CorpPositionOutlook[] | undefined,
  rows: readonly { index: number; total: number }[] | null | undefined,
  protectedInstall?: number,
  drawOrder?: ReturnType<
    typeof import("../simulation/corp-draw-order").compareDrawOrder
  >,
  drawReview?: ReturnType<
    typeof import("../simulation/corp-hand-outlook").reviewHandDraws
  >,
  stockIncomeIndex?: number,
  iceSearch?: ReturnType<
    typeof import("../simulation/corp-ice-search").reviewIceSearch
  >,
) {
  const { input } = source;
  const before = outlooks?.[0]?.before;
  const slotsByAction = new Map<string, number[]>();
  entries.forEach((entry, index) => {
    const id = entry.binding.action;
    const slots = slotsByAction.get(id);
    if (slots) slots.push(index);
    else slotsByAction.set(id, [index]);
  });
  const prices = new Map(rows?.map((row) => [row.index, row.total]));
  return input.legalActions.map((action) => {
    const id = action.actionId;
    const slots = slotsByAction.get(id) ?? [];
    const exchange =
      action.payload?.rootReplacement === "asset_to_agenda"
        ? agendaReplacement(
            input,
            action,
            readCorpAgendaInstallFacts(input, action).projection,
          )
        : undefined;
    const key = { action: id, slots, ...(exchange ? { exchange } : {}) };
    const closing = source.domain.closingRez;
    const comparison = closing?.reviews.find((review) => review.action === id);
    const draw = drawReview?.draws.find(
      (d) => d.action === id && slots.includes(d.index),
    );
    const exit = corpWindowExit(action);
    if (exit === "card") return { ...key, reason: "card_exit" };
    if (exit === "priority" || exit === "grant")
      return {
        ...key,
        reason:
          exit === "priority" ? "restricted_priority" : "restricted_grant",
        forfeitedClicks:
          actionCapacityProjectionForLegalAction(action).preExistingActionCost,
      };
    if (exit === "standard")
      return {
        ...key,
        completion: corpCompletionWindow(input),
        reason:
          closing?.exit === id && closing.wait
            ? "compared_wait"
            : input.playerView.own.clicks
              ? "unused_capacity"
              : "completion",
        ...(before
          ? {
              wait: {
                window: before.window,
                attack: before.attack,
                overload: before.overload,
              },
            }
          : {}),
      };
    const iceValue =
      iceSearch && slots.includes(iceSearch.index)
        ? iceSearch.estimate.value
        : undefined;
    const slot = slots[0];
    const value = slot === undefined ? undefined : entries[slot]!.option;
    const outlook = slot === undefined ? undefined : outlooks?.[slot];
    // Different funding obligations may refer to the same click. The
    // summary reports its best measured value, never a sum or a vote.
    const priced = slots.flatMap((i) => {
      const total = prices.get(i);
      return total === undefined ? [] : [total];
    });
    const owner =
      !slots.length &&
      source.offers.find((o) => o.head.currentBinding.actionId === id);
    const exclusion =
      owner && rejected.find((r) => r.candidate === owner.head.candidateId);
    // A lack of strategic evidence is distinct from a missing transition.
    // Ask only about the real action, never a speculative choice or draw.
    const step = forecast?.start(id);
    const effect = step?.known
      ? {
          credits: step.view.own.credits,
          clicks: step.view.own.clicks,
          handCount: step.view.own.gripOrHq.length,
          points: step.view.own.agendaPoints,
        }
      : undefined;
    function reason() {
      if (protectedInstall !== undefined && slots.includes(protectedInstall))
        return "protected_score";
      if (comparison && comparison.reason !== "open" && !priced.length)
        return comparison.reason;
      if (block && !priced.length) return block;
      if (!slots.length)
        return exclusion ? exclusion.reason : "no_executable_binding";
      if (!outlook) return "admitted";
      if (priced.length) return "priced";
      if (
        (stockIncomeIndex !== undefined && slots.includes(stockIncomeIndex)) ||
        draw?.best ||
        iceValue !== undefined ||
        (drawOrder && slots.includes(drawOrder.draw))
      )
        return "conditional_value";
      if (value?.requiresProjectQuote) return "missing_project_quote";
      if (value?.replacesAsset) return "unpriced_asset_loss";
      if (value?.rootActivation === "unpriced") return "unpriced_activation";
      if (value?.campaign?.investmentAllocation)
        return "allocation_not_projected";
      if (value?.punishment?.affectsRunner) return "unpriced_punish_effect";
      const access = value && ambushPriceBoundary({ ...value, outlook }, true);
      if (access) return access;
      return outlook.stop === "turn_complete"
        ? "unpriced_effect"
        : outlook.stop;
    }
    return {
      ...key,
      reason: reason(),
      ...(draw?.best ? { conditionalValue: draw.best.estimate.value } : {}),
      ...(iceValue !== undefined ? { conditionalValue: iceValue } : {}),
      ...(drawOrder && slots.includes(drawOrder.draw)
        ? { conditionalValue: drawOrder.estimate.early }
        : {}),
      ...(step ? (step.known ? { effect } : { boundary: step.reason }) : {}),
      ...(priced.length
        ? {
            value: Math.max(...priced),
            // A pending or pruned continuation can still improve this start.
            // The number describes achieved endings only.
            valueScope: slots.some(
              (i) => outlooks?.[i]?.limited || outlooks?.[i]?.review?.pruned,
            )
              ? ("best_measured" as const)
              : ("searched_ends" as const),
          }
        : {}),
    };
  });
}

export function compareCorpStrategies(
  request: CorpStrategyRequest,
  s: CorpStrategySources,
  search: TurnRemainderSearchResult,
  first: TurnRemainderSearchLine,
  locked: boolean,
  free: boolean,
  additional?: (fortsOnly: boolean) => readonly {
    line: TurnRemainderSearchLine;
    source: CorpStrategySources;
    alternativeSite: boolean;
    scoreVariant?: true;
  }[],
  reuseStarts?: (hqHead: string) => readonly TurnRemainderSearchLine[],
  advanceStarts?: () => readonly TurnRemainderSearchLine[],
  prior?: import("./turn-plan-commitment").TurnPlanCommitment,
  reviewedCandidate?: string,
) {
  const { input } = s;
  if (
    request.decisionId !== input.decisionId ||
    request.index !== input.actionNumber ||
    request.version !== input.playerView.stateVersion ||
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.pendingChoice ||
    request.context.pointsToWin !== input.playerView.agendaPointsToWin ||
    request.context.position.turnSerial !== input.playerView.turnSerial ||
    request.context.position.corpCredits !== input.playerView.own.credits ||
    request.context.position.clicks !== input.playerView.own.clicks
  )
    throw Error("corp_strategy:decision_binding");
  const independent = !!(request.independentActions && request.compete);
  const reference = describeStrategyLine(s, first, independent);
  const main = reference.option;
  const portfolio = request.scope === "portfolio" || !!request.compete;
  const mid = request.scope === "midgame" || portfolio;
  const task = request.scope !== undefined || !!request.compete;
  const core = (role: typeof main.role) =>
    portfolio
      ? role !== "completion" && role !== "execution"
      : role === "score" || role === "defense" || role === "economy";
  const unavailable =
    mid &&
    !request.compete &&
    ((!request.context.position.turnSerial && !request.earlyDefense) ||
      !core(main.role));
  const allocation = s.domain.centralDefenseAllocation;
  const material =
    request.compete &&
    first.priorityClass === "P3" &&
    (isMaterialCentralInstall(main) || isMaterialHqFunding(main)) &&
    allocation?.status === "known" &&
    allocation.hqHold.status === "ineligible" &&
    allocation.evidence.hq.threat === "material";
  // Removing the only agenda can discharge ordinary HQ protection.
  // Named obligations cannot be replaced by an install elsewhere.
  const due = first.priorityCoverage;
  const scoreFort =
    request.independentActions &&
    request.earlyFort &&
    request.compete &&
    input.playerView.own.clicks >= 2 &&
    s.domain.defenseNeeds.some(
      (d) =>
        d.kind === "score_protection_install" &&
        d.delegatedPriorityClass === "P4" &&
        d.effect === "satisfied",
    );
  const transfer =
    material &&
    request.earlyFort &&
    main.site === "hq" &&
    due.requiredObligationIds.length === 1 &&
    due.requiredObligationIds[0] === "priority-band:P3" &&
    due.satisfiedObligationIds.length === 1 &&
    due.satisfiedObligationIds[0] === "priority-band:P3" &&
    !due.deferredObligationIds.length &&
    (canTransferAgenda(input) ||
      (scoreFort &&
        input.playerView.own.gripOrHq.filter(
          (c) => c.known && c.type === "agenda",
        ).length === 1));
  const central =
    material &&
    request.centralDefense &&
    isMaterialCentralInstall(main) &&
    !allocation.canonicalNearTieCandidateServerIds.length &&
    allocation.evidence.rd.threat === "material";
  const advances =
    !locked &&
    request.independentActions &&
    request.compete &&
    first.priorityClass === "P3" &&
    main.investment === "advance_card" &&
    advanceStarts
      ? advanceStarts()
      : [];
  const searchMethod = request.searchMethod ?? "reference";
  const preStage2 = searchMethod === "pre_stage_2";
  const namedObligation = due.requiredObligationIds.some(
    (id) => !id.startsWith("priority-band:"),
  );
  // A speculative draw for a central is an option, not a hard stop.
  // A revalidated agenda advance may coincide with a generic search
  // even during an active plan. Keep all other urgent obligations intact.
  const competing =
    first.priorityClass !== "P2"
      ? []
      : s.offers.filter(
          ({ head }) =>
            head.priorityClass === "P2" &&
            head.candidateId !== reference.binding.candidate,
        );
  // A basic draw and an operation can serve the very same ICE search.
  // Count obligations here, keeping every command in the later comparison.
  const rivals = competing.filter(({ head }) =>
    head.moduleId !== "corp.defend_servers" ||
    head.rootPlanInstanceId !== reference.binding.root ||
    head.executorParentNeedId ||
    !s.domain.defenseNeeds.some(d =>
      d.kind === "generic" && !d.parentProjectId &&
      d.phase === "draw_for_ice" && d.serverId === main.site &&
      d.actionIds?.includes(head.currentBinding.actionId) &&
      d.actionIds.includes(reference.binding.action)));
  const rival = rivals.length === 1 ? rivals[0]!.head : undefined;
  const advance =
    rival?.moduleId === "corp.score_agenda"
      ? currentLegalActionsById(input).get(rival.currentBinding.actionId)
      : undefined;
  const scoreRace =
    advance?.type === "advance_card" &&
    visibleOwnCardByInstanceId(input, advance.source)?.type === "agenda";
  const searchForCover =
    !locked &&
    !namedObligation &&
    independent &&
    request.contestedInstall &&
    input.profileId === "corp-maestro-v0.1-hard" &&
    first.priorityClass === "P2" &&
    (main.site === "hq" || main.site === "rd") &&
    (scoreRace || (!competing.length && prior?.status !== "active")) &&
    main.defense?.kind === "generic" &&
    main.defense.phase === "draw_for_ice" &&
    reference.binding.root === reference.binding.plan &&
    !reference.binding.need &&
    !due.violatedObligationIds.length &&
    !due.deferredObligationIds.length &&
    !s.offers.some(({ head }) => head.priorityClass === "P1");
  const restriction = unavailable
    ? "outside_midgame"
    : locked
      ? "retained"
      : (!independent ||
            namedObligation ||
            first.priorityClass === "P1" ||
            (!searchForCover &&
              main.defense?.kind === "generic" &&
              main.defense.pressure === "terminal")) &&
          !central &&
          !transfer &&
          !advances.length &&
          !["P4", "P5", "P6"].includes(first.priorityClass)
        ? "priority"
        : main.role === "completion"
          ? "completion"
          : lockedExecution(main)
            ? "locked_sequence"
            : first.priorityCoverage.violatedObligationIds.length
              ? "obligations"
              : null;
  const compareSearch =
    independent &&
    free &&
    !restriction &&
    (searchMethod === "uniform" || searchMethod === "guided");
  const allocationSources = compareSearch
    ? new Map<typeof reference, string>()
    : undefined;
  const exactCommand = (
    entry: typeof reference,
    source: CorpStrategySources,
  ) => {
    const head = source.offers.find(
      (o) => o.head.candidateId === entry.binding.candidate,
    )?.head;
    const economy =
      head?.moduleId === "corp.economy"
        ? source.domain.economyNeeds.find(
            (n) =>
              n.kind === "develop_campaign" &&
              n.needId === head.rootPlanDedupeKey,
          )
        : undefined;
    const allocation =
      economy?.kind === "develop_campaign"
        ? economy.investmentAllocation
        : undefined;
    if (allocation) allocationSources?.set(entry, allocation.sourceInstanceId);
    return JSON.stringify([
      entry.binding.action,
      entry.binding.invocation,
      allocation
        ? {
            source: allocation.sourceInstanceId,
            amount: allocation.divertedCredits,
          }
        : null,
    ]);
  };
  const referenceCommand = exactCommand(reference, s);
  const commands = new Map<typeof reference, string>();
  const alternatives = new Map<string, typeof reference>();
  // Admission runs before the scheduler decides whether to reopen a
  // single-command comparison. Only the free pass may change the choice.
  const purposes =
    request.fundingPurposes && portfolio && !restriction
      ? new Map<typeof reference, string>()
      : undefined;
  const rejected: { candidate: string; reason: string }[] = [];
  const seen = new Set<string>();
  const original = new Set(search.lines.map((l) => l.lineId));
  const referenceHead = s.offers.find(
    (o) => o.head.candidateId === reference.binding.candidate,
  )!.head;
  // A central obligation can forbid switching even when a score project
  // has an executable competing use for this ICE. Measure the opportunity
  // through the normal owner search before testing the narrow R&D race.
  const protectedCentral = !!(
    restriction === "priority" &&
    scoreFort &&
    request.forecast &&
    first.priorityClass === "P2" &&
    main.provider === "defense" &&
    main.role === "defense" &&
    (main.site === "rd" || main.site === "hq") &&
    main.defense?.kind === "generic" &&
    main.defense.phase === "install_ice" &&
    main.defense.pressure === "terminal"
  );
  const rdPriority =
    independent &&
    restriction === "priority" &&
    first.priorityClass === "P2" &&
    main.provider === "defense" &&
    main.site === "rd" &&
    main.defense?.kind === "generic" &&
    main.defense.pressure === "terminal" &&
    reference.binding.root === reference.binding.plan &&
    !reference.binding.need &&
    due.requiredObligationIds.length === 1 &&
    due.requiredObligationIds[0] === "priority-band:P2" &&
    due.satisfiedObligationIds.length === 1 &&
    due.satisfiedObligationIds[0] === "priority-band:P2" &&
    !due.violatedObligationIds.length &&
    !due.deferredObligationIds.length &&
    !s.offers.some(
      ({ head }) =>
        head.priorityClass === "P1" ||
        (head.priorityClass === "P2" &&
          head.candidateId !== reference.binding.candidate),
    );
  // After paying for a scoring fort, an unknown ICE draw would consume
  // the installation click. Re-open only this turn's exact score owner.
  const previousFort =
    rdPriority &&
    main.defense?.phase === "draw_for_ice" &&
    input.playerView.own.clicks === 2 &&
    prior?.status === "active" &&
    prior.createdAtStateIdentity.stateVersion + 1 ===
      input.playerView.stateVersion
      ? prior.phases.find(
          (p) =>
            p.root.moduleId === "corp.score_agenda" &&
            p.root.planInstanceId === prior.sequenceRootPlanInstanceId &&
            p.nodes[0]?.expectation.actionType === "install_card" &&
            p.supportLeaves.some(
              (leaf) => leaf.moduleId === "corp.defend_servers",
            ),
        )
      : undefined;
  const rdDraw = previousFort?.nodes[0]?.invocation.sourceCardInstanceId;
  const additionalLines =
    portfolio &&
    (independent || !advances.length) &&
    (!restriction || protectedCentral) &&
    !referenceHead.ownsCurrentTurnScoreBudget &&
    referenceHead.scoreWindow !== "same_turn_closeout" &&
    additional
      ? additional(protectedCentral)
      : [];
  const reopened =
    transfer && !restriction && reuseStarts
      ? reuseStarts(reference.binding.candidate)
      : [];
  const lines = [
    first,
    ...search.lines,
    ...(search.strategicStarts ?? []),
    ...reopened,
    ...advances,
    ...additionalLines.map((b) => b.line),
  ];
  // The chosen reference stays fixed. Repeated appearances of the same
  // head refer to its one executable step. Do not let an input permutation
  // choose which of its projected lines describes that step.
  if (compareSearch) {
    const order = new Map([
      ...additionalLines.map(({ line }) => [line, 2] as const),
      ...search.lines.map((line) => [line, 0] as const),
    ]);
    lines.sort((a, b) => {
      if (a === b) return 0;
      if (a === first || b === first) return a === first ? -1 : 1;
      const bySource = (order.get(a) ?? 1) - (order.get(b) ?? 1);
      return bySource || (a.lineId < b.lineId ? -1 : a.lineId > b.lineId ? 1 : 0);
    });
  }
  const selectedLines = new Map<typeof reference, TurnRemainderSearchLine>();
  const observation = request.observation;
  if (observation) {
    observation.lines = [];
    observation.merged = [];
    observation.heads = observation.heads.filter(
      (h) => h.stage !== "additional",
    );
    delete observation.scoring;
  }
  for (const line of lines) {
    const id = line.steps[0]!.candidateId;
    if (seen.has(id)) continue;
    seen.add(id);
    const alternate = additionalLines.find((b) => b.line === line);
    const source = alternate?.source ?? s;
    const item =
      line === first
        ? reference
        : describeStrategyLine(source, line, independent);
    selectedLines.set(item, line);
    const h = source.offers.find((o) => o.head.candidateId === id)!.head;
    if (observation) {
      observation.lines.push(observeLine(line));
      if (source !== s)
        observation.heads.push({
          ...observeHead(
            h,
            alternate?.scoreVariant ? s.domain.scoreProjects : undefined,
          ),
          stage: "additional",
        });
    }
    // The reference search keeps one owner per command unless the
    // funding experiment explicitly splits the underlying purposes.
    const command = request.independentActions
      ? exactCommand(item, source)
      : item.binding.action;
    commands.set(item, command);
    const sameReferenceCommand = request.independentActions
      ? command === referenceCommand
      : item.binding.action === reference.binding.action;
    const incumbent = alternatives.get(command);
    const purpose = purposes
      ? basicCreditPurpose(input, source.funding.get(id), item.binding)
      : undefined;
    const split =
      incumbent &&
      purpose !== undefined &&
      purposes!.has(incumbent) &&
      purposes!.get(incumbent) !== purpose &&
      incumbent.binding.invocation === item.binding.invocation;
    const candidateTransfer = !!(
      transfer &&
      line.priorityClass === h.priorityClass &&
      (alternate
        ? !alternate.scoreVariant &&
          (line.priorityClass === "P4" ||
            (["P5", "P6"].includes(line.priorityClass) &&
              isOpeningAgendaFort(item.option))) &&
          isAgendaTransferLayer(item.option) &&
          (item.option.site === "new"
            ? singleAgendaOpening(input) ||
              (request.independentActions && isScoreFortLayer(item.option))
            : item.binding.site &&
              reusableAgendaSite(input, item.binding.site)) &&
          !line.priorityCoverage.requiredObligationIds.length &&
          !line.priorityCoverage.satisfiedObligationIds.length &&
          !line.priorityCoverage.deferredObligationIds.length &&
          !line.priorityCoverage.violatedObligationIds.length
        : (line.priorityClass === "P3" || line.priorityClass === "P4") &&
          isFortReuse(item.option) &&
          item.binding.site &&
          reusableAgendaSite(input, item.binding.site) &&
          samePlanObligations(first, line, true))
    );
    // A free search and an independent credit action compete for the same
    // click. Keep both starts across ordinary priorities, never a support
    // payment, an urgent line or an alternative with a different obligation.
    const searchOrIncome =
      !task &&
      !restriction &&
      ((main.hand?.search && item.option.role === "economy") ||
        (item.option.hand?.search && main.role === "economy")) &&
      reference.binding.root === reference.binding.plan &&
      item.binding.root === item.binding.plan &&
      !reference.binding.need &&
      !item.binding.need &&
      line.priorityClass === h.priorityClass &&
      ["P4", "P5", "P6"].includes(line.priorityClass) &&
      samePlanObligations(first, line, true);
    const reviewOnly =
      (rdDraw &&
        h.moduleId === "corp.score_agenda" &&
        h.priorityClass === "P3" &&
        item.option.investment === "install_card" &&
        h.rootPlanInstanceId === previousFort.root.planInstanceId &&
        h.executorPlanInstanceId === previousFort.root.planInstanceId &&
        !line.priorityCoverage.violatedObligationIds.length) ||
      (protectedCentral &&
        alternate &&
        isScoreFortLayer(item.option) &&
        item.recipient &&
        line.priorityClass === "P4" &&
        h.priorityClass === "P4" &&
        !line.priorityCoverage.violatedObligationIds.length);
    const why =
      independent && !restriction
        ? !compareSearch && !split && sameReferenceCommand && line !== first
          ? "same_reference_command"
          : lockedExecution(item.option) || item.option.role === "completion"
            ? "locked_sequence"
            : null
        : reviewOnly
          ? null
          : (restriction ??
            (alternate?.alternativeSite
              ? request.earlyFort?.(input, item.binding.action, item.option)
              : null) ??
            (mid &&
            (!core(item.option.role) ||
              (line !== first && !split && sameReferenceCommand))
              ? "outside_midgame"
              : (
                    advances.length
                      ? line !== first && !advances.includes(line)
                      : transfer || central
                        ? !candidateTransfer &&
                          (!central ||
                            line.priorityClass !== "P3" ||
                            h.priorityClass !== "P3" ||
                            !isMaterialCentralInstall(item.option))
                        : mid
                          ? ![line.priorityClass, h.priorityClass].every((p) =>
                              ["P4", "P5", "P6"].includes(p),
                            )
                          : !searchOrIncome &&
                            (line.priorityClass !== first.priorityClass ||
                              h.priorityClass !== first.priorityClass)
                  )
                ? "other_priority"
                : !candidateTransfer && !samePlanObligations(first, line, task)
                  ? "obligations"
                  : item.option.role === "completion" ||
                      lockedExecution(item.option)
                    ? "locked_sequence"
                    : h.ownsCurrentTurnScoreBudget ||
                        h.scoreWindow === "same_turn_closeout"
                      ? "bound_score"
                      : null));
    if (why && line !== first) {
      if (
        !restriction &&
        mid &&
        !split &&
        core(item.option.role) &&
        sameReferenceCommand
      )
        observation?.merged.push({
          candidate: id,
          into: reference.binding.candidate,
          reason: "same_reference_command",
        });
      rejected.push({ candidate: id, reason: why });
      continue;
    }
    // Independent trials compare each plan's own beneficiary and proof.
    // Multiple bindings may spend the same first action. They receive
    // one shared search allowance and only one place in the final ranking.
    const goal = compareSearch
      ? id
      : portfolio
        ? split
          ? JSON.stringify([command, purpose])
          : command
        : task
          ? item.option.role
          : strategicPurpose(item);
    if (alternatives.has(goal)) {
      if (portfolio)
        observation?.merged.push({
          candidate: id,
          into: alternatives.get(goal)!.binding.candidate,
          reason: "same_command",
        });
      rejected.push({
        candidate: id,
        reason: portfolio
          ? "same_command"
          : task
            ? "same_task"
            : "same_purpose",
      });
      continue;
    }
    if (purpose !== undefined) purposes!.set(item, purpose);
    alternatives.set(goal, item);
  }
  for (const o of s.offers) {
    const id = o.head.candidateId;
    if (seen.has(id)) continue;
    seen.add(id);
    const reason = search.pruneEvents.find(
      (e) => e.candidateId === id && !e.prefixLineId,
    )?.reasonCode;
    if (o.rootEligible === false) {
      rejected.push({ candidate: id, reason: reason ?? "follow_up_only" });
      continue;
    }
    if (!reason && !locked) throw Error("corp_strategy:unaccounted_entry");
    rejected.push({ candidate: id, reason: reason ?? "retained" });
  }
  // Deliberately omit the incumbent, rank, line, action, card and deck IDs.
  // Collapse proposals indistinguishable to the evaluator before sorting.
  const evidence = (item: typeof reference) =>
    corpAbilityEvidence(
      input,
      request.combinations,
      item.binding,
      item.option,
      request.context.deck.reviewed?.preferredCombination ?? null,
    );
  const known = new Map<
    typeof reference,
    {
      abilities: CorpAbilityEvidence;
      runnerWindow: ReturnType<typeof midgameWindow>;
    }
  >();
  const distinct = new Map<string, typeof reference>();
  const installs = new Map<
    string,
    { site: string | null; definition: number | undefined }[]
  >();
  for (const item of alternatives.values()) {
    let key = JSON.stringify(item.option);
    if (portfolio && !restriction && alternatives.size > 1) {
      const abilities = evidence(item);
      // The visible runner window can distinguish otherwise equal targets.
      const extra = {
        abilities,
        runnerWindow: midgameWindow(input, item.binding.action, item.option),
      };
      known.set(item, extra);
      key = JSON.stringify({ ...item.option, ...extra });
    }
    if (compareSearch) {
      distinct.set(
        JSON.stringify([commands.get(item), item.binding.candidate]),
        item,
      );
      continue;
    }
    // Only collapse interchangeable copies. A trap's destination matters even
    // when the public features of two forts coincide. Use identity privately,
    // never as a feature or a sort key.
    const ambushInstall =
      item.option.ambush && item.option.investment === "install_card";
    if (
      ambushInstall ||
      (item.option.provider === "defense" && item.option.installation)
    ) {
      const source = currentLegalActionsById(input).get(
        item.binding.action,
      )?.source;
      const definition = source
        ? visibleOwnCardByInstanceId(input, source)?.definitionId
        : undefined;
      const site = ambushInstall ? item.binding.site : null;
      const group = installs.get(key) ?? [];
      let index =
        definition === undefined || (ambushInstall && site === null)
          ? -1
          : group.findIndex(
              (copy) => copy.definition === definition && copy.site === site,
            );
      if (index < 0) {
        index = group.length;
        group.push({ site, definition });
        installs.set(key, group);
      }
      if (index > 0) key += "#install" + index;
    }
    // Keep an exact requested binding when two different physical cards
    // have identical public strategy features. No identifier reaches facts.
    if (request.plan?.installation?.action === item.binding.action)
      key += "#requested";
    // Equal visible features can precede different owner-checked paths.
    // Keep these siblings in insertion order without sorting by private IDs.
    const prior = distinct.get(key);
    if (
      prior &&
      item.option.iceSale &&
      item.binding.invocation !== prior.binding.invocation
    )
      key += "#sale" + distinct.size;
    if (
      prior &&
      purposes?.has(item) &&
      purposes.has(prior) &&
      prior.binding.action === item.binding.action &&
      purposes.get(item) !== purposes.get(prior)
    )
      key += "#purpose" + distinct.size;
    if (
      request.independentActions &&
      prior &&
      commands.get(prior) !== commands.get(item)
    )
      key += "#independent" + distinct.size;
    if (distinct.has(key)) {
      observation?.merged.push({
        candidate: item.binding.candidate,
        into: distinct.get(key)!.binding.candidate,
        reason: "equivalent_facts",
      });
      rejected.push({
        candidate: item.binding.candidate,
        reason: "equivalent_facts",
      });
    } else distinct.set(key, item);
  }
  const entries = [...distinct]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, item]) => item);
  const referenceIndex = entries.indexOf(reference);
  if (referenceIndex < 0) throw Error("corp_strategy:missing_reference");
  const block =
    restriction ??
    (!independent &&
    request.earlyDefense &&
    request.context.position.turnSerial === 0 &&
    !entries.some(
      (x) =>
        x.option.provider === "defense" &&
        (x.option.site === "hq" || x.option.site === "rd") &&
        x.option.investment === "install_card",
    )
      ? "outside_midgame"
      : null) ??
    (referenceHead.ownsCurrentTurnScoreBudget ||
    referenceHead.scoreWindow === "same_turn_closeout"
      ? "bound_score"
      : entries.length < 2
        ? "single_purpose"
        : null);
  const inspection = request.plan?.installation;
  if (inspection) {
    const present = entries.find((x) => x.binding.action === inspection.action);
    const rejectedOffer = [
      ...s.offers,
      ...additionalLines.flatMap((x) => x.source.offers),
    ]
      .filter((o) => o.head.currentBinding.actionId === inspection.action)
      .map((o) => rejected.find((x) => x.candidate === o.head.candidateId))
      .find(Boolean);
    if (block && block !== "single_purpose") {
      inspection.stage = "protected";
      inspection.reason = block;
    } else if (present) {
      inspection.stage = "offered";
      inspection.reason = "current_binding";
    } else if (rejectedOffer) {
      inspection.stage = "comparison";
      inspection.reason = rejectedOffer.reason;
    }
  }
  const collection = request.compete
    ? "competition"
    : request.collectEndings
      ? "measured"
      : request.fundedInstallations
        ? "funded"
        : undefined;
  const guarded =
    (protectedCentral && entries.length > 1) ||
    (!!rdDraw && entries.length === 2);
  const searchPlan: CorpSearchPlan | undefined =
    compareSearch && !block
      ? {
          method: searchMethod,
          groups: entries.map((entry, option) => ({
            option,
            partition: selectedLines.get(entry)!.partitionKey,
            action: entry.binding.action,
            command: entries.findIndex(
              (other) => commands.get(other) === commands.get(entry),
            ),
            recommended:
              entry.option.provider !== "action" &&
              !additionalLines.some(
                ({ line }) => line === selectedLines.get(entry),
              ),
          })),
        }
      : undefined;
  const commandGroups = searchPlan?.groups.map((g) => g.command);
  const outlooks =
    portfolio &&
    request.forecast &&
    (guarded || (!block && (free || !request.compete)))
      ? positionOutlooks(
          request.forecast,
          s,
          request.context,
          entries,
          request.purposeCredits,
          request.compete ? true : request.followUpOffers,
          request.incomeActions,
          request.earlyDefense,
          request.planCheck,
          request.goalPressure,
          observation,
          purposes,
          collection,
          request.compete ? true : request.agendaAfterIce,
          undefined,
          request.independentActions === true && !!request.compete,
          searchPlan,
        )
      : undefined;
  const alternateFor = (entry: typeof reference) =>
    additionalLines.find((b) => b.line === selectedLines.get(entry));
  const sourceFor = (entry: typeof reference) =>
    alternateFor(entry)?.source ?? s;
  // Bind the hand assessment to the actual scheduler candidate, including
  // direct commands and support for an entirely different root.
  const handFor =
    independent && free && !block
      ? prepareHandAlternatives(
          input,
          s.domain,
          s.offers.map((o) => o.candidate),
        )
      : undefined;
  const facts: CorpStrategicInput = {
    schema: "corp-strategy-options-v2",
    ...(portfolio ? { portfolio: true as const } : {}),
    context: request.context,
    alternatives: entries.map((x, index) => {
      if (!mid || (block && !guarded)) return x.option;
      const handEffect = handFor?.(
        sourceFor(x).offers.find(
          (offer) => offer.head.candidateId === x.binding.candidate,
        )!.candidate,
      );
      return {
        ...x.option,
        ...(handEffect ? { handEffect } : {}),
        ...(handEffect?.basic &&
        main.funding?.kind === "remaining_capacity" &&
        !reference.binding.need &&
        !x.binding.need &&
        selectedLines.get(x)!.steps.length === 1 &&
        samePlanObligations(first, selectedLines.get(x)!, true) &&
        currentCorpCreditObligation(input) === undefined
          ? { freeDrawAgainstCredit: true as const }
          : {}),
        ...(outlooks ? { outlook: outlooks[index]! } : {}),
        ...(free && !block && request.clickQuote && outlooks
          ? {
              firstClick: request.clickQuote(sourceFor(x), x),
            }
          : {}),
        ...(portfolio
          ? {
              creditUse: creditUse(
                request.context,
                x.option,
                entries.map((t) => t.option),
              ),
            }
          : {}),
        ...(known.get(x) ?? {
          runnerWindow: midgameWindow(input, x.binding.action, x.option),
          abilities: evidence(x),
        }),
      };
    }),
  };
  const evaluated =
    free && !block && request.evaluate
      ? evaluatePaths(facts, request.evaluate, outlooks, collection)
      : null;
  // A single generic R&D installation may compete with the score owner's
  // use of the same ICE. No named obligation or other urgent head is waived.
  const reviewForts = guarded && independent;
  const sourceCard = (entry: typeof reference) =>
    currentLegalActionsById(input).get(entry.binding.action)?.source;
  const soleRd =
    reviewForts &&
    protectedCentral &&
    rdPriority &&
    entries.every(
      (entry) =>
        entry === reference ||
        (isScoreFortLayer(entry.option) &&
          sourceCard(entry) === sourceCard(reference)),
    );
  // Before stage 2 a matching prediction could supply a missing soft
  // recommendation, never challenge an existing one. Both methods require
  // the same fresh, uniquely bound step in the current position.
  const prediction =
    (!preStage2 || !reviewedCandidate) &&
    free &&
    independent &&
    !block &&
    prior?.status === "active" &&
    prior.createdAtStateIdentity.stateVersion + 1 ===
      input.playerView.stateVersion
      ? prior.corpForecastTie
      : undefined;
  const action = prediction && revalidateForecast(input, prediction);
  const matches =
    action && entries.filter((entry) => entry.binding.action === action);
  if (preStage2 && matches && matches.length === 1)
    reviewedCandidate = matches[0]!.binding.candidate;
  const predicted =
    !preStage2 && prediction && matches && matches.length === 1
      ? {
          index: entries.indexOf(matches[0]!),
          expected: prediction.expected,
          compatible: compatibleCampaign(
            prediction,
            selectedLines.get(matches[0]!)!,
          ),
        }
      : undefined;
  const measuredPlans =
    ((free && !block) || reviewForts) && request.compete
      ? request.compete(
          s,
          entries,
          facts,
          referenceIndex,
          outlooks,
          sourceFor,
          {
            central: !!central,
            transfer: !!transfer,
            independentActions: request.independentActions === true,
            ...(commandGroups ? { commandGroups } : {}),
            ...(preStage2 ? { preStage2 } : {}),
            freeComparison: !!free && !block,
            ...(reviewedCandidate ? { reviewedCandidate } : {}),
            ...(predicted ? { predicted } : {}),
            parallelAdvances: advances.length > 0,
            soleRd,
            ...(guarded && rdDraw ? { rdDraw } : {}),
          },
        )
      : undefined;
  const reviewed = reviewForts ? measuredPlans?.receipt : undefined;
  const followUp =
    rdDraw && measuredPlans && "followUp" in measuredPlans
      ? measuredPlans.followUp
      : undefined;
  const race =
    soleRd &&
    reviewed &&
    "rdRace" in reviewed &&
    reviewed.rdRace &&
    reviewed.reason === "change";
  // A score race remains a restricted priority decision, never a free vote.
  // The cutover checks a retained command before it re-enters this
  // comparison as free. A diagnostic pass must never finish a branch.
  const trialPlans = free && (!block || race) ? measuredPlans : undefined;
  const rdSample =
    reviewed && main.site === "rd" ? priceRdPointWindow(input) : undefined;
  const competition = trialPlans?.receipt;
  const offense =
    measuredPlans && "offense" in measuredPlans
      ? measuredPlans.offense
      : undefined;
  const completed =
    trialPlans && "options" in trialPlans ? trialPlans : undefined;
  const paths: ReturnType<typeof evaluatePaths>["paths"] =
    completed?.paths ?? evaluated?.paths;
  // Partial prices keep the original slots. The full evaluator vector
  // stays absent whenever a first action crossed an information boundary.
  const values = competition
    ? !block &&
      competition.rows?.length === entries.length &&
      (!("comparisonScope" in competition) ||
        competition.comparisonScope === "completed_search") &&
      !("economicTie" in competition && competition.economicTie) &&
      ["change", "reference"].includes(competition.reason)
      ? competition.rows.map((row) => row.total)
      : null
    : (evaluated?.values ?? null);
  const drawOrder =
    competition && "drawOrder" in competition
      ? competition.drawOrder
      : undefined;
  const drawReview =
    competition && "drawReview" in competition
      ? competition.drawReview
      : undefined;
  const stockIncome =
    competition && "stockIncome" in competition ? competition.stockIncome : undefined;
  let selected =
    (stockIncome?.preferred ? stockIncome.index : undefined) ??
    drawReview?.preferred ??
    (competition && "preferredIce" in competition
      ? competition.preferredIce
      : undefined) ??
    (drawOrder?.preferred
      ? drawOrder.draw
      : competition?.reason === "change"
        ? competition.leaders[0]!
        : free && followUp
          ? followUp.index
          : referenceIndex);
  let trial: import("./corp-measured-choice").MeasuredTrial | undefined;
  if (values && !competition) {
    const best = Math.max(...values);
    if (values[referenceIndex] !== best) selected = values.indexOf(best);
    if (observation)
      observation.scoring = {
        portfolio,
        byValue: selected,
        afterTie: selected,
        ties: [],
      };
    if (request.plan) {
      if (!outlooks) throw Error("corp_position:missing_comparison");
      const compared = request.plan.compare(
        input,
        entries.map((x, i) => ({
          action: input.legalActions.find(
            (a) => a.actionId === x.binding.action,
          )!,
          role: x.option.role,
          ...(purposes?.has(x) ? { fundingPurpose: purposes.get(x)! } : {}),
          outlook:
            evaluated?.paths && evaluated.paths.selected[i]! >= entries.length
              ? evaluated.paths.extra[
                  evaluated.paths.selected[i]! - entries.length
                ]!.outlook
              : outlooks[i]!,
          cover: centralCover(x.option),
        })),
        values,
        selected,
        facts,
        referenceIndex,
        request.resolveTies,
        observation?.scoring,
      );
      selected = compared.selected;
      trial = compared.trial;
    }
  }
  const chosen = entries[selected]!;
  const line = selectedLines.get(chosen)!;
  function variantBinding(entry: typeof reference):
    | {
        additionalDefense?: true;
        additionalScore?: true;
        directAction?: true;
        alternativeSite: boolean;
      }
    | undefined {
    const branch = alternateFor(entry);
    if (!branch) return;
    return {
      ...(branch.scoreVariant
        ? { additionalScore: true }
        : entry.option.provider === "action"
          ? { directAction: true }
          : entry.option.provider === "defense"
            ? { additionalDefense: true }
            : {}),
      alternativeSite: branch.alternativeSite,
    };
  }
  const price = competition?.rows?.find((r) => r.index === selected);
  const forecastTie =
    independent && completed && !block && price
      ? projectedTie(
          input,
          request.forecast,
          entries,
          line,
          selected,
          completed.options[selected]?.outlook,
          price.fort?.status === "protected" ? price.fort : undefined,
        )
      : undefined;
  return {
    ...(forecastTie ? { forecastTie } : {}),
    line,
    receipt: {
      index: request.index,
      version: request.version,
      block,
      ...(preStage2 ? { preStage2 } : {}),
      ...(commandGroups ? { commandGroups } : {}),
      ...(offense ? { offense } : {}),
      ...(guarded && outlooks ? { protectedFortReview: true as const } : {}),
      ...(reviewed
        ? {
            protectedFortPrices: {
              reason: reviewed.reason,
              soleRd,
              ...(race || followUp ? { scoreRace: true as const } : {}),
              ...(followUp ? { followUp } : {}),
              basis: reviewed.basis,
              ...("comparisonScope" in reviewed
                ? { comparisonScope: reviewed.comparisonScope }
                : {}),
              rows: reviewed.rows,
              ...(measuredPlans && "options" in measuredPlans && reviewed.rows
                ? {
                    endings: reviewed.rows.map(({ index }) => {
                      const end = measuredPlans.options[index]!.outlook!;
                      return {
                        index,
                        path: end.steps.map((step) => step.type),
                        cash: end.after.cash,
                      };
                    }),
                  }
                : {}),
              ...(rdSample
                ? {
                    currentRdBreach: {
                      ...rdSample,
                      sufficient: rdSample.sufficient.toString(),
                      combinations: rdSample.combinations.toString(),
                    },
                  }
                : {}),
            },
          }
        : {}),
      ...(central && !block ? { centralDefense: true as const } : {}),
      ...(transfer &&
      !block &&
      entries.some(
        (e) => isAgendaTransferLayer(e.option) || isFortReuse(e.option),
      )
        ? { hqTransfer: true as const }
        : {}),
      ...(request.inspectIceSupply
        ? { iceSupply: request.inspectIceSupply(input, s.domain.scoreProjects) }
        : {}),
      ...(request.agendaAfterIce && outlooks
        ? { agendaAfterIce: projectReviews(outlooks) }
        : {}),
      reference: referenceIndex,
      selected,
      ...(competition ? { competition } : {}),
      ...(independent
        ? {
            ...(s.domain.closingRez ? { closingRez: s.domain.closingRez } : {}),
            actionReviews: reviewActions(
              s,
              entries,
              rejected,
              block,
              free || block ? request.forecast : undefined,
              outlooks,
              competition?.rows,
              free ? followUp?.index : undefined,
              drawOrder,
              drawReview,
              stockIncome?.index,
              competition && "iceSearch" in competition
                ? competition.iceSearch
                : undefined,
            ),
          }
        : {}),
      ...(competition &&
      "searchCoverage" in competition &&
      competition.searchCoverage
        ? { independentComparison: true as const }
        : {}),
      ...(trial ? { measuredTrial: trial } : {}),
      values,
      options: completed?.options ?? evaluated?.options ?? facts.alternatives,
      ...(paths ? { paths } : {}),
      bindings: entries.map((x) => ({
        ...x.binding,
        ...(commandGroups && allocationSources?.has(x)
          ? { allocationSource: allocationSources.get(x)! }
          : {}),
        priority: selectedLines.get(x)!.priorityClass,
        ...(purposes?.has(x)
          ? {
              fundedCard: fundedCard(
                input,
                s.funding.get(x.binding.candidate)!,
              ),
            }
          : {}),
        fromFront: original.has(x.binding.line),
        ...(reopened.includes(selectedLines.get(x)!)
          ? { reopenedForReuse: true as const }
          : {}),
        ...(advances.some(
          (line) => line.steps[0]!.candidateId === x.binding.candidate,
        )
          ? { reopenedForAdvance: true as const }
          : {}),
        ...variantBinding(x),
      })),
      rejected,
    },
  };
}
