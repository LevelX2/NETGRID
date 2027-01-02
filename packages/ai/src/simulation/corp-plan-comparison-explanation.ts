import {
  beatsHeldDraw,
  beatsOtherDraw,
  compareStockIncome,
  handTempoValue,
  priceHandDraw,
  preferredHandDraw,
} from "./corp-hand-outlook";
import { priceIceSearch, profitableIceSearch } from "./corp-ice-search";
import { priceDrawOrder } from "./corp-draw-order";
import { preparedAgendaDeadlines } from "./corp-fort-value";
import { fortContribution } from "./corp-fort-opportunity";
import { planInstanceIdForProposal } from "../plans/plan-instance";
import {
  isAgendaTransferLayer,
  isFortReuse,
  strategicRole,
} from "../plans/corp-strategic-offers";
import type { CorpStrategyProbe } from "../plans/corp-strategy-probe";
import { provesRdPriorityChange } from "./corp-rd-priority-receipt";
import type { CorpStudyBatch } from "./corp-agenda-recorder";
import type { CorpDecisionObservation } from "../plans/corp-decision-observation";
import {
  economicOpportunityForOffer,
  planPriceSlots,
  type PlanExecution,
} from "./corp-plan-competition";
import {
  compareEconomicTie,
  fundedRdTie,
  preparedFortTie,
  preparedHandTie,
  fundedTurnTie,
  placementTie,
  scoreRezTie,
  leadingCommandPrices,
  prefersMeasuredPlan,
  protectedScoreInsteadOfSearch,
  protectedAdvanceTie,
  fundedSearchTie,
  eligiblePlanPrices,
  reviewPlanSwitch,
} from "./corp-plan-ranking";
import { independentSearchLimit } from "../plans/corp-position-search";

type Observation = CorpDecisionObservation;
type Search = NonNullable<CorpStrategyProbe["search"]>;
type Receipt = NonNullable<Search["strategicChoice"]>;

// The recorder checks a single choice before a batch exists. The later
// explanation also needs the recorded execution and the observed window.
type Frame = {
  index: number;
  before: { stateVersion: number };
  observation?: Observation;
  domain: Required<Pick<CorpStrategyProbe, "final" | "resources" | "legalIce">> | null;
  comparison: { winner: Search["heads"][number] } | null;
};
type ComparisonBatch = {
  study: Pick<CorpStudyBatch, "agendaWindows" | "finalStateHash">;
  windows: readonly Frame[];
  planExecutions?: readonly PlanExecution[];
};
type Outlook = NonNullable<Receipt["options"][number]["outlook"]>;

// The last-click agenda price has its own reserve and no search coverage
// vector. Its independent action reviews still bind the chosen command.
export function usesIndependentExecution(c: Receipt) {
  return !c.block && (
    c.independentComparison === true ||
    (c.competition?.basis === "agenda" && !!c.actionReviews)
  );
}

// hqTransfer records an available alternative. Only a selected transfer
// must prove the agenda's destination. Other actions retain their own
// execution rights, even in a mixed P3 comparison.
export function matchesIndependentExecution(
  c: Receipt,
  head: Search["heads"][number],
  legalIce: NonNullable<CorpStrategyProbe["legalIce"]>,
) {
  const link = c.bindings[c.selected];
  const option = c.options[c.selected];
  const ice = legalIce.find((a) => a.actionId === head.actionId);
  const row = c.competition?.rows?.find((r) => r.index === c.selected);
  return !!(
    link && option && c.competition &&
    link.action === head.actionId &&
    link.candidate === head.candidate &&
    link.plan === head.plan &&
    link.root === head.rootPlan &&
    link.need === head.need &&
    link.priority === head.priority &&
    link.step === head.stepFingerprint &&
    link.invocation === head.invocation &&
    option.provider === strategicRole(head.module) &&
    head.root && option.role === strategicRole(head.root) &&
    (!ice || ice.fort === link.site) &&
    (!head.centralInstall ||
      (ice?.fort === head.centralInstall.fort &&
        ice.ice === head.centralInstall.ice &&
        option.site === ice.fort)) &&
    c.actionReviews?.some(
      (review) => review.action === link.action && review.slots.includes(c.selected),
    ) &&
    (c.reference === c.selected ||
      (row?.hqTransfer !== "unproved" &&
        (!c.hqTransfer ||
          !(isAgendaTransferLayer(option) || isFortReuse(option)) ||
          row?.hqTransfer === "secured")))
  );
}

export function matchesPlanPreview(
  p: Observation["previews"][number],
  option: number,
  outlook: Outlook,
  followUps: readonly { source: string; server: string | null }[],
) {
  return (
    p.option === option &&
    p.stop === outlook.stop &&
    JSON.stringify(p.path) ===
      JSON.stringify(outlook.steps.map((s) => s.type)) &&
    JSON.stringify(p.followUps) === JSON.stringify(followUps) &&
    JSON.stringify(p.position?.after) === JSON.stringify(outlook.after)
  );
}

