import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import type { CorpStrategicInput } from "../plans/corp-strategy-choice";
import { explainCorpStrategy } from "../plans/corp-strategy-evaluation";
import { explainCorpCredits } from "./corp-credit-follow-up";
import {
  compareReserveCharges,
  compareSearchEndings,
} from "./corp-reserve-comparison";

type Frame = CorpStrategyBatch["windows"][number];
type Receipt = NonNullable<
  NonNullable<Frame["domain"]>["search"]["strategicChoice"]
>;

// A diagnostic from the frozen alternatives after execution. Keep the
// original slots and the full context, including features that were
// computed in the presence of the open offers. No fresh search or tie rule.
export function compareMeasuredEndings(
  input: CorpStrategicInput,
  reference: number,
) {
  const group = input.alternatives;
  if (!input.portfolio || !group.some((o) => o.outlook)) return null;
  if (!group[reference] || group.some((o) => !o.outlook))
    throw Error("corp_explanation:missing_outlook");
  const measured = group.flatMap(({ outlook: p }, index) =>
    p!.stop === "game_over" || (p!.stop === "turn_complete" && p!.after.attack)
      ? [index]
      : [],
  );
  if (measured.length < 2 || measured.length === group.length) return null;
  const subset = measured.map((i) => group[i]!);
  const first = subset[0]!.outlook!;
  const excluded = group.flatMap((_, i) => (measured.includes(i) ? [] : [i]));
  const metadata = {
    measured,
    excluded,
    referenceCovered: measured.includes(reference),
  };
  const stopped = (reason: string) => ({ ...metadata, reason, scores: null });
  if (group.some((o) => o.outlook!.limited)) return stopped("budget");
  if (subset.some((o) => o.outlook!.stop === "game_over"))
    return stopped("terminal_in_subset");
  if (subset.some((o) => o.outlook!.after.free < 0))
    return stopped("reserve_gap");
  if (
    group.some(
      ({ outlook: p }) =>
        p!.goalPressure !== first.goalPressure ||
        p!.earlyDefense !== first.earlyDefense ||
        JSON.stringify(p!.before) !== JSON.stringify(first.before),
    )
  )
    throw Error("corp_explanation:inconsistent_context");
  if (subset.some((o) => o.outlook!.after.window !== "measured"))
    throw Error("corp_explanation:inconsistent_horizon");
  const scores = explainCorpStrategy({ ...input, alternatives: subset }).map(
    ({ value, components }, i) => {
      if (
        !Number.isFinite(value) ||
        Object.values(components).reduce((a, b) => a + b, 0) !== value
      )
        throw Error("corp_explanation:subset_total");
      return { option: measured[i]!, value, components };
    },
  );
  const high = Math.max(...scores.map((s) => s.value));
  const low = Math.min(...scores.map((s) => s.value));
  const base = scores.find((s) => s.option === reference);
  return {
    ...metadata,
    reason: null,
    scores,
    spread: high - low,
    referenceGap: base ? high - base.value : null,
    leaders: scores.filter((s) => s.value === high).map((s) => s.option),
  };
}

