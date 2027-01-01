import { describe, expect, it } from "vitest";
import { explainIceRoutes } from "./corp-ice-routes";
import { raceValue } from "../plans/corp-position-value";
import {
  simulateAiGame,
  evaluateDeterministicCorpStrategy,
  explainCorpStrategy,
  explainCorpDecisions,
  type CorpStrategicInput,
  type CorpStrategyExperiment,
} from "../simulation";
import {
  compareMeasuredEndings,
  measuredTrial,
} from "../plans/corp-measured-choice";
import { compareReserveCharges } from "./corp-reserve-comparison";
import {
  deck,
  setup,
  run,
  followUp,
  receipts,
  measuredConfig,
} from "./corp-strategy-choice.test-support";

describe("Corp measured strategic comparison", () => {
  it("rejects conflicting and unreachable checks after ICE", () => {
    for (const patch of [
      { agendaAfterIceAt: NaN },
      { agendaAfterIceAt: 3, endingsAt: 3 },
      { agendaAfterIceAt: 3, measuredAt: 3 },
    ] as const)
      expect(() => run({ ...measuredConfig, ...patch })).toThrow(
        "corp_strategy:experiment_config",
      );
    expect(() => run({ ...measuredConfig, agendaAfterIceAt: 4 })).toThrow(
      "corp_agenda_followup:unavailable_choice",
    );
  });
  it(
    "binds every measured sibling to one original offer and keeps the held path on equal scores",
    { timeout: 120000 },
    () => {
      const initial = "1b06e82190c5d6523990756e8707fbd3";
      const endingsAt = 62;
      const decks = {
        corp: deck("standard_corp_chrome_rush_bureau"),
        runner: deck("standard_runner_inside_forgery_loop"),
      };
      const config = { ...measuredConfig, endingsAt };
      const probe = (experiment: CorpStrategyExperiment) =>
        run(experiment, initial, decks, endingsAt + 3, "hqFirst");
      const trial = probe(config);
      const calls = trial.choices.filter((c) => c.values);
      const call = calls.findIndex((c) => c.index === endingsAt);
      const choice = calls[call]!;
      expect(calls.filter((c) => c.paths)).toHaveLength(1);
      const w = explainCorpDecisions(trial.batch).find(
        (w) => w.index === endingsAt,
      )!;
      const paths = w.decision!.paths!;
      expect(choice.options).toHaveLength(2);
      expect(paths).toHaveLength(4);
      expect(new Set(paths.map((p) => p.preview)).size).toBe(paths.length);
      const extra = paths.find(
        (p) => p.additional && p.path[2] === "install_card",
      )!;
      expect(w.observation.previews[extra.preview]).toMatchObject({
        option: extra.option,
        followUps: extra.followUps,
        path: extra.path,
        stop: "turn_complete",
      });
      expect(choice.bindings[extra.option]!.fundedCard).toBeUndefined();
      const changed = (bonus: number) => {
        let current = 0;
        const result = probe({
          ...config,
          evaluate(input) {
            if (current++ !== call)
              return evaluateDeterministicCorpStrategy(input);
            expect(input.alternatives).toHaveLength(paths.length);
            expect(Object.isFrozen(input.alternatives)).toBe(true);
            for (const follow of extra.followUps)
              if (follow.source !== "basic_action")
                expect(JSON.stringify(input)).not.toContain(follow.source);
            return input.alternatives.map((_, i) =>
              i === extra.slot ? 10 + bonus : i === extra.option ? 10 : 0,
            );
          },
        });
        expect(result.game.actionSequence.slice(0, endingsAt)).toEqual(
          trial.game.actionSequence.slice(0, endingsAt),
        );
        const next = explainCorpDecisions(result.batch).find(
          (x) => x.index === endingsAt,
        )!;
        expect(next.observation.previews).toEqual(w.observation.previews);
        if (bonus > 0) {
          // A reviewed layer has to carry its own order, including when
          // ordinary discovery only offered protection at a different site.
          const layer = result.batch.windows.find((window) => {
            const domain = window.domain;
            if (
              window.index !== endingsAt + 2 ||
              domain?.band.placement?.basis !== "support"
            ) return false;
            const action = domain.band.placement.selected[0]!;
            return domain.resources.services.some(
              (s) => s.phase === "install_defense_support" &&
                domain.band.eligible.includes(s.id) && s.actions.includes(action),
            );
          });
          expect(layer).toBeDefined();
          const broken = structuredClone(layer!);
          const applied = result.batch.study.agendaWindows.find(
            (a) => a.actionIndex === broken.index,
          )!;
          const { band, resources } = broken.domain!;
          const action = band.placement!.selected[0]!;
          const service = resources.services.find(
            (s) => band.eligible.includes(s.id) && s.actions.includes(action),
          )!;
          expect(explainIceRoutes(broken, applied).routes.find(
            (row) => row.command.action === action,
          )).toMatchObject({
            command: { site: service.fort },
            orders: expect.arrayContaining([
              expect.objectContaining({ id: service.id, eligible: true, retained: true }),
            ]),
          });
          service.id = "unrelated_defense_order";
          expect(() => explainIceRoutes(broken, applied)).toThrow(
            "corp_explanation:ice_ranking",
          );
        }
        const selected = next.decision!.paths!.find((p) => p.selected)!;
        expect(selected.option).toBe(extra.option);
        expect(selected.additional).toBe(bonus > 0);
        expect(
          result.batch.positionReviews!.find((r) => r.origin === endingsAt),
        ).toMatchObject({
          index: endingsAt + 1,
          type: selected.path[1],
          source: selected.followUps[0]!.source,
          target: selected.followUps[0]!.server,
        });
        return next.execution;
      };
      const held = changed(0);
      expect(changed(1)).toMatchObject({
        action: held.action,
        hash: held.hash,
      });
      const fake = choice.paths!.extra[0]!.followUps[1]!;
      fake.source = "not_the_recipient";
      expect(() => explainCorpDecisions(trial.batch)).toThrow(
        "corp_explanation:path_binding",
      );
    },
  );
  it("rejects unavailable or conflicting end collections", () => {
    for (const endingsAt of [-1, 0.3, NaN, setup.maxActions])
      expect(() => run({ ...measuredConfig, endingsAt })).toThrow(
        "corp_strategy:experiment_config",
      );
    for (const patch of [
      { measuredAt: 3 },
      { actionIndex: 3 },
      { fundingPurposes: true },
    ] as const)
      expect(() => run({ ...measuredConfig, endingsAt: 3, ...patch })).toThrow(
        "corp_strategy:experiment_config",
      );
    const { planReview: _review, ...unchecked } = measuredConfig;
    expect(() => run({ ...unchecked, endingsAt: 3 })).toThrow(
      "corp_strategy:experiment_config",
    );
    expect(() => run({ ...measuredConfig, endingsAt: 4 })).toThrow(
      "corp_endings:unavailable_choice",
    );
  });
  it("binds a measured trial to one reachable evaluation in the full experiment", () => {
    for (const measuredAt of [
      -1,
      0.5,
      NaN,
      Number.MAX_SAFE_INTEGER + 1,
      setup.maxActions,
    ])
      expect(() => run({ ...measuredConfig, measuredAt })).toThrow(
        "corp_strategy:experiment_config",
      );
    for (const overrides of [
      { fundingPurposes: true },
      { actionIndex: 3 },
      { continuation: "observe" },
      { defenseVariants: undefined },
    ] as const)
      expect(() =>
        run({
          ...measuredConfig,
          measuredAt: 3,
          ...overrides,
        } as CorpStrategyExperiment),
      ).toThrow("corp_strategy:experiment_config");
    expect(() => run({ ...measuredConfig, measuredAt: 4 })).toThrow(
      "corp_measured:unavailable_choice",
    );
  });
  it(
    "switches only a strict measured leader at the exact index and confirms its original binding",
    { timeout: 120000 },
    () => {
      const index = 51;
      const decks = {
        corp: deck("standard_corp_chrome_rush_bureau"),
        runner: deck("standard_runner_blink_pressure_rig"),
      };
      const start = "corp-measured-trial-8";
      const control = run(measuredConfig, start, decks, index + 2);
      const trial = run(
        { ...measuredConfig, measuredAt: index },
        start,
        decks,
        index + 2,
      );
      const prefix = (r: typeof trial) =>
        r.game.actionSequence
          .slice(0, index)
          .map((s) => [s.selectedActionId, s.stateHashAfter]);
      expect(prefix(trial)).toEqual(prefix(control));
      const [old, changed] = [control, trial].map(
        (r) => explainCorpDecisions(r.batch).find((w) => w.index === index)!,
      );
      const c = control.choices.find((o) => o.index === index)!;
      const active = trial.choices.filter((o) => o.measuredTrial);
      expect(active).toHaveLength(1);
      const t = active[0]!;
      expect(t.index).toBe(index);
      expect(t.options).toEqual(c.options);
      expect(t.bindings).toEqual(c.bindings);
      expect(t.values).toEqual(c.values);
      expect(t.values!.every((s) => s === 0)).toBe(true);
      expect(c.selected).toBe(c.reference);
      expect(c.measuredTrial).toBeUndefined();
      expect(t.measuredTrial).toEqual({
        from: 2,
        target: 1,
        reason: "changed",
      });
      expect(t.selected).toBe(1);
      expect(changed!.decision!.open).toEqual(old!.decision!.open);
      const subset = changed!.decision!.measuredComparison!;
      expect(subset).toMatchObject({ leaders: [1], referenceGap: 8 });
      expect(subset).toEqual(old!.decision!.measuredComparison);
      expect(changed!.decision!.linear?.known).toEqual(
        old!.decision!.linear?.known,
      );
      expect(old!.decision!.linear?.basic.rows).toBeNull();
      const short = old!.decision!.immediate!;
      expect(short).toHaveLength(c.options.length);
      for (const [i, row] of short.entries()) {
        expect(row.quote).toEqual(c.options[i]!.immediate);
        const head = c.options[i]!.outlook!.steps[0];
        expect(row.after).toEqual(
          head ? { credits: head.cashAfter, clicks: head.clicksAfter } : null,
        );
      }
      const copy = structuredClone(control.batch);
      const tampered = copy.windows.find((w) => w.index === index)!.domain!
        .search.strategicChoice!.options[0]!.forecast.steps[0]!;
      Object.assign(tampered, { credits: tampered.credits + 1 });
      expect(() => explainCorpDecisions(copy)).toThrow(
        "corp_explanation:head_quote",
      );
      expect(old!.execution.command).toBe("install_card");
      expect(changed!.execution.command).toBe("gain_credit");
      expect(changed!.execution.action).toBe(c.bindings[1]!.action);
      expect(changed!.execution.hash).not.toBe(old!.execution.hash);
      expect(trial.batch.positionReviews?.some((r) => r.origin === index)).toBe(
        false,
      );
      const ids = t.bindings.map((b) => b.action);
      const decide = (s: typeof subset, actions = ids, pending = false) =>
        measuredTrial(s, 2, 2, t.values!, actions, pending);
      expect(decide(subset, ids, true).reason).toBe("pending_order");
      expect(
        decide(
          subset,
          ids.map(() => ids[2]!),
        ).reason,
      ).toBe("same_action");
      if (subset.reason !== null) throw Error("expected comparable subset");
      expect(decide({ ...subset, leaders: [1, 3] }).reason).toBe("tied_best");
      expect(decide({ ...subset, referenceGap: 0 }).reason).toBe(
        "reference_best",
      );
      expect(() => decide(subset, ids.slice(1))).toThrow(
        "corp_measured:unexpected_reference",
      );
      t.measuredTrial!.target = 0;
      expect(() => explainCorpDecisions(trial.batch)).toThrow(
        "corp_explanation:measured_trial_binding",
      );
    },
  );
  it(
    "reports only comparable measured endings without replacing an open incumbent",
    { timeout: 120000 },
    () => {
      const inputs: CorpStrategicInput[] = [];
      const trial = run(
        {
          ...measuredConfig,
          measuredAt: 58,
          evaluate(input) {
            inputs.push(input);
            return evaluateDeterministicCorpStrategy(input);
          },
        },
        "0758e85281489d6b8eab2dbb5d261d23",
        setup.deckSnapshots,
        59,
        "hqFirst",
      );
      const index = 58;
      const call = trial.choices
        .filter((c) => c.values)
        .findIndex((c) => c.index === index);
      expect(call).toBeGreaterThanOrEqual(0);
      const input = inputs[call]!;
      const untouched = structuredClone(input);
      const explanation = explainCorpDecisions(trial.batch);
      expect(inputs).toHaveLength(trial.choices.filter((c) => c.values).length);
      expect(input).toEqual(untouched);
      const w = explanation.find((x) => x.index === index)!;
      const d = w.decision!;
      const subset = d.measuredComparison!;
      expect(d.reserve).toBeNull();
      const firstPair = explanation.find((w) => w.index === 3)!.observation
        .windowPairs[0]!;
      expect(firstPair.wait).toMatchObject({
        knowledge: "unknown",
        reason: "wait_window:pending_resolution",
      });
      expect(firstPair.wait).not.toHaveProperty("exposure");
      expect(firstPair.install.knowledge).toBe("known");
      expect(d.open.map((o) => o.option)).toEqual([0, 2]);
      expect(d.measuredTrial).toEqual({
        from: 2,
        target: null,
        reason: "open_reference",
      });
      expect(d.reference).toBe(2);
      expect(d.selected).toBe(d.reference);
      expect(w.execution.action).toBe(d.options[d.selected]!.binding.action);
      expect(d.options.every((o) => o.value === 0 && !o.contributions)).toBe(
        true,
      );
      expect(subset).toMatchObject({
        measured: [1, 3, 4, 5],
        excluded: [0, 2],
        referenceCovered: false,
        referenceGap: null,
        reason: null,
      });
      const keep = subset.measured.map((i) => input.alternatives[i]!);
      const direct = evaluateDeterministicCorpStrategy({
        ...input,
        alternatives: keep,
      });
      expect(subset.scores!.map((s) => s.value)).toEqual(direct);
      expect(subset.scores!.map((s) => s.option)).toEqual(subset.measured);
      const reversed = [...input.alternatives].reverse();
      const reverse = compareMeasuredEndings(
        { ...input, alternatives: reversed },
        reversed.length - 1 - d.reference,
      )!;
      expect(reverse.scores!.map((s) => s.value).reverse()).toEqual(direct);
      const covered = compareMeasuredEndings(input, subset.measured[0]!)!;
      expect(covered).toMatchObject({
        referenceCovered: true,
        referenceGap: Math.max(...direct) - direct[0]!,
      });
      expect(
        compareMeasuredEndings({ ...input, alternatives: keep }, 0),
      ).toBeNull();
      const open = subset.excluded.map((i) => input.alternatives[i]!);
      expect(
        compareMeasuredEndings({ ...input, alternatives: open }, 0),
      ).toBeNull();
      expect(
        compareMeasuredEndings(
          { ...input, alternatives: [...open, keep[0]!] },
          0,
        ),
      ).toBeNull();
      const first = keep[0]!;
      const limited = {
        ...first,
        outlook: { ...first.outlook!, limited: true },
      };
      const cut = { ...input, alternatives: [limited, keep[1]!] };
      expect(compareReserveCharges(cut, explainCorpStrategy(cut))).toBeNull();
      // Algebra only. Hold two endings fixed and move the free balance
      // one credit above/below a common target, without playing a move.
      const fixed = {
        ...input,
        context: {
          ...input.context,
          intent: {
            ...input.context.intent,
            reserve: {
              kind: "credits",
              required: 5,
              available: 4,
              satisfied: false,
            },
          },
        },
        alternatives: [6, 3].map((free) => ({
          ...first,
          outlook: {
            ...first.outlook!,
            before: { ...first.outlook!.before, free: 4 },
            after: { ...first.outlook!.after, free },
          },
        })),
      };
      const scores = explainCorpStrategy(fixed);
      const charges = compareReserveCharges(fixed, scores)!;
      expect(charges.rows.map((r) => r.penalty)).toEqual([3, -3]);
      expect(charges.trials.map((t) => t.rate)).toEqual([3, 2, 1, 0]);
      expect(charges.trials.map((t) => t.values)).toEqual(
        [0, 1, 2, 3].map((n) => [scores[0]!.value - n, scores[1]!.value + n]),
      );
      expect(() => compareReserveCharges(fixed, scores.slice(1))).toThrow(
        "corp_reserve:missing_score_or_outlook",
      );
      scores[0]!.value++;
      expect(() => compareReserveCharges(fixed, scores)).toThrow(
        "corp_reserve:score_total",
      );
      expect(
        compareMeasuredEndings(
          { ...input, alternatives: [...open, limited, keep[1]!] },
          0,
        ),
      ).toMatchObject({ reason: "budget", scores: null });
      const { outlook, ...missing } = first;
      expect(outlook).toBeDefined();
      expect(() =>
        compareMeasuredEndings(
          { ...input, alternatives: [...open, missing] },
          0,
        ),
      ).toThrow("missing_outlook");
    },
  );
  it("compares additional funded ICE routes", { timeout: 120000 }, () => {
    const config = { ...receipts, earlyDefense: true } as const;
    const decks = {
      corp: deck("standard_corp_chrome_rush_bureau"),
      runner: deck("standard_runner_ice_destruction_runner"),
    };
    const gameSeed = "287f9f4687a0b3be5a4e734337bc889c";
    const index = 42;
    const baseline = run(config, gameSeed, decks, index + 2, "hqFunding");
    const trial = { ...config, defenseVariants: true } as const;
    const expanded = run(trial, gameSeed, decks, index + 2, "hqFunding");
    const before = baseline.choices.find((c) => c.index === index)!;
    const free = expanded.choices.filter((c) => c.values);
    const target = free.findIndex((c) => c.index === index);
    expect(target).toBeGreaterThanOrEqual(0);
    const choice = free[target]!;
    const slot = choice.bindings.findIndex(
      (b) =>
        b.additionalDefense &&
        b.site === "hq" &&
        !before.bindings.some((x) => x.action === b.action),
    );
    expect(slot).toBeGreaterThanOrEqual(0);
    const link = choice.bindings[slot]!;
    expect(choice.options[slot]).toMatchObject({
      provider: "defense",
      investment: "install_card",
      installation: { rez: 4, shortfall: 0 },
    });
    expect(choice.bindings.map((b) => b.action)).toEqual(
      expect.arrayContaining(before.bindings.map((b) => b.action)),
    );
    const challenge = (advantage: number) => {
      let call = 0;
      return run(
        {
          ...trial,
          evaluate(input) {
            if (call++ !== target)
              return evaluateDeterministicCorpStrategy(input);
            expect(input.alternatives).toEqual(choice.options);
            return input.alternatives.map((_, i) =>
              i === slot ? advantage : 0,
            );
          },
        },
        gameSeed,
        decks,
        index + 2,
        "hqFunding",
      );
    };
    const retained = challenge(1);
    const selected = challenge(10);
    const prefix = (sample: ReturnType<typeof run>) =>
      sample.game.actionSequence.slice(0, index).map((a) => a.stateHashAfter);
    expect(prefix(expanded)).toEqual(prefix(baseline));
    expect(prefix(retained)).toEqual(prefix(baseline));
    expect(
      retained.batch.study.agendaWindows.find((w) => w.actionIndex === index)
        ?.actionId,
    ).toBe(choice.bindings[choice.selected]!.action);
    expect(choice.bindings[choice.selected]!.action).not.toBe(link.action);
    expect(prefix(selected)).toEqual(prefix(baseline));
    expect(
      selected.batch.study.agendaWindows.find((w) => w.actionIndex === index),
    ).toMatchObject({
      actionId: link.action,
      actionType: "install_card",
      resolution: {
        kind: "plan",
        candidateId: link.candidate,
        planId: link.plan,
        stateVersion: choice.version,
      },
    });
  });
  it("requires explicit binding and measured credit use for the income and opening trials", () => {
    const { purposeCredits, ...unmeasured } = receipts;
    expect(purposeCredits).toBe(true);
    expect(() => run({ ...receipts, defenseVariants: true })).toThrow(
      "corp_strategy:experiment_config",
    );
    expect(() =>
      run({ ...receipts, earlyDefense: true, fundingPurposes: true }),
    ).toThrow("corp_strategy:experiment_config");
    expect(() => run(unmeasured)).toThrow("corp_strategy:experiment_config");
    expect(() => run({ ...followUp, earlyDefense: true })).toThrow(
      "corp_strategy:experiment_config",
    );
  });
  it(
    "projects collection after rez and yields to a retained installation",
    { timeout: 120000 },
    () => {
      const revised = run(
        receipts,
        "4f163e677a035b36680a760cd8ffd96a",
        {
          corp: deck("standard_corp_dr_dreffs_letzte_visite"),
          runner: deck("standard_runner_trq19_a2_1"),
        },
        99,
      );
      const c = revised.choices.find((c) => c.index === 96)!;
      expect(
        c.options[c.selected]!.outlook!.steps.map(
          (s) => s.activation ?? s.type,
        ),
      ).toEqual(["rez_card", "payout", "payout"]);
      // One competing installation has no measured successor. The projected
      // payouts therefore never become a binding order for the next click.
      expect(c.options.some((o) => o.outlook?.stop === "no_successor")).toBe(
        true,
      );
      expect(
        revised.batch.positionReviews!.filter((r) => r.origin === c.index),
      ).toEqual([]);
      const next = revised.choices.find((x) => x.index === c.index + 1)!;
      expect(next.block).toBe("retained");
      const actions = revised.game.actionSequence.slice(
        c.index + 1,
        c.index + 3,
      );
      expect(actions.map((a) => a.actionType)).toEqual([
        "install_card",
        "activated_card_ability",
      ]);
      expect(actions[0]!.corpNewRemoteCreated).toBe(true);
    },
  );
  it(
    "keeps the first HQ stop without paying for a redundant second layer",
    { timeout: 120000 },
    () => {
      const r = run(
        { ...receipts, earlyDefense: true },
        "287f9f4687a0b3be5a4e734337bc889c",
        {
          corp: deck("standard_corp_chrome_rush_bureau"),
          runner: deck("standard_runner_ice_destruction_runner"),
        },
        19,
        "hqStop",
      );
      const first = r.choices.find((c) => c.index === 16)!;
      expect(first.options[first.selected]!.site).toBe("hq");
      const c = r.choices.find((c) => c.index === 17)!;
      const second = c.options.find((o) => o.site === "hq")!.outlook!;
      const keep = c.options[c.selected]!.outlook!;
      expect(second.after.centralLayers).toEqual({ hq: 2, rd: 1 });
      expect(keep.after.centralLayers).toEqual({ hq: 1, rd: 1 });
      expect(keep.after.attack).toEqual(second.after.attack);
      expect(keep.after.cash - second.after.cash).toBe(2);
      expect(keep.steps[0]!.type).toBe("gain_credit");
    },
  );
  it("requires an owner review before using the scoring horizon", () => {
    expect(() =>
      run({ ...receipts, earlyDefense: true, goalPressure: true }),
    ).toThrow("corp_strategy:experiment_config");
    expect(() => run({ ...receipts, planReview: true })).toThrow(
      "corp_strategy:experiment_config",
    );
  });
  it(
    "rechecks the actual agenda site before crediting a last-click install",
    { timeout: 120000 },
    () => {
      const r = run(
        {
          ...receipts,
          earlyDefense: true,
          planReview: true,
          goalPressure: true,
        },
        "8d16680c719d25e36c40bdf3095a77fa",
        {
          corp: deck("standard_corp_neon_escrow"),
          runner: deck("standard_runner_trq25_p2r_1"),
        },
        34,
      );
      const c = r.choices.find((x) => x.index === 32)!;
      const offer = c.options.find(
        (o) => o.outlook?.steps[0]?.type === "gain_credit",
      )!.outlook!;
      expect(offer.review!.refused).toContainEqual({
        type: "install_card",
        provider: "score",
        depth: 2,
        reason: "corp_last_click_score_install_deferred",
      });
      expect(offer.steps.map((s) => s.type)).toEqual([
        "gain_credit",
        "gain_credit",
      ]);
      const b = offer.after;
      expect(b.horizon!.draws).toBe(offer.before.horizon!.draws);
      const race = (
        draws: number,
        nextPoints: number,
        secondPoints: number,
        terminal = false,
      ) =>
        raceValue(7, {
          ...b,
          points: 5,
          runnerPoints: 6,
          horizon: { draws, nextPoints, secondPoints },
          attack: { ...b.attack!, terminal },
        });
      expect(race(0, 2, 0)).toEqual(race(0, 0, 0));
      expect(race(1, 0, 2)).toEqual(race(1, 0, 0));
      expect(race(1, 2, 0)).toBeGreaterThan(race(1, 0, 2));
      expect(race(2, 0, 2)).toBeGreaterThan(race(2, 0, 1));
      expect(race(2, 2, 0, true)).toBeLessThan(race(2, 0, 0));
    },
  );
  it(
    "keeps the occupied site out of development until an agenda can replace the asset",
    { timeout: 120000 },
    () => {
      const r = run(
        {
          ...receipts,
          earlyDefense: true,
          planReview: true,
          goalPressure: true,
        },
        "0758e85281489d6b8eab2dbb5d261d23",
        {
          corp: deck("standard_corp_universal_fast_advance"),
          runner: deck(
            "standard_classic_runner_prep_economy_pressure_2026_07_01",
          ),
        },
        99,
        "reusableFort",
      );
      const c = r.choices.find((x) => x.index === 96)!;
      const remote = c.options.filter((o) => o.role === "remote");
      expect(remote.length).toBeGreaterThan(1);
      const assessment = r.batch.windows.find((w) => w.index === c.index)!
        .domain!.sites;
      expect(assessment).toMatchObject({
        gate: "open",
        sites: expect.arrayContaining([
          expect.objectContaining({
            server: "r1",
            capacity: "replace",
            placement: "occupied",
          }),
        ]),
      });
      expect(remote.every((o) => o.site === "new")).toBe(true);
      for (const o of remote)
        expect(
          o.outlook!.steps.filter((s) => s.type === "install_card"),
        ).toHaveLength(1);
      const follow = r.batch.positionReviews!.find((q) => q.index === 97);
      expect(follow).toBeDefined();
      expect(follow!.reason).not.toBe("not_offered");
    },
  );
  it(
    "excludes unowned operation variants and reviews the following credit step",
    { timeout: 240000 },
    () => {
      const r = run(
        {
          ...receipts,
          earlyDefense: true,
          planReview: true,
          goalPressure: true,
        },
        "01010d5e9bbf19a72f6fb867ab0d3093",
        {
          corp: deck("standard_corp_syds_ice_pfandhaus_2026_07_09"),
          runner: deck("standard_runner_ice_destruction_runner"),
        },
        82,
      );
      const c = r.choices.find((x) => x.index === 80)!;
      expect(c.options[c.selected]!.outlook!.steps.map((s) => s.type)).toEqual([
        "play_operation",
        "gain_credit",
      ]);
      expect(
        c.options.some((o) =>
          o.outlook!.review!.refused.some(
            (r) => r.reason === "no_current_operation_route",
          ),
        ),
      ).toBe(true);
      const follow = r.batch.positionReviews!.find(
        (q) => q.index === c.index + 1,
      );
      expect(follow).toMatchObject({
        origin: c.index,
        type: "gain_credit",
        reason: "protected",
      });
    },
  );
  it("requires bound follow-up offers for the equal-value comparison", () => {
    expect(() => run({ ...followUp, resolveTies: true })).toThrow(
      "corp_strategy:experiment_config",
    );
    expect(() =>
      run({ ...followUp, continuation: "observe", followUpOffers: true }),
    ).toThrow("corp_strategy:experiment_config");
  });

  it("rejects trials missing a receipt and refuses to shift a blocked target to another action", () => {
    expect(() =>
      simulateAiGame({
        replayPolicy: "always",
        ...setup,
        corpStrategyExperiment: { mode: "observe" },
      }),
    ).toThrow("corp_strategy:experiment_config");
    expect(() =>
      run({
        mode: "evaluate",
        actionIndex: 4,
        evaluate: () => {
          throw Error("priority must not be evaluated");
        },
      }),
    ).toThrow("corp_strategy:unavailable_choice");
  });
});