// The planner already priced the endings. Bind its original slots to the
// commands actually applied, including a confirmed prefix before replanning.
function executionOf(
  batch: ComparisonBatch,
  c: Receipt,
  execution: PlanExecution,
) {
  const windows = batch.study.agendaWindows;
  const start = windows.findIndex((a) => a.actionIndex === c.index);
  const observation = batch.windows[start]?.observation;
  const followUps = observation?.plannedFollowUps;
  const outlook = c.options[c.selected]!.outlook;
  const visit =
    outlook &&
    followUps &&
    observation?.previews.findIndex((p) =>
      matchesPlanPreview(p, c.selected, outlook, followUps),
    );
  const { expectedSteps, confirmedSteps, status } = execution;
  if (
    !outlook ||
    !followUps ||
    visit === undefined ||
    visit < 0 ||
    followUps.length + 1 !== expectedSteps ||
    outlook.steps.length !== expectedSteps ||
    !Number.isSafeInteger(confirmedSteps) ||
    confirmedSteps < 1 ||
    confirmedSteps > expectedSteps ||
    !["prefix", "confirmed", "replanned"].includes(status) ||
    (status === "confirmed") !== (confirmedSteps === expectedSteps)
  )
    throw Error("corp_explanation:plan_execution");
  const last = windows[start + confirmedSteps - 1];
  if (
    status !== "confirmed" &&
    (status === "prefix") !==
      (last?.stateHashAfter === batch.study.finalStateHash)
  )
    throw Error("corp_explanation:plan_execution");
  for (let i = 0; i < confirmedSteps; i++) {
    const actual = windows[start + i];
    const command = batch.windows[start + i]?.observation?.legal.find(
      (a) => a.action === actual?.actionId,
    );
    if (
      !actual ||
      actual.actionIndex !== c.index + i ||
      actual.stateVersion !== c.version + i ||
      actual.turnSerial !== windows[start]?.turnSerial ||
      actual.selection !== "direct" ||
      actual.actionType !== outlook.steps[i]!.type ||
      (i > 0 &&
        (command?.source !== followUps[i - 1]!.source ||
          command.site !== followUps[i - 1]!.server))
    )
      throw Error("corp_explanation:plan_execution");
  }
  return { ...execution, preview: visit, followUps };
}

function checkPaths(c: Receipt, observation: Observation) {
  const p = c.paths;
  if (!p) return;
  const n = c.options.length;
  const rows = c.competition?.rows;
  if (
    !rows ||
    rows.length !== n ||
    p.selected.length !== n ||
    p.original.length !== n ||
    p.scores.length !== n + p.extra.length ||
    p.extra.some(
      ({ option, outlook, followUps }, j) =>
        !rows[option] ||
        !observation.previews.some((v) =>
          matchesPlanPreview(v, option, outlook, followUps),
        ) ||
        (p.selected[option] === n + j &&
          c.selected === option &&
          observation.plannedFollowUps &&
          JSON.stringify(observation.plannedFollowUps) !==
            JSON.stringify(followUps)),
    )
  )
    throw Error("corp_explanation:competition_paths");
  for (const row of rows) {
    const i = row.index;
    const slot = p.selected[i]!;
    const slots = [
      i,
      ...p.extra.flatMap((e, j) => (e.option === i ? [n + j] : [])),
    ];
    const outlook = slot < n ? p.original[slot] : p.extra[slot - n]?.outlook;
    if (
      !slots.includes(slot) ||
      !outlook ||
      p.scores[slot] !== row.total ||
      JSON.stringify(outlook) !== JSON.stringify(c.options[i]!.outlook) ||
      row.endings?.length !== slots.length ||
      slots.some((k, j) => p.scores[k] !== row.endings![j]!.total)
    )
      throw Error("corp_explanation:competition_paths");
  }
}

// A card supporting a score can occupy a different site. Match its own
// installation to the command and its purpose to the final score project.
function matchesInstallation(
  w: Frame,
  binding: Receipt["bindings"][number],
  option: Receipt["options"][number],
  action: Observation["legal"][number],
) {
  if (
    option.role !== "score" ||
    (option.provider !== "hand" && option.provider !== "economy")
  )
    return action.site === binding.site;
  const parent = w.domain?.final.find(
    (p) =>
      planInstanceIdForProposal({
        moduleId: "corp.score_agenda",
        dedupeKey: p.project,
      }) === binding.root,
  );
  if (!parent || parent.fort !== binding.site) return false;
  const support =
    option.provider === "hand"
      ? parent.setup?.need === binding.need &&
        parent.setup.action === binding.action &&
        parent.setup.source === action.source
      : w.domain?.resources.admittedIncome.some(
          (n) =>
            n.parent?.module === "corp.score_agenda" &&
            n.parent.plan === binding.root &&
            n.parent.need === binding.need &&
            n.actions.includes(binding.action) &&
            planInstanceIdForProposal({
              moduleId: "corp.economy",
              dedupeKey: n.id,
            }) === binding.plan,
        );
  const step = w.domain?.resources.steps.find(
    (s) => s.actionId === binding.action,
  );
  return (
    support &&
    step?.version === w.before.stateVersion &&
    step.type === action.type &&
    step.source === action.source &&
    step.fort === action.site
  );
}

