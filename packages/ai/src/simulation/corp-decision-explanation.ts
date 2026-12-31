import {
  explainPlanCompetition,
  matchesPlanPreview,
} from "./corp-plan-comparison-explanation";
import { explainAgendaGaps, explainScoreRoutes } from "./corp-score-routes";
import {
  explainAgendaExposure,
  verifyAgendaOrigins,
} from "./corp-agenda-exposure";
import { matchesExecutedHead } from "./corp-ice-competition";
import {
  explainIncome,
  explainIncomeChecks,
  explainInvestments,
} from "./corp-economy-routes";
import { explainIceRoutes } from "./corp-ice-routes";
import { explainIceDestination } from "./corp-ice-destination-explanation";
import { compareCorpFirstClick } from "./corp-first-click-comparison";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import type { CorpStrategicInput } from "../plans/corp-strategy-choice";
import { explainCorpStrategy } from "../plans/corp-strategy-evaluation";
import {
  compareMeasuredEndings,
  measuredTrial,
} from "../plans/corp-measured-choice";
import { explainCorpCredits } from "./corp-credit-follow-up";
import { explainPriorities } from "./corp-priority-explanation";
import { explainProtectionDraws } from "./corp-protection-draw";
import { explainSearchCoverage } from "./corp-search-coverage";
import {
  compareKnownLinearEndings,
  inspectLinearEndings,
} from "./corp-linear-comparison";
import { compareLinearSearch } from "./corp-linear-search";
import {
  compareReserveCharges,
  compareSearchEndings,
} from "./corp-reserve-comparison";

type Frame = CorpStrategyBatch["windows"][number];
type Receipt = NonNullable<
  NonNullable<Frame["domain"]>["search"]["strategicChoice"]
>;

type Preview = NonNullable<Frame["observation"]>["previews"][number];

function explainAgendaAfterIce(
  c: Receipt,
  observation: NonNullable<Frame["observation"]>,
) {
  const projects = c.agendaAfterIce!;
  if (
    !c.values ||
    c.paths ||
    !projects.length ||
    new Set(projects.map((p) => p.option)).size !== projects.length
  )
    throw Error("corp_explanation:agenda_after_ice_receipt");
  return projects.map((row) => {
    const o = c.options[row.option];
    const binding = c.bindings[row.option];
    const action = observation.legal.find((a) => a.action === binding?.action);
    const siblings = observation.previews.filter(
      (p) => p.option === row.option,
    );
    const branch = siblings.filter(
      (p) =>
        p.path[0] === "install_card" &&
        p.path[1] === "install_card" &&
        p.followUps[0]?.source === row.agenda &&
        p.followUps[0].server === row.fort,
    );
    const direct = branch.filter((p) => p.path.length === 2);
    const first = direct[0];
    const winner = siblings.filter((p) => p.preferred).at(-1);
    const refused =
      row.reason !== "not_projected" &&
      row.reason !== "already_ranked" &&
      !row.extra;
    if (
      !binding ||
      !row.need ||
      binding.need !== row.need ||
      binding.site !== row.requested ||
      action?.type !== "install_card" ||
      action.card !== row.iceTitle ||
      action.site !== row.requested ||
      !row.fort ||
      !row.title ||
      (row.requested !== "new_remote" && row.requested !== row.fort) ||
      !row.ice ||
      !row.agenda ||
      row.ice === row.agenda ||
      o?.role !== "score" ||
      o.provider !== "defense" ||
      o.defense?.kind !== row.kind ||
      o.score?.points !== row.points ||
      !!o.score?.afterDefense !== row.quoted ||
      o.outlook?.steps[0]?.type !== "install_card" ||
      row.extra !== (row.reason === null) ||
      direct.length !== Number(row.reason !== "not_projected") ||
      (row.reason === "not_projected" && branch.length > 0) ||
      (refused &&
        (first?.stop !== row.reason ||
          first?.value !== null ||
          !o.outlook.review?.refused.some(
            (r) =>
              r.type === "install_card" &&
              r.depth === 2 &&
              r.provider === "score" &&
              r.reason === row.reason,
          ))) ||
      (row.extra &&
        (first?.stop === "no_continuation_rank" ||
          (first?.stop === "budget" && !o.outlook.limited)))
    )
      throw Error("corp_explanation:agenda_after_ice_binding");
    const measured = branch.filter(
      (p) => p.stop === "turn_complete" && !!p.position?.after.attack,
    );
    return {
      ...row,
      stop: first?.stop ?? null,
      measured: measured.length,
      retained: !!winner && branch.includes(winner),
      limited: o.outlook.limited,
    };
  });
}