type Preview = NonNullable<Frame["observation"]>["previews"][number];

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
  const slots = [
    ...paths.original.map((outlook, option) => ({
      option,
      outlook,
      followUps: previews
        .filter((p) => p.option === option && p.preferred)
        .at(-1)?.followUps,
    })),
    ...paths.extra,
  ];
  const alternatives = slots.map(({ option, outlook, followUps }, i) => {
    const binding = c.bindings[option];
    const card = binding?.fundedCard;
    if (
      !binding ||
      !followUps ||
      !Number.isFinite(paths.scores[i]) ||
      outlook.stop !== "turn_complete" ||
      outlook.limited ||
      outlook.after.window !== "measured" ||
      outlook.after.free < 0 ||
      !previews.some(
        (p) =>
          p.option === option &&
          p.stop === outlook.stop &&
          JSON.stringify(p.path) ===
            JSON.stringify(outlook.steps.map((s) => s.type)) &&
          JSON.stringify(p.followUps) === JSON.stringify(followUps) &&
          JSON.stringify(p.position?.after) === JSON.stringify(outlook.after),
      ) ||
      (i >= n &&
        (!card ||
          !followUps.some(
            (a, at) =>
              outlook.steps[at + 1]!.type === "install_card" &&
              a.source === card.copy &&
              a.server === binding.site,
          )))
    )
      throw Error("corp_explanation:path_binding");
    return { ...c.options[option]!, outlook };
  });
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
  const pathsScored = slots.map(({ option, outlook, followUps }, i) => ({
    option,
    slot: i,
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
  if (
    c.index !== w.index ||
    c.version !== w.before.stateVersion ||
    c.options.length !== c.bindings.length ||
    !c.options[c.reference] ||
    !c.options[c.selected] ||
    !!values !== !!scoring ||
    (values && (c.block || values.length !== c.options.length))
  )
    throw Error("corp_explanation:comparison_binding");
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
  const highest = values ? Math.max(...values) : null;
  const leaders = values?.flatMap((v, i) => (v === highest ? [i] : [])) ?? [];
  if (
    scoring &&
    (!leaders.includes(scoring.byValue) || !leaders.includes(scoring.afterTie))
  )
    throw Error("corp_explanation:leader_binding");
  const options = c.options.map((o, i) => {
    const binding = c.bindings[i]!;
    const base = deterministic?.[i];
    const actual = values?.[i];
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
  const expanded = explainComparedPaths(c, input, previews);
  return {
    block: c.block,
    evaluated: !!values,
    paths: expanded?.paths ?? null,
    reserve: expanded
      ? expanded.reserve
      : input && deterministic
        ? compareReserveCharges(input, deterministic)
        : null,
    open,
    measuredComparison:
      input && open.length ? compareMeasuredEndings(input, c.reference) : null,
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
      w.before.stateVersion !== applied.stateVersion ||
      !observation.legal.some(
        (a) => a.action === applied.actionId && a.type === applied.actionType,
      )
    )
      throw Error("corp_explanation:missing_or_stale_observation");
    for (const pair of observation.windowPairs) {
      if (
        pair.version !== observation.version ||
        !observation.legal.some(
          (a) => a.action === pair.action && a.type === "install_card",
        ) ||
        !Number.isSafeInteger(pair.reserve) ||
        pair.reserve < 0 ||
        [pair.wait, pair.install].some(
          (r) =>
            !Number.isSafeInteger(r.version) ||
            r.version < pair.version ||
            (r.knowledge === "known" &&
              (!Number.isFinite(r.exposure) ||
                r.exposure < 0 ||
                !Number.isSafeInteger(r.maximum) ||
                r.maximum < 0 ||
                !Number.isSafeInteger(r.rez) ||
                r.rez < 0)),
        )
      )
        throw Error("corp_explanation:agenda_window_binding");
    }
    const c = w.domain?.search.strategicChoice;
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
    if (w.domain && (!c || !observation.admission))
      throw Error("corp_explanation:missing_search");
    const decision = c ? explainOptions(batch, w, c) : null;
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
      w.kind === "plan" &&
      (applied.resolution.kind !== "plan" ||
        decision?.options[decision.selected]?.binding.action !==
          applied.actionId ||
        decision.options[decision.selected]!.binding.candidate !==
          applied.resolution.candidateId)
    )
      throw Error("corp_explanation:execution_binding");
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
    return {
      index: w.index,
      turn: applied.turnSerial,
      version: applied.stateVersion,
      kind: w.kind,
      credits: w.features.corpCredits,
      creditUse: credits.get(w.index) ?? null,
      clicks: w.features.clicks,
      observation,
      proposals,
      candidates,
      decision,
      defense: w.domain
        ? {
            band: w.domain.band,
            excluded: w.domain.exclusions,
            sites: w.domain.sites,
          }
        : null,
      score: w.domain?.discovered ?? [],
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