/** Validate current prices independently of the subsequent native execution
 * receipt. The conditional opportunity never becomes a numeric board value. */
export function validateCompetitionPriceReceipt(c: Receipt) {
  const receipt = c.competition;
  if (!receipt) throw Error("corp_explanation:missing_competition");
  if (
    (c.block || ("rdRace" in receipt && receipt.rdRace)) &&
    !provesRdPriorityChange(c)
  )
    throw Error("corp_explanation:rd_priority");
  const { rows, leaders, reason } = receipt;
  // Legacy comparisons have none of the independent-observation triplet.
  // A malformed partial or conditional receipt must not silently become
  // legacy merely by losing coverage (or any of its companion fields).
  const independent =
    c.independentComparison === true ||
    "searchCoverage" in receipt ||
    "estimates" in receipt ||
    "comparisonScope" in receipt ||
    ("economicTie" in receipt && !!receipt.economicTie);
  if (
    independent &&
    (!("searchCoverage" in receipt) ||
      !Array.isArray(receipt.searchCoverage) ||
      !("estimates" in receipt) ||
      !Array.isArray(receipt.estimates) ||
      !("comparisonScope" in receipt) ||
      !["completed_search", "first_measured_paths", "measured_paths"].includes(
        receipt.comparisonScope ?? "",
      ))
  )
    throw Error("corp_explanation:comparison_coverage");
  const hidden = "hidden" in receipt ? receipt.hidden : [];
  const decided = reason === "change" || reason === "reference";
  const search =
    "measuredSearch" in receipt ? receipt.measuredSearch : undefined;
  const ice = "iceSearch" in receipt ? receipt.iceSearch : undefined;
  if (ice) {
    const anchor = rows?.find((r) => r.index === ice.terms.anchor);
    if (
      !independent ||
      c.block ||
      !hidden.includes(ice.index) ||
      c.options[ice.index]?.outlook?.stop !== "information_boundary" ||
      !anchor ||
      anchor.total !== ice.terms.value ||
      (ice.estimate.value !== undefined &&
        !c.actionReviews?.some(
          (a) =>
            a.action === c.bindings[ice.index]?.action &&
            a.reason === "conditional_value" &&
            "conditionalValue" in a &&
            a.conditionalValue === ice.estimate.value,
        )) ||
      c.options[anchor.index]?.outlook?.after.free !== ice.terms.free ||
      (search && (search !== ice.terms.site || ice.index !== c.reference)) ||
      JSON.stringify(priceIceSearch(ice.terms)) !== JSON.stringify(ice.estimate)
    )
      throw Error("corp_explanation:ice_search");
  }
  const preferredIce =
    "preferredIce" in receipt ? receipt.preferredIce : undefined;
  if (
    preferredIce !== undefined &&
    (!ice ||
      !rows ||
      search ||
      preferredIce !== ice.index ||
      c.selected !== preferredIce ||
      ("drawReview" in receipt &&
        receipt.drawReview?.draws.some((d) => d.best)) ||
      ("tieBreak" in receipt && receipt.tieBreak) ||
      !profitableIceSearch(ice, leaders, rows))
  )
    throw Error("corp_explanation:preferred_ice");
  const scoreOverSearch =
    "scoreOverSearch" in receipt ? receipt.scoreOverSearch : undefined;
  if (scoreOverSearch) {
    const source = c.options[c.reference]!;
    if (!independent || c.block || !rows || search || ice ||
        reason !== "change" || !hidden.includes(c.reference) ||
        scoreOverSearch.index !== c.selected ||
        source.defense?.kind !== "score_protection_draw" ||
        source.defense.phase !== "draw_for_ice" ||
        source.outlook?.stop !== "information_boundary" ||
        !c.bindings[c.reference]?.need ||
        ("drawReview" in receipt && (receipt.drawReview?.preferred !== undefined ||
          receipt.drawReview?.draws.some(d => d.index === c.reference && d.best))) ||
        JSON.stringify(scoreOverSearch.tie) !==
          JSON.stringify("tieBreak" in receipt ? receipt.tieBreak : undefined) ||
        JSON.stringify(scoreOverSearch) !==
          JSON.stringify(protectedScoreInsteadOfSearch(rows, leaders, c.options)))
      throw Error("corp_explanation:score_over_search");
  }
  const paidTie = rows && search
    ? ice ? fundedSearchTie(rows, ice) : protectedAdvanceTie(rows, c.options)
    : undefined;
  const recordedTie =
    "tieBreak" in receipt && (receipt.tieBreak?.method === "funded_search_anchor" ||
      receipt.tieBreak?.method === "direct_development" ||
      receipt.tieBreak?.method === "completed_score")
      ? receipt.tieBreak
      : undefined;
  if (JSON.stringify(paidTie) !== JSON.stringify(recordedTie) ||
      (paidTie && paidTie.selected !== c.selected))
    throw Error("corp_explanation:funded_search_anchor");
  if (search) {
    const source = c.options[c.reference]!;
    if (
      (search !== "hq" && search !== "rd") ||
      !independent ||
      c.block ||
      !rows ||
      !hidden.includes(c.reference) ||
      source.defense?.kind !== "generic" ||
      source.defense.phase !== "draw_for_ice" ||
      source.site !== search ||
      source.outlook?.stop !== "information_boundary" ||
      c.bindings[c.reference]?.need ||
      ("drawReview" in receipt &&
        receipt.drawReview?.draws.some(
          (d) => d.index === c.reference && d.best,
        )) ||
      reason !==
        (paidTie ||
        prefersMeasuredPlan(rows, leaders, search, c.options, ice?.estimate)
          ? "change"
          : "conditional_reference")
    )
      throw Error("corp_explanation:unpriced_search");
  }
  const retained =
    "tieBreak" in receipt && receipt.tieBreak?.method === "retained_plan"
      ? receipt.tieBreak
      : undefined;
  const {
    slots,
    boundary,
    hidden: expectedHidden,
  } = planPriceSlots(c.options, c.reference, independent || !!c.actionReviews);
  const stockIncome = "stockIncome" in receipt ? receipt.stockIncome : undefined;
  const partial =
    "comparisonScope" in receipt &&
    (receipt.comparisonScope === "first_measured_paths" ||
      receipt.comparisonScope === "measured_paths");
  const economicTie =
    "economicTie" in receipt ? receipt.economicTie : undefined;
  const full =
    !c.block &&
    decided &&
    rows?.length === c.options.length &&
    !partial &&
    !economicTie;
  if (
    (reason === "restricted_credits"
      ? hidden.length > 0 || !!rows
      : JSON.stringify(hidden) !== JSON.stringify(expectedHidden) ||
        (boundary
          ? (reason !== boundary && !(boundary === "single_known" && stockIncome?.preferred)) || !!rows
          : [
              "limited",
              "open_reference",
              "single_known",
              "conditional_access",
              "unpriced_punish_effect",
            ].includes(reason))) ||
    (reason === "conditional_reference" && !rows) ||
    (rows &&
      (rows.length < 2 ||
        rows.length !== slots.length ||
        slots.includes(c.reference) ===
          (reason === "conditional_reference" ||
            (reason === "conditional_draw" &&
              !c.block &&
              independent &&
              "drawReview" in receipt &&
              !!receipt.drawReview &&
              beatsOtherDraw(
                receipt.drawReview.draws,
                c.reference,
                c.selected,
              )) ||
            (reason === "change" && (!!search || !!scoreOverSearch)) ||
            (reason === "change" &&
              !c.block &&
              independent &&
              "drawReview" in receipt &&
              beatsHeldDraw(
                receipt.drawReview,
                c.reference,
                leaders,
                rows,
                retained?.selected,
              ))) ||
        rows.some((row, j) => {
          const sum = Object.values(row.components).reduce((a, b) => a + b, 0);
          return (
            row.index !== slots[j] ||
            (row.siteUse &&
              (row.index !== c.reference ||
                !row.placement ||
                c.bindings[row.siteUse.route]?.site !== row.placement.server ||
                c.options[row.siteUse.route]?.investment !== "install_card" ||
                !Number.isSafeInteger(row.siteUse.required) ||
                row.siteUse.required < 1 ||
                !Number.isSafeInteger(row.siteUse.balance) ||
                row.siteUse.balance < 0 ||
                rows.find((r) => r.index === row.siteUse!.route)?.schedule
                  ?.points !== row.siteUse.points)) ||
            row.components.scoreSetup !== row.scoreSetup?.value ||
            row.components.scoreCost !== row.scoreTrade?.correction ||
            (row.scoreTrade && (row.schedule?.kind !== (row.scoreTrade.kind === "same_date" ? "next" : "second") ||
              row.scoreTrade.correction > 0 ||
              !Object.entries(row.scoreTrade).every(([key, n]) => key === "kind" || Number.isFinite(n)))) ||
            row.components.pressure !== row.pressure?.value ||
            row.components.fort !== fortContribution(row.fort) ||
            row.components.readiness !== row.readiness?.value ||
            row.components.handTempo !== row.handTempo?.value ||
            (row.handTempo &&
              (!independent ||
                c.block ||
                row.handTempo.afterPlays !== row.handTempo.limit ||
                row.handTempo.ifDeferred !== row.handTempo.limit + 1 ||
                row.handTempo.value !==
                  handTempoValue(
                    row.handTempo.stock,
                    row.handTempo.payable,
                    row.handTempo.draws,
                  ))) ||
            (row.advanceProject?.onlyInstalled &&
              (!c.bindings[row.index]?.additionalScore ||
                c.options[row.index]?.outlook?.after.agendas !== 1 ||
                c.options[row.index]?.investment !== "advance_card" ||
                (row.advanceProject.counted &&
                  JSON.stringify(row.schedule) !==
                    JSON.stringify(row.advanceProject.schedule)))) ||
            !Number.isFinite(row.total) ||
            (row.endings &&
              !row.endings.some(
                (end) =>
                  !end.excluded &&
                  end.total === row.total &&
                  end.free === c.options[row.index]!.outlook?.after.free &&
                  JSON.stringify(end.fort) === JSON.stringify(row.fort) &&
                  JSON.stringify(end.readiness) === JSON.stringify(row.readiness) &&
                  JSON.stringify(end.scoreTrade) === JSON.stringify(row.scoreTrade) &&
                  JSON.stringify(end.handTempo) ===
                    JSON.stringify(row.handTempo) &&
                  JSON.stringify(end.path) ===
                    JSON.stringify(
                      c.options[row.index]!.outlook?.steps.map((s) => s.type),
                    ),
              )) ||
            !Number.isFinite(sum) ||
            Math.abs(sum - row.total) > 1e-9
          );
        }))) ||
    !!c.values !== full ||
    c.values?.some((v, i) => v !== rows?.[i]?.total)
  )
    throw Error("corp_explanation:competition_prices");
  const prior = rows?.find((row) => row.index === c.reference);
  if (receipt.basis === "agenda" && reason === "change" && usesIndependentExecution(c)) {
    const chosen = rows?.find((row) => row.index === c.selected);
    if (!rows || !prior || !chosen || leaders.length !== 1 || leaders[0] !== c.selected)
      throw Error("corp_explanation:agenda_selection");
    const review = reviewPlanSwitch(chosen, prior, rows, {
      freeComparison: !c.preStage2,
    });
    if (
      review.reason !== "change" ||
      JSON.stringify(review.risk) !==
        JSON.stringify("risk" in receipt ? receipt.risk : undefined)
    )
      throw Error("corp_explanation:agenda_risk");
  }
  const comparison =
    !c.block && !c.preStage2 &&
    (independent || (receipt.basis === "agenda" && !!c.actionReviews))
      ? {
          pointsNeeded: "switchThreshold" in receipt ? receipt.switchThreshold : undefined,
          centralOptions: c.options,
          independentActions: independent,
          freeComparison: true,
        }
      : undefined;
  const admissible = rows
    ? eligiblePlanPrices([...rows], c.reference, comparison)
    : undefined;
  if (
    JSON.stringify(admissible?.rejected ?? []) !==
    JSON.stringify("switchExcluded" in receipt ? (receipt.switchExcluded ?? []) : [])
  )
    throw Error("corp_explanation:switch_risk");
  for (const row of rows ?? []) {
    for (const end of row.endings ?? []) {
      if (!end.excluded) {
        if (end.total > row.total) throw Error("corp_explanation:ending_price");
        continue;
      }
      const { reason, ...proof } = end.excluded;
      if (
        !comparison || !prior || prior === row ||
        row.total <= prior.total + 1e-9 ||
        reason === "change" ||
        reviewPlanSwitch(
          {
            ...proof,
            index: row.index,
            total: end.total,
            ...(row.centralTarget ? { centralTarget: row.centralTarget } : {}),
          },
          prior,
          rows!,
          comparison,
        ).reason !== reason
      )
        throw Error("corp_explanation:ending_risk");
    }
  }
  if (
    JSON.stringify(admissible?.excluded ?? []) !==
    JSON.stringify(
      "transferRiskExcluded" in receipt
        ? (receipt.transferRiskExcluded ?? [])
        : [],
    )
  )
    throw Error("corp_explanation:transfer_risk");
  const { commandGroups } = c;
  if (commandGroups) {
    const allocation = (i: number) =>
      c.options[i]?.campaign?.investmentAllocation?.divertedCredits;
    if (
      commandGroups.length !== c.bindings.length ||
      c.bindings.some(
        (binding, i) =>
          (allocation(i) !== undefined) !== !!binding.allocationSource ||
          commandGroups[i] !==
            c.bindings.findIndex(
              (other, j) =>
                other.action === binding.action &&
                other.invocation === binding.invocation &&
                other.allocationSource === binding.allocationSource &&
                allocation(i) === allocation(j),
            ),
      )
    )
      throw Error("corp_explanation:command_binding");
  }
  const commands = commandGroups ? new Set(commandGroups).size : c.options.length;
  const leading = admissible
    ? leadingCommandPrices(admissible.eligible, c.reference, commandGroups)
    : [];
  const top = leading.map((r) => r.index);
  if ("searchCoverage" in receipt && receipt.searchCoverage) {
    const coverage = receipt.searchCoverage;
    const expected = c.options.map((option, index) => ({
      index,
      economy: economicOpportunityForOffer(option),
      draw: option.handEffect?.basic?.mixedEstimate,
      reason: option.campaign?.investmentAllocation
        ? "exact_allocation_not_in_action_only_forecast"
        : option.rootActivation === "unpriced"
          ? "root_activation_not_in_native_forecast"
          : undefined,
    }));
    if (
      coverage.length !== c.options.length ||
      coverage.some(
        (r, i) =>
          r.index !== i ||
          !Number.isSafeInteger(r.visits) ||
          r.visits < 0 ||
          typeof r.firstMeasured !== "boolean" ||
          typeof r.complete !== "boolean",
      ) ||
      receipt.projectionLimit === undefined ||
      coverage.reduce((n, r) => n + r.visits, 0) +
        (rows?.reduce(
          (n, row) => n + (row.placement?.activationVisits ?? 0),
          0,
        ) ?? 0) >
        receipt.projectionLimit ||
      ![
        independentSearchLimit(commands),
        independentSearchLimit(commands, true),
      ].includes(receipt.projectionLimit) ||
      partial !== coverage.some((r) => !r.complete) ||
      (partial &&
        (receipt.comparisonScope === "measured_paths") !==
          !!rows?.some((row) => (row.endings?.length ?? 0) > 1)) ||
      JSON.stringify(receipt.estimates) !== JSON.stringify(expected) ||
      rows?.some(
        (row) =>
          JSON.stringify(row.economicOpportunity) !==
            JSON.stringify(expected[row.index]?.economy) ||
          (partial &&
            (!coverage[row.index]?.firstMeasured ||
              !row.endings?.length ||
              row.endings.length > coverage[row.index]!.visits)),
      )
    )
      throw Error("corp_explanation:comparison_coverage");
  }
  const order = "drawOrder" in receipt ? receipt.drawOrder : undefined;
  const drawReview = "drawReview" in receipt ? receipt.drawReview : undefined;
  if (stockIncome && (
    !independent || c.block || partial || order || preferredIce !== undefined ||
    drawReview?.preferred !== undefined || ("tieBreak" in receipt && receipt.tieBreak) ||
    !hidden.includes(stockIncome.index) || !slots.includes(c.reference) ||
    !c.actionReviews?.some((a) => a.reason === "conditional_value" &&
      a.action === c.bindings[stockIncome.index]?.action && a.slots.includes(stockIncome.index)) ||
    (stockIncome.preferred && c.selected !== stockIncome.index) ||
    JSON.stringify(stockIncome) !== JSON.stringify(compareStockIncome(c.options, c.reference, rows, drawReview))
  )) throw Error("corp_explanation:stock_income");
  if (drawReview) {
    if (!independent || order || c.block || !rows || !drawReview.draws.length)
      throw Error("corp_explanation:draw_review");
    for (const d of drawReview.draws) {
      const best = d.best;
      const hand = c.options[d.index]?.handEffect;
      const draw = hand?.draw;
      if (
        draw?.status !== "observation" ||
        !draw.preservesMandatory ||
        draw.count !== d.count ||
        draw.cost !== d.cost ||
        draw.income !== (d.income ?? 0) ||
        draw.delta !== d.delta ||
        draw.supply?.agendas !== d.agendas ||
        hand?.before.stock !== d.stock ||
        !hidden.includes(d.index) ||
        c.bindings[d.index]?.action !== d.action ||
        d.trials.some(
          (t) =>
            !rows.some((r) => r.index === t.anchor) ||
            t.terms.count !== d.count ||
            t.terms.cost !== d.cost ||
            t.terms.income !== d.income ||
            t.terms.delta !== d.delta ||
            t.terms.limit !== hand.before.limit ||
            t.terms.startingHand !== hand.before.size ||
            t.terms.stock !== d.stock ||
            JSON.stringify(priceHandDraw(t.terms)) !==
              JSON.stringify(t.estimate),
        ) ||
        JSON.stringify(best) !== JSON.stringify(d.trials[0]) ||
        (best &&
          (!c.actionReviews?.some(
            (a) =>
              a.action === d.action &&
              "conditionalValue" in a &&
              a.conditionalValue === best.estimate.value,
          ) ||
            d.trials.some((t) => t.estimate.value > best.estimate.value))) ||
        (d.index === drawReview.preferred &&
          (!best ||
            preferredHandDraw(
              drawReview.draws,
              Math.max(...rows.map((r) => r.total)),
            ) !== d.index))
      )
        throw Error("corp_explanation:draw_review");
    }
    if (
      drawReview.preferred !== undefined &&
      (drawReview.preferred !== c.selected ||
        !drawReview.draws.some((d) => d.index === c.selected))
    )
      throw Error("corp_explanation:draw_review");
  }
  if (
    (reason === "conditional_draw") !==
    (!!stockIncome?.preferred ||
      !!order?.preferred ||
      drawReview?.preferred !== undefined ||
      preferredIce !== undefined)
  )
    throw Error("corp_explanation:draw_order");
  if (order) {
    const base = rows?.find((r) => r.index === order.rd);
    const opportunity = c.options[order.draw]?.handEffect?.basic;
    const estimate = priceDrawOrder(order.terms);
    if (
      !base ||
      !independent ||
      c.block ||
      leaders.length !== 1 ||
      leaders[0] !== order.rd ||
      base.centralTarget !== "rd" ||
      !rows?.some((r) => r.index === order.hq && r.centralTarget === "hq") ||
      c.options[order.income]?.economy !== "convert_immediate_operation" ||
      c.options[order.rd]?.outlook?.steps[1]?.cashAfter !==
        order.terms.cashAfterIncome ||
      c.options[order.rd]?.outlook?.after.attack?.rez !== order.terms.iceCost ||
      base.attack.maximum !== order.terms.heldPoints ||
      !Number.isSafeInteger(order.terms.paired) ||
      order.terms.paired < 1 ||
      estimate.remaining < 0 ||
      !c.actionReviews?.some(
        (row) =>
          row.slots.includes(order.draw) &&
          "conditionalValue" in row &&
          row.conditionalValue === estimate.early &&
          row.reason === "conditional_value",
      ) ||
      c.options[order.draw]?.investment !== "draw_card" ||
      !hidden.includes(order.draw) ||
      opportunity?.remaining !== order.terms.stock ||
      opportunity.agendaCopies !== order.terms.agendas ||
      order.terms.handAfter !== c.options[order.draw]!.hand!.size - 1 ||
      JSON.stringify(estimate) !== JSON.stringify(order.estimate) ||
      order.preferred !==
        (estimate.early > estimate.delayed && estimate.early > base.total) ||
      (order.preferred && order.draw !== c.selected)
    )
      throw Error("corp_explanation:draw_order");
  }
  if (retained) {
    const kept = rows?.find((r) => r.index === retained.selected);
    if (
      !independent ||
      c.block ||
      !kept ||
      reason !== "change" ||
      kept.protected === false ||
      kept.hqTransfer === "unproved" ||
      leaders.length !== 1 ||
      leaders[0] !== kept.index ||
      !top.includes(kept.index) ||
      JSON.stringify(retained.linearLeaders) !== JSON.stringify(top) ||
      (!prior &&
        (!drawReview ||
          !beatsHeldDraw(drawReview, c.reference, leaders, rows, kept.index)))
    )
      throw Error("corp_explanation:retained_plan");
  }
  if (
    "tieBreak" in receipt &&
    receipt.tieBreak?.method === "same_hq_preparation"
  ) {
    const actual =
      prior &&
      admissible &&
      preparedHandTie(leading, prior);
    if (
      !actual ||
      JSON.stringify(actual) !== JSON.stringify(receipt.tieBreak) ||
      actual.selected !== leaders[0]
    )
      throw Error("corp_explanation:hand_tempo");
  }
  const fundedTurn =
    "tieBreak" in receipt && receipt.tieBreak?.method === "funded_turn"
      ? receipt.tieBreak
      : undefined;
  const contested =
    reason === "change" && !c.preStage2 && c.independentComparison &&
    leading.length > 1 && leading.every((r) => r.protected === false && r.contested);
  if (fundedTurn || contested) {
    const expected =
      prior && admissible && c.independentComparison && !c.block && !c.hqTransfer
        ? fundedTurnTie(leading, prior, c, c.preStage2, admissible.provedImprovement)
        : undefined;
    if (
      !expected ||
      JSON.stringify(fundedTurn) !== JSON.stringify(expected) ||
      expected.selected !== leaders[0]
    )
      throw Error("corp_explanation:funded_turn");
    if (expected.installRisk) {
      const selected = leading.find((r) => r.index === expected.selected)!;
      const review = reviewPlanSwitch(selected, prior!, rows!, comparison!);
      if (
        review.reason !== "change" ||
        (reason === "change" && c.selected !== selected.index) ||
        JSON.stringify(review.risk) !== JSON.stringify("risk" in receipt ? receipt.risk : undefined)
      )
        throw Error("corp_explanation:agenda_risk");
    }
  }
  if ("tieBreak" in receipt && receipt.tieBreak?.method === "trash_effort") {
    const expected =
      prior && admissible && c.independentComparison && !c.block
        ? placementTie(leading, prior, rows!, c, c.preStage2)
        : undefined;
    if (
      !expected ||
      JSON.stringify(receipt.tieBreak) !== JSON.stringify(expected) ||
      expected.selected !== c.selected ||
      rows?.some(
        (row) =>
          row.placement &&
          row.placement.action !== c.bindings[row.index]?.action,
      )
    )
      throw Error("corp_explanation:trash_effort");
  }
  const followUp =
    "tieBreak" in receipt && receipt.tieBreak?.method === "funded_rd_followup"
      ? receipt.tieBreak
      : undefined;
  const expectedFollowUp =
    prior && admissible && c.independentComparison && !c.block
      ? fundedRdTie(leading)
      : undefined;
  if (
    JSON.stringify(followUp) !== JSON.stringify(expectedFollowUp) ||
    (followUp && (leaders.length !== 1 || leaders[0] !== followUp.selected))
  )
    throw Error("corp_explanation:funded_rd_tie");
  const prepared =
    "tieBreak" in receipt &&
    receipt.tieBreak?.method === "prepared_fort_deadline"
      ? receipt.tieBreak
      : undefined;
  const expectedPrepared =
    prior && admissible && c.actionReviews && !c.block
      ? preparedFortTie(leading, prior)
      : undefined;
  // A copied tie receipt alone cannot certify the arithmetic of its row.
  const invalidWindow = rows?.some((row) => {
    const p = row.preparation;
    if (p?.status !== "known") return false;
    const outlook = c.options[row.index]?.outlook;
    const deadlines = preparedAgendaDeadlines(p);
    return (
      !outlook ||
      outlook.after.cash !== p.cash ||
      outlook.steps[0]?.type !== "install_card" ||
      p.hqRez + p.rdRez + p.siteRez !== p.jointRez ||
      (Object.keys(deadlines) as (keyof typeof deadlines)[]).some(
        (k) => deadlines[k] !== p[k],
      )
    );
  });
  if (
    invalidWindow ||
    JSON.stringify(prepared) !== JSON.stringify(expectedPrepared)
  )
    throw Error("corp_explanation:prepared_fort_tie");
  const scoreTie =
    "tieBreak" in receipt && receipt.tieBreak?.method === "prepare_score_rez"
      ? receipt.tieBreak
      : undefined;
  if (
    scoreTie &&
    (!prior ||
      !admissible ||
      !c.independentComparison ||
      leaders.length !== 1 ||
      leaders[0] !== scoreTie.selected ||
      JSON.stringify(scoreTie) !==
        JSON.stringify(
          scoreRezTie(leading, prior),
        ))
  )
    throw Error("corp_explanation:score_rez_tie");
  const expectedEconomic =
    rows &&
    prior &&
    "searchCoverage" in receipt &&
    receipt.searchCoverage &&
    !("tieBreak" in receipt && receipt.tieBreak) &&
    top.length > 1
      ? compareEconomicTie(leading, prior)
      : undefined;
  if (JSON.stringify(economicTie) !== JSON.stringify(expectedEconomic))
    throw Error("corp_explanation:economic_tie");
  if (
    economicTie &&
    (leaders.length !== 1 ||
      leaders[0] !== economicTie.selected ||
      !top.includes(economicTie.selected))
  )
    throw Error("corp_explanation:economic_tie");
  return { rows, leaders, reason, top, decided, partial, economicTie };
}