// The preview selects one continuation per offer before the common
// evaluator runs. Compare siblings of that offer only. A preview marked
// preferred may have been superseded later in the same search.
function explainInstallation(
  previews: Preview[],
  binding: Receipt["bindings"][number],
  limited: boolean,
) {
  const card = binding.fundedCard;
  if (!card || !binding.site) return null;
  const winner = previews.filter((p) => p.preferred).at(-1);
  const measured = (p: Preview) =>
    p.stop === "turn_complete" &&
    p.position?.after.window === "measured" &&
    p.position.after.free >= 0;
  const attempts = previews.flatMap((p) => {
    const at = p.followUps.findIndex(
      (u, i) =>
        p.path[i + 1] === "install_card" &&
        u.source === card.copy &&
        u.server === binding.site,
    );
    if (at === -1) return [];
    const direct = at === p.followUps.length - 1;
    if (!direct && !measured(p)) return [];
    const comparable = !limited && winner && measured(winner) && measured(p);
    const gap = comparable ? winner.value! - p.value! : null;
    if (gap !== null && gap < 0) throw Error("corp_explanation:preview_order");
    const changes = comparable
      ? Object.entries(winner.position!.contributions).flatMap(
          ([name, value]) => {
            const other = p.position!.contributions;
            const difference = value - other[name as keyof typeof other];
            return difference ? [{ name, difference }] : [];
          },
        )
      : null;
    if (changes && changes.reduce((n, d) => n + d.difference, 0) !== gap)
      throw Error("corp_explanation:preview_gap");
    return [
      {
        installStep: at + 2,
        path: p.path,
        stop: p.stop,
        value: p.value,
        retained: p === winner,
        gap,
        changes,
      },
    ];
  });
  return {
    attempts,
    retained: winner?.path ?? null,
    retainedValue: winner?.value ?? null,
    limited,
  };
}