// A plan competition has its own receipt. A missing full vector can mean
// a partial decision, a tie, a veto, or a wholly open comparison.
export function explainPlanCompetition(
  batch: ComparisonBatch,
  w: Frame,
  c: Receipt,
) {
  const mode = w.observation?.procedure;
  const receipt = c.competition;
  const records =
    batch.planExecutions?.filter((x) => x.index === w.index) ?? [];
  if (!receipt) {
    if (
      records.length ||
      (mode === "plan_competition" && !c.block) ||
      (mode &&
        (c.values ||
          w.observation?.scoring ||
          (c.selected !== c.reference && !provesRdPriorityChange(c))))
    )
      throw Error("corp_explanation:missing_competition");
    return null;
  }
  if (
    mode !== "plan_competition" ||
    w.observation?.scoring ||
    c.paths?.measured ||
    c.measuredTrial ||
    c.agendaAfterIce ||
    (usesIndependentExecution(c) && c.reference !== c.selected &&
      (!w.comparison || !w.domain ||
        !matchesIndependentExecution(c, w.comparison.winner, w.domain.legalIce))) ||
    c.bindings.some(
      (binding, i) =>
        !w.observation!.legal.some(
          (a) =>
            a.action === binding.action &&
            a.type === c.options[i]!.forecast.steps[0]?.use &&
            (a.type !== "install_card" ||
              matchesInstallation(w, binding, c.options[i]!, a)),
        ),
    )
  )
    throw Error("corp_explanation:competition_binding");
  const { rows, leaders, reason, top, decided, partial, economicTie } =
    validateCompetitionPriceReceipt(c);
  const tie = "tieBreak" in receipt ? receipt.tieBreak : undefined;
  if (
    JSON.stringify(tie?.linearLeaders ?? (economicTie ? top : leaders)) !==
      JSON.stringify(top) ||
    (tie &&
      ((top.length < 2 && tie.method !== "retained_plan") ||
        !top.includes(tie.selected) ||
        leaders.length !== 1 ||
        leaders[0] !== tie.selected)) ||
    records.length !== Number(decided) ||
    !!w.observation?.plannedFollowUps !== decided ||
    (rows === null
      ? leaders.length || decided || reason === "tie"
      : !leaders.length ||
        (reason !== "conditional_reference" &&
          reason !== "conditional_draw" &&
          (reason === "tie") !== leaders.length > 1)) ||
    (reason === "change"
      ? c.selected === c.reference || c.selected !== leaders[0]
      : reason !== "conditional_draw" && c.selected !== c.reference) ||
    (reason === "reference" && c.reference !== leaders[0])
  )
    throw Error("corp_explanation:competition_selection");
  checkPaths(c, w.observation!);
  return {
    ...receipt,
    scope: !rows
      ? ("open" as const)
      : partial || rows.length < c.options.length
        ? ("partial" as const)
        : ("complete" as const),
    execution: records[0] ? executionOf(batch, c, records[0]) : null,
  };
}