function explainComparedPaths(
  c: Receipt,
  input: CorpStrategicInput | null,
  previews: Preview[],
) {
  const paths = c.paths;
  if (!paths) return null;
  const n = c.options.length;
  if (
    !input ||
    !c.values ||
    n !== paths.original.length ||
    n !== paths.selected.length ||
    paths.scores.length !== n + paths.extra.length
  )
    throw Error("corp_explanation:path_count");
  const visits = new Set<number>();
  const original = paths.original.map((_, option) =>
    previews.map((p) => p.option === option && p.preferred).lastIndexOf(true),
  );
  const slots = [
    ...paths.original.map((outlook, option) => ({
      option,
      outlook,
      followUps: previews[original[option]!]?.followUps,
    })),
    ...paths.extra,
  ];
  const alternatives = slots.map(({ option, outlook, followUps }, i) => {
    const binding = c.bindings[option];
    const card = binding?.fundedCard;
    const visit = previews.findIndex(
      (p, j) =>
        !visits.has(j) &&
        (i >= n || original[i] === j) &&
        !!followUps &&
        matchesPlanPreview(p, option, outlook, followUps),
    );
    if (
      !binding ||
      !followUps ||
      !Number.isFinite(paths.scores[i]) ||
      outlook.stop !== "turn_complete" ||
      outlook.limited ||
      outlook.after.window !== "measured" ||
      (paths.measured ? !outlook.after.attack : outlook.after.free < 0) ||
      visit < 0 ||
      (!paths.measured &&
        i >= n &&
        (!card ||
          !followUps.some(
            (a, at) =>
              outlook.steps[at + 1]!.type === "install_card" &&
              a.source === card.copy &&
              a.server === binding.site,
          )))
    )
      throw Error("corp_explanation:path_binding");
    visits.add(visit);
    return { ...c.options[option]!, outlook };
  });
  if (
    paths.measured &&
    previews.some(
      (p, i) =>
        p.stop === "game_over" ||
        (p.stop === "turn_complete" &&
          p.position?.after.attack &&
          !visits.has(i)),
    )
  )
    throw Error("corp_explanation:unpriced_path");
  const expected = c.options.map((_, i) => i);
  slots.forEach(({ option }, i) => {
    if (paths.scores[i]! > paths.scores[expected[option]!]!)
      expected[option] = i;
  });
  for (const [option, i] of expected.entries()) {
    if (
      paths.selected[option] !== i ||
      c.values[option] !== paths.scores[i] ||
      JSON.stringify(c.options[option]!.outlook) !==
        JSON.stringify(slots[i]!.outlook)
    )
      throw Error("corp_explanation:path_selection");
  }
  const complete = { ...input, alternatives };
  const scores = explainCorpStrategy(complete);
  const indices = [...visits];
  const pathsScored = slots.map(({ option, outlook, followUps }, i) => ({
    option,
    slot: i,
    preview: indices[i]!,
    additional: i >= n,
    path: outlook.steps.map((s) => s.type),
    followUps: followUps!,
    value: paths.scores[i]!,
    contributions: scores[i]!.components,
    adjustment: paths.scores[i]! - scores[i]!.value,
    retained: paths.selected[option] === i,
    selected: c.selected === option && paths.selected[option] === i,
  }));
  return {
    paths: pathsScored,
    fixed: paths.measured
      ? { ...input, alternatives: alternatives.slice(0, n) }
      : null,
    reserve: compareReserveCharges(complete, scores),
  };
}

function explainOptions(batch: CorpStrategyBatch, w: Frame, c: Receipt) {
  const scoring = w.observation?.scoring;
  const previews = w.observation!.previews;
  for (const p of previews) {
    if (
      !c.options[p.option] ||
      p.followUps.length + 1 !== p.path.length ||
      (p.value === null
        ? p.position || p.preferred
        : !p.position ||
          !Number.isFinite(p.value) ||
          Object.values(p.position.contributions).reduce((a, b) => a + b, 0) !==
            p.value)
    )
      throw Error("corp_explanation:preview_binding");
  }
  const values = c.values;
  const search = w.observation?.search;
  if (
    c.index !== w.index ||
    c.version !== w.before.stateVersion ||
    c.options.length !== c.bindings.length ||
    !!search !== !!c.commandGroups ||
    search?.groups.some(
      (group, i) =>
        group.action !== c.bindings[i]?.action ||
        group.command !== c.commandGroups?.[i],
    ) ||
    !c.options[c.reference] ||
    !c.options[c.selected] ||
    (!c.competition && !!values !== !!scoring) ||
    (values && (c.block || values.length !== c.options.length))
  )
    throw Error("corp_explanation:comparison_binding");
  const competition = explainPlanCompetition(batch, w, c);
  // A partial price can refer to an early endpoint. Its snapshot predates
  // subsequent visits, whose counters belong to the entire search.
  const searchCoverage =
    c.competition && "searchCoverage" in c.competition
      ? c.competition.searchCoverage
      : undefined;
  // Use only the same frozen pre-choice facts and the recorded offers. Never
  // call the configured evaluator twice or reconstruct from the full state.
  const { active, phase, decisions, reserve } = w.intent;
  const input: CorpStrategicInput | null = scoring
    ? {
        schema: "corp-strategy-options-v2",
        ...(scoring.portfolio ? { portfolio: true as const } : {}),
        context: {
          deck: batch.offerDeck,
          position: w.features,
          tools: w.hand,
          pointsToWin: batch.study.source.agendaPointsToWin,
          intent: { active, phase, decisions, reserve },
        },
        alternatives: c.options,
      }
    : null;
  const deterministic = input ? explainCorpStrategy(input) : null;
  const firstClick = input?.alternatives.some((o) => o.firstClick)
    ? compareCorpFirstClick(input)
    : undefined;
  const open = c.options.flatMap((o, i) => {
    const outlook = o.outlook;
    if (
      !outlook ||
      outlook.stop === "game_over" ||
      (outlook.stop === "turn_complete" && outlook.after.attack)
    )
      return [];
    return [
      {
        option: i,
        reason:
          outlook.stop === "turn_complete"
            ? outlook.after.window
            : outlook.stop,
      },
    ];
  });
  const prices = competition?.rows;
  const highest = prices
    ? Math.max(...prices.map((p) => p.total))
    : values
      ? Math.max(...values)
      : null;
  const leaders =
    competition?.leaders ??
    values?.flatMap((v, i) => (v === highest ? [i] : [])) ??
    [];
  if (
    scoring &&
    (!leaders.includes(scoring.byValue) || !leaders.includes(scoring.afterTie))
  )
    throw Error("corp_explanation:leader_binding");
  const options = c.options.map((o, i) => {
    const binding = c.bindings[i]!;
    const base = deterministic?.[i];
    const actual = competition
      ? prices?.find((p) => p.index === i)?.total
      : values?.[i];
    if (
      base &&
      (Object.values(base.components).reduce((a, b) => a + b, 0) !==
        base.value ||
        !Number.isFinite(actual))
    )
      throw Error("corp_explanation:score_total");
    const outlook = o.outlook;
    const root = c.paths ? c.paths.original[i] : outlook;
    const siblings = previews.filter((p) => p.option === i);
    const contributions = base && !open.length ? base.components : null;
    return {
      index: i,
      binding,
      goal: o.role,
      provider: o.provider,
      command: o.forecast.steps[0]!.use,
      cost: o.immediate,
      funding: o.funding,
      continuations:
        input && root ? compareSearchEndings(input, root, siblings) : null,
      installation:
        outlook && o.forecast.steps[0]!.use === "gain_credit"
          ? explainInstallation(siblings, binding, outlook.limited)
          : null,
      projected: outlook?.steps ?? null,
      stop: outlook?.stop ?? null,
      limited: outlook?.limited ?? null,
      before: outlook?.before ?? null,
      after: outlook?.after ?? null,
      income: outlook?.income ?? null,
      review: outlook?.review ?? null,
      contributions,
      deterministic: base?.value ?? null,
      adjustment: actual !== undefined && base ? actual - base.value : null,
      value: actual ?? null,
      behind:
        highest !== null && actual !== undefined ? highest - actual : null,
      // Selection in a free comparison is independent of price knowledge.
      // An earlier admission and the applied command have their own receipts.
      ...(w.observation?.procedure && !c.block
        ? { category: i === c.selected ? null : ("not_chosen" as const) }
        : {}),
      selected: i === c.selected,
    };
  });
  const reference = options[c.reference]!;
  const selected = options[c.selected]!;
  const changes =
    selected.contributions && reference.contributions
      ? Object.entries(selected.contributions)
          .map(([name, value]) => {
            const previous = Object.entries(reference.contributions!).find(
              ([k]) => k === name,
            );
            if (!previous) throw Error("corp_explanation:component_binding");
            return { name, delta: value - previous[1] };
          })
          .filter((c) => c.delta !== 0)
      : [];
  const expanded = competition
    ? null
    : explainComparedPaths(c, input, previews);
  const linear =
    input && (!expanded || expanded.fixed) ? inspectLinearEndings(input) : null;
  const original = expanded?.fixed && inspectLinearEndings(expanded.fixed);
  const measuredComparison =
    input && open.length ? compareMeasuredEndings(input, c.reference) : null;
  // The head quote is available even at an information boundary. Only
  // a successful first projection can supply the post-action balances.
  const immediate =
    open.length && input?.portfolio
      ? c.options.map((o, option) => {
          const quote = o.immediate;
          const head = o.forecast.steps[0]!;
          const step = o.outlook?.steps[0];
          if (
            head.clicks !== quote.clicks ||
            head.credits !== quote.credits ||
            (step &&
              (step.type !== head.use ||
                step.clicks !== quote.clicks ||
                step.credits !== quote.credits))
          )
            throw Error("corp_explanation:head_quote");
          return {
            option,
            command: head.use,
            quote,
            after: step
              ? { credits: step.cashAfter, clicks: step.clicksAfter }
              : null,
          };
        })
      : null;
  if (c.measuredTrial) {
    if (!input || !scoring || !values || c.paths)
      throw Error("corp_explanation:missing_measured_comparison");
    // Outside a mixed group an ordinary continuation can still win after
    // the tie check. Inside it, the full comparison must have abstained.
    const expected = measuredTrial(
      measuredComparison,
      c.reference,
      measuredComparison ? scoring.afterTie : c.selected,
      values,
      c.bindings.map((b) => b.action),
      scoring.continuation !== undefined,
    );
    if (
      expected.reason !== c.measuredTrial.reason ||
      expected.target !== c.measuredTrial.target ||
      expected.from !== c.measuredTrial.from ||
      c.selected !== (expected.target ?? expected.from)
    )
      throw Error("corp_explanation:measured_trial_binding");
  }
  return {
    block: c.block,
    evaluated: !!values || !!prices,
    ...(c.protectedFortPrices
      ? { protectedFortPrices: c.protectedFortPrices }
      : {}),
    ...(competition ? { competition } : {}),
    ...(firstClick ? { firstClick } : {}),
    ...(c.agendaAfterIce
      ? { agendaAfterIce: explainAgendaAfterIce(c, w.observation!) }
      : {}),
    paths: expanded?.paths ?? null,
    coverage: explainSearchCoverage(
      w.observation!,
      searchCoverage
        ? searchCoverage.map((r) => ({ nodes: r.visits, limited: !r.complete }))
        : c.paths?.original ?? c.options.map((o) => o.outlook),
      !!searchCoverage && !search,
    ),
    linear:
      linear && input
        ? {
            ...linear,
            known: measuredComparison?.scores
              ? compareKnownLinearEndings(
                  input.context.pointsToWin,
                  input.alternatives,
                  measuredComparison.measured,
                )
              : null,
            search: compareLinearSearch(
              expanded?.fixed ?? input,
              previews,
              original?.basic ?? linear.basic,
            ),
          }
        : null,
    reserve: expanded
      ? expanded.reserve
      : input && deterministic
        ? compareReserveCharges(input, deterministic)
        : null,
    open,
    immediate,
    measuredComparison,
    ...(c.measuredTrial ? { measuredTrial: c.measuredTrial } : {}),
    leaders,
    reference: c.reference,
    byValue: scoring?.byValue ?? null,
    afterTie: scoring?.afterTie ?? null,
    ties: scoring?.ties ?? [],
    continuation: scoring?.continuation ?? null,
    selected: c.selected,
    origins: c.origins,
    options,
    changes,
    rejected: c.rejected,
  };
}

// Read the confirmed private batch after execution. Neither the decision
// trace nor any later step is passed back into the planner or the scorer.
export function explainCorpDecisions(batch: CorpStrategyBatch) {
  if (batch.windows.length !== batch.study.agendaWindows.length)
    throw Error("corp_explanation:window_count");
  const credits = explainCorpCredits(batch);
  return batch.windows.map((w, k) => {
    const observation = w.observation;
    const applied = batch.study.agendaWindows[k]!;
    if (
      !observation ||
      observation.index !== w.index ||
      applied.actionIndex !== w.index ||
      observation.version !== applied.stateVersion ||
      (observation.hand && observation.hand.version !== observation.version) ||
      w.before.stateVersion !== applied.stateVersion ||
      !observation.legal.some(
        (a) => a.action === applied.actionId && a.type === applied.actionType,
      )
    )
      throw Error("corp_explanation:missing_or_stale_observation");
    const agendaExposure = explainAgendaExposure(observation);
    verifyAgendaOrigins(
      observation,
      w.domain?.discovered ?? [],
      w.domain?.reconciled ?? [],
    );
    const c = w.domain?.search.strategicChoice;
    const validateSites = (
      scope: typeof observation.waitWindow,
      steps: number,
    ) => {
      if (!scope) return;
      const gap = scope.version - observation.version - steps;
      if (
        scope.from !== observation.version ||
        !Number.isSafeInteger(gap) ||
        gap < 0 ||
        gap > 2 ||
        new Set(scope.sites.map((a) => a.source)).size !== scope.sites.length ||
        scope.sites.some(
          (a) =>
            a.firstMarker !==
              (a.markers > 0 && (!a.prior || a.prior.markers === 0)) ||
            (scope.unresolved !== null && a.access !== null) ||
            (a.access !== null &&
              (a.access.numerator < 0 ||
                a.access.denominator <= 0 ||
                a.access.numerator > a.access.denominator)),
        )
      )
        throw Error("corp_explanation:agenda_site_binding");
    };
    validateSites(observation.waitWindow, 1);
    for (const p of observation.previews) {
      const scope = p.position?.agendaWindow;
      validateSites(scope, p.path.length);
      if (p.position?.after.attack && (!scope || scope.unresolved !== null))
        throw Error("corp_explanation:missing_agenda_window");
    }
    for (const x of observation.projectedIce) {
      const { quote, option, path, followUps } = x;
      const target = followUps.at(-1);
      if (
        !c?.options[option] ||
        path.length !== followUps.length + 1 ||
        quote.index !== w.index + followUps.length ||
        quote.version !== observation.version + followUps.length ||
        path.at(-1) !== "install_card" ||
        !target ||
        target.source !== quote.source ||
        target.server !== quote.site ||
        !observation.previews.some(
          (p) =>
            p.option === option &&
            JSON.stringify(path) === JSON.stringify(p.path) &&
            JSON.stringify(followUps) === JSON.stringify(p.followUps),
        )
      )
        throw Error("corp_explanation:projected_ice_binding");
    }
    const request = observation.requestedIce;
    if (
      request &&
      (request.index !== w.index ||
        request.version !== observation.version ||
        request.credits !== w.features.corpCredits ||
        request.clicks !== w.features.clicks ||
        !batch.positionReviews?.some(
          (r) =>
            r.index === w.index &&
            r.source === request.source &&
            r.target === request.site &&
            r.installation?.action === request.action,
        ))
    )
      throw Error("corp_explanation:requested_ice_binding");
    const iceDestination = explainIceDestination(batch, k);
    const iceTrial =
      observation.procedure === "ice_destination" ||
      observation.procedure === "ice_priority";
    if (w.domain && ((!c && !iceTrial) || !observation.admission))
      throw Error("corp_explanation:missing_search");
    const decision = c ? explainOptions(batch, w, c) : null;
    // Confirm the chosen step before attributing it to a scoring project.
    if (
      !iceTrial &&
      (w.kind === "plan" || decision?.competition) &&
      (applied.resolution.kind !== "plan" ||
        (decision?.competition &&
          (decision.options[decision.selected]?.binding.plan !==
            applied.resolution.planId ||
            !w.comparison ||
            !matchesExecutedHead(w.comparison.winner, applied) ||
            w.comparison.winner.rootPlan !==
              decision.options[decision.selected]?.binding.root)) ||
        decision?.options[decision.selected]?.binding.action !==
          applied.actionId ||
        decision.options[decision.selected]!.binding.candidate !==
          applied.resolution.candidateId)
    )
      throw Error("corp_explanation:execution_binding");
    const score = explainScoreRoutes(w, applied);
    const candidates = observation.heads.map((h) => {
      const option = decision?.options.find(
        (o) => o.binding.candidate === h.candidate,
      );
      const merged = observation.merged.find(
        (m) => m.candidate === h.candidate,
      );
      const rejected = c?.rejected.find((e) => e.candidate === h.candidate);
      return {
        ...h,
        score: score.link(h, option?.binding),
        option: option?.index ?? null,
        into: merged?.into ?? null,
        outcome:
          h.stage === "duplicate" || h.stage === "other_executor"
            ? h.stage
            : (merged?.reason ??
              rejected?.reason ??
              (option ? "presented" : "not_observed")),
      };
    });
    if (
      applied.selection === "direct" &&
      w.comparison?.winner.root === "corp.score_agenda" &&
      candidates.filter((h) => h.score?.executed).length !== 1
    )
      throw Error("corp_explanation:score_execution");
    const offers = w.planOffers;
    if (
      offers &&
      (offers.trace.length !== offers.offers.length ||
        offers.bindings.length !== offers.offers.length)
    )
      throw Error("corp_explanation:offer_binding");
    const proposals =
      offers?.offers.map((offer, i) => ({
        ...offers.trace[i]!,
        binding: offers.bindings[i]!,
        purpose: offer.purpose,
        beneficiary: offer.beneficiary,
        conditions: offer.conditions,
        budget: offer.budget,
        risk: offer.risk,
      })) ?? [];
    for (const p of proposals) {
      if (p.stage !== "score_discovery") {
        if (p.scoreOrigin !== undefined)
          throw Error("corp_explanation:unexpected_score_origin");
        continue;
      }
      const source =
        p.scoreOrigin === undefined
          ? undefined
          : w.domain?.discovered[p.scoreOrigin];
      const id = p.binding.actionId;
      const cost = p.budget.conversion;
      if (
        !source ||
        !cost ||
        p.purpose.module !== "corp.score_agenda" ||
        source.project !== p.binding.project ||
        source.agenda !== p.binding.agenda ||
        source.fort !== p.binding.fort ||
        source.phase !== p.purpose.milestone ||
        source.feasible !== p.purpose.feasible ||
        source.closeout !== p.purpose.closeout ||
        source.points !== p.purpose.points ||
        source.scoreCredits !== cost.credits ||
        source.advanceClicks !== cost.advanceClicks ||
        source.sameTurn?.credits !== cost.sameTurn?.credits ||
        source.sameTurn?.clicks !== cost.sameTurn?.clicks ||
        (id === null
          ? source.actions.length !== 0
          : !source.actions.includes(id))
      )
        throw Error("corp_explanation:score_origin");
    }
    return {
      index: w.index,
      turn: applied.turnSerial,
      version: applied.stateVersion,
      kind: w.kind,
      credits: w.features.corpCredits,
      priorities: explainPriorities(w, applied),
      protectionDraws: explainProtectionDraws(w),
      investments: explainInvestments(w, applied),
      income: explainIncome(w, applied),
      incomeChecks: explainIncomeChecks(w, applied),
      creditUse: credits.get(w.index) ?? null,
      clicks: w.features.clicks,
      agendaExposure,
      agendaGaps: explainAgendaGaps(w, observation),
      observation,
      proposals,
      candidates,
      decision,
      ...(iceDestination ? { iceDestination } : {}),
      defense: w.domain
        ? {
            ...explainIceRoutes(w, applied),
            band: w.domain.band,
            excluded: w.domain.exclusions,
            sites: w.domain.sites,
          }
        : null,
      score: w.domain?.discovered ?? [],
      scoreRoutes: score.routes,
      binding: w.domain?.binding ?? null,
      reviews:
        batch.positionReviews?.filter(
          (r) => r.index === w.index || r.origin === w.index,
        ) ?? [],
      execution: {
        selection: applied.selection,
        resolution: applied.resolution,
        action: applied.actionId,
        command: applied.actionType,
        hash: applied.stateHashAfter,
      },
    };
  });
}
export type CorpDecisionExplanation = ReturnType<
  typeof explainCorpDecisions
>[number];
