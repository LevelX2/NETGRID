import { describe, expect, it } from "vitest";
import { raceValue } from "../plans/corp-position-value";
import { creditUse } from "../plans/corp-credit-use";
import { discretionaryOpening } from "../plans/corp-opening-choice";
import { compareProtectionTasks } from "../plans/corp-protection-allocation";
import { runnerBlindRdCut } from "../runner/run-window/run-window-optional-choices";
import { runnerRetryBudget } from "../plans/corp-protection-horizon";
import { classicFormatProfile, createDeckSnapshot } from "@netgrid/decks";
import { RUNTIME_CARDS } from "../ai-hints";
import {
  corpStrategicRoles,
  strategicRole,
} from "../plans/corp-strategic-offers";
import { CORP_TURN_PLANNING_MODULE_COVERAGE } from "../plans/corp-turn-planning-coverage";
import { evaluateStrategicAlternatives } from "../plans/corp-strategy-choice";
import {
  simulateAiGame,
  evaluateDeterministicCorpStrategy,
  explainCorpStrategy,
  explainCorpDecisions,
  explainCreditVsProtectionDraw,
  type CorpStrategicInput,
  type CorpStrategyBatch,
  type CorpStrategyExperiment,
} from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import {
  compareMeasuredEndings,
  measuredTrial,
} from "../plans/corp-measured-choice";
import { compareReserveCharges } from "./corp-reserve-comparison";
import {
  simulateCorpProbe,
  type CorpProbeOpening,
} from "./corp-probe-opening.test-support";

function deck(id: string) {
  const d = standardSnapshot(id),
    profile = classicFormatProfile("unlimited");
  return createDeckSnapshot(
    {
      ...d,
      deckId: d.sourceDeckId,
      createdAt: "2026-12-13",
      updatedAt: "2026-12-13",
    },
    { profile, cardsById: RUNTIME_CARDS, requireAiSupported: true },
    { rulesBaselineId: profile.rulesBaselineIds[0]! },
  );
}

const seed = "34c3d4545fb0ef9ea4ce54ed6f1e92a0";
const setup = {
  seed,
  simulationRngSeed: seed + ":sim-rng",
  matchId: "corp-strategic-choice-test",
  maxActions: 10,
  corpDifficulty: "hard",
  runnerDifficulty: "hard",
  rulesFormatId: "unlimited",
  deckSnapshots: {
    corp: deck("standard_corp_universal_fast_advance"),
    runner: deck("standard_classic_runner_prep_economy_pressure_2026_07_01"),
  },
} as const;

function run(
  experiment?: CorpStrategyExperiment,
  initial: string = seed,
  deckSnapshots = setup.deckSnapshots,
  maxActions: number = setup.maxActions,
  opening?: CorpProbeOpening,
) {
  const batches: CorpStrategyBatch[] = [];
  const config = {
    ...setup,
    maxActions,
    deckSnapshots,
    seed: initial,
    simulationRngSeed: initial + ":sim-rng",
    ...(experiment ? { corpStrategyExperiment: experiment } : {}),
    corpStrategyCapture: (b: CorpStrategyBatch) => batches.push(b),
  };
  const game = opening
    ? simulateCorpProbe(config, opening)
    : simulateAiGame({ ...config, replayPolicy: "always" });
  expect(game.replayOk).toBe(true);
  expect(game.errors).toEqual([]);
  expect(batches).toHaveLength(1);
  const batch = batches[0]!;
  const choices = batch.windows.flatMap(
    (w) => w.domain?.search.strategicChoice ?? [],
  );
  return { batch, choices, game };
}

describe("Corp strategic offer comparison before commitment", () => {
  it(
    "reconsiders a soft money continuation and checks the exact installation after the first command",
    { timeout: 120000 },
    () => {
      const initial = "584927bb3a5882735384f02fa87d1f61";
      const decks = {
        corp: deck("standard_corp_trq10_a3_2"),
        runner: deck("standard_runner_trq25_p2r_1"),
      };
      const experiment = {
        mode: "evaluate",
        scope: "portfolio",
        positionPlanning: true,
        evaluate: evaluateDeterministicCorpStrategy,
      } as const;
      const watch = run(
        { ...experiment, continuation: "observe" },
        initial,
        decks,
        79,
      );
      const bind = run(
        { ...experiment, continuation: "bind" },
        initial,
        decks,
        79,
      );
      // Match the exact task across both runs even when earlier turns take
      // a different number of actions.
      const installs = watch.batch.positionReviews!.filter(
        (r) =>
          r.offset === 1 &&
          r.goal === "economy" &&
          r.type === "install_card" &&
          r.target === "new_remote",
      );
      expect(installs).toHaveLength(1);
      const before = installs[0]!;
      const changed = bind.batch.positionReviews!.find(
        (r) => r.origin === before.origin && r.offset === before.offset,
      )!;
      expect(before).toMatchObject({
        reason: "protected",
        matched: false,
        reopened: false,
        selected: null,
        type: "install_card",
      });
      expect(changed).toMatchObject({
        reason: "continued",
        index: before.index,
        goal: before.goal,
        reopened: true,
        matched: true,
        type: "install_card",
        source: before.source,
        target: before.target,
      });
      expect(changed.offered).toBe(changed.selected);
      expect(changed.selected).toEqual(expect.any(Number));
      expect(changed.fresh).toEqual(changed.selected);
      expect(changed.advantage).toBe(0);
      const hashes = (g: typeof bind) =>
        g.game.actionSequence.map((s) => s.stateHashAfter);
      expect(hashes(watch).slice(0, changed.index)).toEqual(
        hashes(bind).slice(0, changed.index),
      );
      expect(hashes(watch)[changed.index]).not.toBe(
        hashes(bind)[changed.index],
      );
    },
  );
  it(
    "keeps all reviews out of the evaluator and values the use of credits on the selected path",
    { timeout: 90000 },
    () => {
      const result = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          positionPlanning: true,
          purposeCredits: true,
          continuation: "bind",
          evaluate: (x) => {
            expect(
              JSON.stringify(x.alternatives.map((t) => t.outlook)),
            ).not.toMatch(/actionId|instanceId|origin|source|target|matches/);
            return evaluateDeterministicCorpStrategy(x);
          },
        },
        "5be93db97762fa1751f60ee6ad87f688",
        {
          corp: deck("standard_corp_neon_escrow"),
          runner: deck("standard_runner_trq25_p2r_1"),
        },
        64,
      );
      expect(
        result.choices.some((c) =>
          c.options.some((o) => o.outlook?.income?.kind === "surplus"),
        ),
      ).toBe(true);
      expect(
        result.batch.positionReviews?.some((r) => r.reason === "incomplete"),
      ).toBe(true);
    },
  );
  it(
    "prices the native wait even when no current risk payload is attached",
    { timeout: 90000 },
    () => {
      const probe = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          positionPlanning: true,
          evaluate: (x) => x.alternatives.map(() => 0),
        },
        "f0cb3fcae4111531594ca366ae0a5422",
        {
          corp: deck("standard_corp_universal_fast_advance"),
          runner: deck(
            "standard_classic_runner_prep_economy_pressure_2026_07_01",
          ),
        },
        80,
      );
      expect(
        probe.choices.some((c) =>
          c.options.some((o) => o.outlook?.before.window === "measured"),
        ),
      ).toBe(true);
    },
  );
  it(
    "reopens a financed operation with native costs and leaves neutral commands unchanged",
    { timeout: 120000 },
    () => {
      const initial = "954ee87c80a0f6f9531f43a9f8692292";
      const decks = {
        corp: deck("standard_corp_syds_ice_pfandhaus_2026_07_09"),
        runner: deck("standard_runner_rnd_interface_dig"),
      };
      const original = run(undefined, initial, decks, 40);
      const traced = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          positionPlanning: true,
          evaluate(x) {
            const o = x.alternatives.map((t) => t.outlook!);
            expect(o.reduce((n, t) => n + t.nodes, 0)).toBeLessThanOrEqual(24);
            expect(o.every((t) => t.steps.length <= 4)).toBe(true);
            expect(JSON.stringify(o)).not.toMatch(
              /actionId|instanceId|definitionId|serverId|randomCounter|matchId/,
            );
            const scores = evaluateDeterministicCorpStrategy(x);
            expect(
              evaluateDeterministicCorpStrategy({
                ...x,
                alternatives: [...x.alternatives].reverse(),
              }),
            ).toEqual([...scores].reverse());
            return scores.map(() => 0);
          },
        },
        initial,
        decks,
        40,
      );
      expect(traced.game.actionSequence.map((s) => s.stateHashAfter)).toEqual(
        original.game.actionSequence.map((s) => s.stateHashAfter),
      );
      const o = traced.choices
        .find((c) => c.index === 36)!
        .options.find((x) => x.investment === "prepare_operation")!.outlook!;
      expect(o.before.cash).toBe(4);
      expect(o.steps[0]).toMatchObject({ type: "gain_credit", cashAfter: 5 });
      const financed = o.unlocked.find(
        (line) => line.length === 2 && line[1]?.type === "play_operation",
      );
      expect(financed?.[1]).toMatchObject({
        type: "play_operation",
        credits: 5,
        clicks: 1,
        financed: true,
      });
      expect(financed?.[1]?.cashAfter).toBe(9);
    },
  );
  it(
    "offers a conditional sale separately from ordinary income and binds only the installation",
    { timeout: 90000 },
    () => {
      const seed = "3b082cab8824cd950f25e7b140312270";
      const decks = {
        corp: deck("standard_corp_syds_ice_pfandhaus_2026_07_09"),
        runner: deck("standard_runner_rnd_interface_dig"),
      };
      const original = run(undefined, seed, decks, 96);
      const neutral = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          evaluate(x) {
            return x.alternatives.map(() => 0);
          },
        },
        seed,
        decks,
        96,
      );
      // The diagnostic proposal counts grow, but every executed state is unchanged.
      expect(neutral.game.actionSequence.map((s) => s.stateHashAfter)).toEqual(
        original.game.actionSequence.map((s) => s.stateHashAfter),
      );
      const offer = neutral.choices.find((c) => c.index === 94)!;
      const slot = offer.options.findIndex((o) => !!o.liquidation);
      expect(slot).toBeGreaterThanOrEqual(0);
      expect(offer.options[slot]).toMatchObject({
        role: "economy",
        investment: "install_card",
        funding: null,
        campaign: { projectedNetCredits: 0 },
        liquidation: {
          eligibleLayers: 2,
          saleClicks: 1,
          conditionalCredits: 4,
          currentProtection: "preserved",
          protectedSales: 1,
          projectedSales: 2,
        },
        abilities: { prepared: ["ice_sale"], live: [] },
      });
      expect(offer.options[slot]!.forecast.steps).toHaveLength(1);
      expect(offer.options[slot]!.forecast.remainingCredits.minimum).toBe(8);
      expect(offer.reference).not.toBe(slot);
      const changed = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          actionIndex: 94,
          evaluate(x) {
            expect(x.portfolio).toBe(true);
            expect(JSON.stringify(x.alternatives)).not.toMatch(
              /instanceId|definitionId|Syd Meyer/,
            );
            return x.alternatives.map((o) => Number(!!o.liquidation));
          },
        },
        seed,
        decks,
        96,
      );
      const actual = changed.choices.find((c) => c.index === 94)!;
      expect(actual.selected).toBe(slot);
      const bound = actual.bindings[slot]!;
      expect(
        changed.batch.study.agendaWindows.find((w) => w.actionIndex === 94),
      ).toMatchObject({
        actionId: bound.action,
        actionType: "install_card",
        resolution: {
          kind: "plan",
          candidateId: bound.candidate,
          planId: bound.plan,
          stateVersion: actual.version,
        },
      });
      expect(
        changed.game.actionSequence.slice(0, 94).map((s) => s.stateHashAfter),
      ).toEqual(
        original.game.actionSequence.slice(0, 94).map((s) => s.stateHashAfter),
      );
      expect(changed.choices.filter((c) => c.values)).toHaveLength(1);
    },
  );

  it(
    "executes a secondary ICE route with the selected scoring fort and parent",
    { timeout: 90000 },
    () => {
      const decks = {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_bit_denial_lock"),
      };
      const gameSeed = "b44630d7a47d44ec9caf5ee1256338bd";
      const original = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          evaluate: (x) => x.alternatives.map(() => 0),
        },
        gameSeed,
        decks,
        71,
      );
      const before = original.choices.find((c) => c.index === 68)!;
      const slot = before.bindings.findIndex((b) => b.additionalDefense);
      expect(slot).toBeGreaterThanOrEqual(0);
      const link = before.bindings[slot]!;
      expect(link.site).toBe("r1");
      expect(link.need).toBeTruthy();
      expect(before.options[slot]).toMatchObject({
        role: "remote",
        provider: "defense",
        investment: "install_card",
      });
      const changed = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          actionIndex: 68,
          evaluate: (x) => x.alternatives.map((_, j) => Number(j === slot)),
        },
        gameSeed,
        decks,
        71,
      );
      expect(
        changed.batch.study.agendaWindows.find((w) => w.actionIndex === 68),
      ).toMatchObject({
        actionId: link.action,
        resolution: { candidateId: link.candidate, planId: link.plan },
      });
      expect(
        changed.game.actionSequence.slice(0, 68).map((x) => x.stateHashAfter),
      ).toEqual(
        original.game.actionSequence.slice(0, 68).map((x) => x.stateHashAfter),
      );
      expect(changed.game.actionSequence[68]!.stateHashAfter).not.toBe(
        original.game.actionSequence[68]!.stateHashAfter,
      );
    },
  );

  it(
    "binds a new site instead of the idle fort and keeps the selected layer",
    { timeout: 90000 },
    () => {
      const decks = {
        corp: deck("standard_corp_trq10_a3_2"),
        runner: deck("standard_runner_trq25_p2r_1"),
      };
      const gameSeed = "319a9c9d89a38696976eeca3e2a58f4e";
      const original = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          evaluate: (x) => x.alternatives.map(() => 0),
        },
        gameSeed,
        decks,
        79,
      );
      const before = original.choices.find((c) => c.index === 76)!;
      expect(
        original.batch.windows.find((w) => w.index === 76)?.domain?.sites,
      ).toMatchObject({ gate: "open", target: "r1", lease: null });
      const slots = before.bindings.flatMap((b, i) =>
        b.alternativeSite ? [i] : [],
      );
      expect(slots).toHaveLength(2);
      const slot = slots[1]!;
      const link = before.bindings[slot]!;
      expect(link.site).toBe("new_remote");
      expect(link.action).not.toBe(before.bindings[slots[0]!]!.action);
      expect(before.options[slot]).toMatchObject({
        role: "remote",
        provider: "defense",
        installation: { rez: expect.any(Number) },
      });
      const changed = run(
        {
          mode: "evaluate",
          scope: "portfolio",
          actionIndex: 76,
          evaluate: (x) => x.alternatives.map((_, j) => Number(j === slot)),
        },
        gameSeed,
        decks,
        79,
      );
      expect(
        changed.batch.windows.find((w) => w.index === 76)?.domain?.sites,
      ).toMatchObject({ target: "new_remote" });
      expect(
        changed.batch.study.agendaWindows.find((w) => w.actionIndex === 76),
      ).toMatchObject({
        actionId: link.action,
        resolution: { candidateId: link.candidate, planId: link.plan },
      });
    },
  );

  it("binds the blind R&D cut to its current run, independently of option order", () => {
    const initial = "75a91aa80508e1b9e7eedd78c9d06949";
    let cuts = 0;
    const game = simulateAiGame({
      replayPolicy: "always",
      ...setup,
      seed: initial,
      simulationRngSeed: initial + ":sim-rng",
      maxActions: 42,
      deckSnapshots: {
        corp: deck("standard_corp_dr_dreffs_letzte_visite"),
        runner: deck("standard_runner_trq19_a2_1"),
      },
      diagnosticAppliedActionCapture({
        input,
        decision,
        legalAction,
        stateBefore,
        stateAfter,
      }) {
        const choice = input.playerView.pendingChoice;
        if (!choice?.source.startsWith("pre_access.top_rd_reorder:")) return;
        cuts++;
        expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
        expect(decision.selectedChoices?.selectedOptionIds).toEqual(["cut_0"]);
        expect(stateAfter.corp.rd).toEqual(stateBefore.corp.rd);
        expect(stateAfter.pendingChoice?.choiceId).not.toBe(choice.choiceId);
        const copy = structuredClone(input);
        const ch = copy.playerView.pendingChoice!;
        ch.options.reverse();
        const action = copy.legalActions.find(
          (a) => a.actionId === legalAction.actionId,
        )!;
        expect(runnerBlindRdCut(copy, action, ch)).toEqual(["cut_0"]);
        const redirected = {
          ...copy,
          playerView: {
            ...copy.playerView,
            run: {
              ...copy.playerView.run!,
              attackedServerId: "hq" as const,
              accessServerOverride: "rd" as const,
            },
          },
        };
        expect(runnerBlindRdCut(redirected, action, ch)).toEqual(["cut_0"]);
        expect(() =>
          runnerBlindRdCut(
            {
              ...copy,
              playerView: {
                ...copy.playerView,
                run: { ...copy.playerView.run!, accessServerOverride: "hq" },
              },
            },
            action,
            ch,
          ),
        ).toThrow();
        ch.source += ":stale";
        expect(() => runnerBlindRdCut(copy, action, ch)).toThrow();
      },
    });
    expect(game.replayOk).toBe(true);
    expect(game.errors).toEqual([]);
    expect(cuts).toBe(1);
  }, 120000);
  it("accounts for every registered Corp owner, including execution and turn completion", () => {
    expect(Object.keys(corpStrategicRoles).sort()).toEqual(
      CORP_TURN_PLANNING_MODULE_COVERAGE.map((x) => x.moduleId).sort(),
    );
    expect(new Set(Object.values(corpStrategicRoles)).size).toBe(10);
    expect(() => strategicRole("runner.run")).toThrow(
      "corp_strategy:unknown_owner",
    );
  });
  it("keeps all reference actions on observation and ties, without invoking the evaluator on priority or completion", () => {
    const base = run(),
      obs = run({ mode: "observe" });
    const calls: CorpStrategicInput[] = [];
    const tied = run({
      mode: "evaluate",
      evaluate(x) {
        calls.push(x);
        return x.alternatives.map(() => 0);
      },
    });
    expect(base.choices).toHaveLength(0);
    expect(obs.game.actionSequence).toEqual(base.game.actionSequence);
    const observed = run({ mode: "observe", explainDecisions: true });
    expect(observed.game.actionSequence).toEqual(base.game.actionSequence);
    expect(observed.batch.study.agendaWindows).toEqual(
      base.batch.study.agendaWindows,
    );
    expect(observed.choices).toEqual(obs.choices);
    const passive = explainCorpDecisions(observed.batch);
    expect(passive.some((w) => w.decision?.options.length)).toBe(true);
    expect(passive.every((w) => !w.decision?.evaluated)).toBe(true);
    expect(passive.every((w) => !w.observation.scoring)).toBe(true);
    expect(tied.game.actionSequence).toEqual(base.game.actionSequence);
    expect(tied.batch.study.agendaWindows).toEqual(
      base.batch.study.agendaWindows,
    );
    expect(tied.choices.map((x) => x.block)).toEqual([
      null,
      "priority",
      null,
      "completion",
    ]);
    expect(
      tied.choices.every(
        (x) => x.reference === x.selected && Boolean(x.values) === !x.block,
      ),
    ).toBe(true);
    expect(calls).toHaveLength(2);
    const request = calls[0]!,
      receipt = obs.choices[0]!;
    expect(Object.isFrozen(request.context.deck.automatic.opportunities)).toBe(
      true,
    );
    expect(Object.isFrozen(request.alternatives[0]!.forecast.steps)).toBe(true);
    expect(request.context.deck).toEqual(base.batch.offerDeck);
    expect(request.context.position).toEqual(base.batch.windows[0]!.features);
    expect(request.context.tools).toEqual(base.batch.windows[0]!.hand);
    expect(request.alternatives).toEqual(receipt.options);
    expect(request.alternatives).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          role: "score",
          provider: "defense",
          site: "new",
          investment: "install_card",
          score: expect.any(Object),
        }),
        expect.objectContaining({ role: "economy" }),
      ]),
    );
    const json = JSON.stringify(request);
    expect(json).not.toMatch(
      /"(reference|selected|bindings|candidate|actionId|matchId|deckId|definitionId|instanceId|stateVersion|winner|rootPreferenceRank|scalarValue)":/,
    );
    for (const binding of receipt.bindings) {
      for (const id of [
        binding.candidate,
        binding.plan,
        binding.action,
        binding.line,
        binding.root,
      ])
        expect(json).not.toContain(id);
    }
    expect(JSON.stringify(tied.game)).not.toContain("corp-strategy-options-v2");
    const valid = request.alternatives.map(() => 0);
    for (const bad of [
      valid.slice(1),
      [...valid.slice(1), NaN],
      [...valid.slice(1), Infinity],
      new Array<number>(valid.length),
      [...valid, 0],
    ]) {
      expect(() => evaluateStrategicAlternatives(request, () => bad)).toThrow(
        "corp_strategy:invalid_values",
      );
    }
    expect(() =>
      evaluateStrategicAlternatives(
        { ...request, alternatives: request.alternatives.slice(0, 1) },
        () => [1],
      ),
    ).toThrow("corp_strategy:absent_competition");
  });
  it("prices the same income by the next affordable action and the remaining click window", () => {
    const calls: CorpStrategicInput[] = [];
    run({
      mode: "evaluate",
      evaluate(x) {
        calls.push(x);
        return x.alternatives.map(() => 0);
      },
    });
    const input = calls[0]!,
      basis = input.alternatives[0]!;
    const before = input.context.position.corpCredits;
    const funding = {
      kind: "prepare_operation" as const,
      balance: before + 1,
      gain: 1,
      target: before + 1,
      remaining: 0,
    };
    const offer = {
      ...basis,
      role: "economy" as const,
      provider: "economy" as const,
      score: null,
      protection: null,
      immediate: { clicks: 1, credits: 0, agendaPoints: 0 },
      forecast: {
        ...basis.forecast,
        reserve: null,
        steps: [basis.forecast.steps[0]!],
      },
      funding,
    };
    const value = (clicks: number) => {
      const context = {
        ...input.context,
        position: { ...input.context.position, clicks },
      };
      const use = creditUse(context, offer, [offer]);
      const row = explainCorpStrategy({
        ...input,
        context,
        alternatives: [{ ...offer, creditUse: use }, input.alternatives[1]!],
      })[0]!;
      return { use, funding: row.components.funding };
    };
    expect(value(2).use).toMatchObject({
      closes: true,
      missingBefore: 1,
      shortfall: 0,
      requiredClicks: 1,
    });
    expect(value(1).use).toMatchObject({
      closes: false,
      shortfall: 0,
      clicksLeft: 0,
    });
    expect(value(2).funding).toBeGreaterThan(value(1).funding);
    const reserve = {
      ...input.context.intent.reserve,
      kind: "credits",
      required: before,
      satisfied: true,
    };
    const context = {
      ...input.context,
      intent: { ...input.context.intent, reserve },
    };
    const loose = {
      ...offer,
      funding: {
        ...funding,
        kind: "income" as const,
        target: null,
        remaining: null,
      },
    };
    expect(creditUse(context, loose, [loose])).toMatchObject({
      beneficiary: null,
      surplus: true,
      closes: false,
    });
  });

  it("explains the cost of a repeat run and prices only an attainable protected window", () => {
    const calls: CorpStrategicInput[] = [];
    run({
      mode: "evaluate",
      evaluate(x) {
        calls.push(x);
        return evaluateDeterministicCorpStrategy(x);
      },
    });
    const input = calls[0]!,
      offers = input.alternatives;
    expect(input.context.pointsToWin).toBe(7);
    const i = offers.findIndex(
      (o) =>
        o.score?.afterDefense !== null &&
        o.score?.response?.scope === "repeat_open",
    );
    expect(i).toBeGreaterThanOrEqual(0);
    const assessment = explainCorpStrategy(input);
    const threatened = assessment[i]!;
    expect(threatened.components.exposure).toBeLessThan(0);
    expect(threatened.components.timing).toBe(0);
    expect(threatened.value).toBeLessThan(
      Math.max(...assessment.map((x) => x.value)),
    );
    const limited = {
      ...input,
      alternatives: offers.map((o, j) =>
        j !== i
          ? o
          : {
              ...o,
              score: {
                ...o.score!,
                response: {
                  scope: "single_attempt_at_most" as const,
                  basicClicks: 1,
                  afterStop: runnerRetryBudget(
                    0,
                    input.context.position.runnerCredits,
                    [],
                  ),
                  publicPreparations: 0,
                  unseenInstallPossible: false,
                },
              },
            },
      ),
    };
    const safe = explainCorpStrategy(limited);
    expect(safe[i]!.components.exposure).toBe(0);
    expect(safe[i]!.components.timing).toBeGreaterThan(0);
    expect(safe[i]!.value).toBe(Math.max(...safe.map((x) => x.value)));
    const q = offers[i]!.protection!,
      timing = offers[i]!.score!.timing!;
    const lastChance =
      timing.agendaClicks +
      q.requiredClicks +
      Math.max(0, timing.advancesRequired - timing.guaranteedNext);
    const expiring = explainCorpStrategy({
      ...limited,
      alternatives: limited.alternatives.map((o, j) =>
        j !== i
          ? o
          : {
              ...o,
              score: {
                ...o.score!,
                afterDefense: { ...o.score!.afterDefense!, clicks: lastChance },
              },
            },
      ),
    });
    expect(expiring[i]!.components.opportunity).toBe(0);
    for (const [j, o] of offers.entries()) {
      if (o.role !== "economy") continue;
      expect(expiring[j]!.components.opportunity).toBeLessThan(0);
      expect(assessment[j]!.components.opportunity).toBe(0);
    }
    const emptyHand = explainCorpStrategy({
      ...input,
      context: {
        ...input.context,
        tools: input.context.tools.map((t) => ({
          ...t,
          groups: t.groups.map((g) => ({ ...g, inHand: 0 })),
        })),
      },
    });
    expect(emptyHand[i]!.components.deck).toBeLessThan(
      threatened.components.deck,
    );
    expect(emptyHand[i]!.components.timing).toBe(threatened.components.timing);
    expect(() =>
      explainCorpStrategy({
        ...input,
        alternatives: offers.map((o, j) =>
          j !== i
            ? o
            : {
                ...o,
                protection: { ...q, access: { ...q.access, denominator: 0 } },
              },
        ),
      }),
    ).toThrow("corp_strategy:access_risk");
    const unfunded = {
      ...limited,
      alternatives: limited.alternatives.map((o, j) =>
        j !== i
          ? o
          : {
              ...o,
              score: {
                ...o.score!,
                afterDefense: { ...o.score!.afterDefense!, credits: 0 },
              },
            },
      ),
    };
    expect(explainCorpStrategy(unfunded)[i]!.components.timing).toBe(0);
    expect(
      evaluateDeterministicCorpStrategy({
        ...input,
        alternatives: [...offers].reverse(),
      }),
    ).toEqual(assessment.map((x) => x.value).reverse());
    for (const row of assessment)
      expect(row.value).toBe(
        Object.values(row.components).reduce((a, b) => a + b, 0),
      );
    expect(() =>
      explainCorpStrategy({
        ...input,
        context: { ...input.context, pointsToWin: 0 },
      }),
    ).toThrow("corp_strategy:invalid_input");
  }, 120000);
  it("compares all three midgame tasks before committing and executes each through its own plan", () => {
    const seed = "2e5cc3f3b27d56eadd01e3f9d191f83c";
    const decks = {
      corp: deck("standard_corp_rent_to_own_war_engine"),
      runner: deck("standard_classic_runner_prep_economy_pressure_2026_07_01"),
    };
    const reference = run(undefined, seed, decks, 24);
    // The full portfolio keeps both agenda offers. A hidden draw has no
    // executable turn end. Keep the original slots for the known options.
    const probes: CorpStrategyBatch[] = [];
    const trial = simulateAiGame({
      replayPolicy: "always",
      ...setup,
      seed,
      simulationRngSeed: seed + ":sim-rng",
      deckSnapshots: decks,
      maxActions: 24,
      corpOrderTrial: { mode: "plan_competition", actionIndex: 22 },
      corpStrategyCapture: (b) => probes.push(b),
    });
    expect(trial.errors).toEqual([]);
    expect(trial.replayOk).toBe(true);
    expect(trial.actionSequence).toEqual(reference.game.actionSequence);
    const plans = probes[0]!.windows.flatMap(
      (w) => w.domain?.search.strategicChoice ?? [],
    );
    expect(plans).toHaveLength(1);
    const free = plans[0]!;
    expect(free.index).toBe(22);
    expect(free.options.map((o) => o.role).sort()).toEqual([
      "defense",
      "economy",
      "score",
      "score",
    ]);
    expect(free.options.find((o) => o.role === "defense")?.outlook?.stop).toBe(
      "information_boundary",
    );
    expect(free.selected).toBe(free.reference);
    expect(free.values).toBeNull();
    expect(free.competition).toMatchObject({
      reason: "reference",
      hidden: [0],
      leaders: [free.reference],
    });
    expect(free.competition?.rows?.map((r) => r.index)).toEqual([1, 2, 3]);
    expect(probes[0]?.planExecutions).toEqual([
      { index: 22, expectedSteps: 2, confirmedSteps: 2, status: "confirmed" },
    ]);
    const neutral = run(
      {
        mode: "evaluate",
        scope: "midgame",
        evaluate(x) {
          expect(x.context.position.turnSerial).toBeGreaterThan(0);
          for (const offer of x.alternatives) {
            expect(offer.abilities).toMatchObject({
              prepared: expect.any(Array),
              held: expect.any(Array),
              live: expect.any(Array),
              reviewed: expect.any(Boolean),
            });
            expect(JSON.stringify(offer.abilities)).not.toMatch(
              /cardId|instanceId|definitionId|deckHash|actionId/,
            );
          }
          const ratings = explainCorpStrategy(x);
          expect(ratings.map((r) => r.value)).toEqual(
            evaluateDeterministicCorpStrategy(x),
          );
          return x.alternatives.map(() => 0);
        },
      },
      seed,
      decks,
      24,
    );
    expect(neutral.game.actionSequence).toEqual(reference.game.actionSequence);
    const closing = neutral.choices.find((c) => c.index === 23)!;
    expect(closing.options.every((o) => o.runnerWindow?.known)).toBe(true);
    const commands = new Set<string>();
    for (const goal of ["defense", "economy", "score"]) {
      const { game, choices } = run(
        {
          mode: "evaluate",
          scope: "midgame",
          actionIndex: 22,
          evaluate(x) {
            expect(x.context.position.turnSerial).toBe(2);
            expect(x.alternatives.map((o) => o.role).sort()).toEqual([
              "defense",
              "economy",
              "score",
            ]);
            expect(
              x.alternatives.every((o) => o.runnerWindow?.known === false),
            ).toBe(true);
            return x.alternatives.map((o) => Number(o.role === goal));
          },
        },
        seed,
        decks,
        23,
      );
      expect(game.actionSequence.slice(0, 22)).toEqual(
        reference.game.actionSequence.slice(0, 22),
      );
      const c = choices.find((c) => c.index === 22)!;
      expect(c.options[c.selected]!.role).toBe(goal);
      commands.add(c.bindings[c.selected]!.action);
    }
    expect(commands.size).toBe(3);
  }, 180000);
  it.each([
    {
      seed: "389b443328681a498c6c4b8b871c2c08",
      corp: "standard_corp_mr96xg94",
      runner: "standard_runner_ice_destruction_runner",
      index: 136,
      reason: "opening_scope",
    },
    {
      seed: "b636218e7c29a72be2ed266b24674252",
      corp: "standard_corp_mr96xg94",
      runner: "standard_runner_ice_destruction_runner",
      index: 21,
      reason: "no_current_agenda",
    },
  ])(
    "labels the last click when the window is $reason",
    ({ seed, corp, runner, index, reason }) => {
      const { choices } = run(
        {
          mode: "evaluate",
          scope: "midgame",
          actionIndex: index,
          evaluate(x) {
            expect(x.context.position.clicks).toBe(1);
            return x.alternatives.map(() => 0);
          },
        },
        seed,
        { corp: deck(corp), runner: deck(runner) },
        index + 1,
        reason === "opening_scope" ? "openingScope" : undefined,
      );
      const one = choices.find((c) => c.index === index)!;
      expect(
        one.options.some(
          (o) =>
            o.investment === "install_card" &&
            o.runnerWindow &&
            !o.runnerWindow.known &&
            o.runnerWindow.reason === reason,
        ),
      ).toBe(true);
      expect(one.selected).toBe(one.reference);
    },
    180000,
  );
  it("keeps the planner's central target when comparing tasks", () => {
    const start = "361c206a7c4ce8774ff41d4e58cffe92";
    const decks = {
      corp: deck("standard_corp_trq25_p3r_1"),
      runner: deck("standard_runner_ice_destruction_runner"),
    };
    const base = run({ mode: "observe" }, start, decks, 24);
    const tasks = run(
      {
        mode: "evaluate",
        scope: "tasks",
        evaluate(x) {
          const roles = x.alternatives.map((o) => o.role);
          expect(new Set(roles).size).toBe(roles.length);
          return roles.map(() => 0);
        },
      },
      start,
      decks,
      24,
    );
    const one = tasks.choices.find((c) => c.index === 19)!;
    expect(one.rejected.some((r) => r.reason === "same_task")).toBe(true);
    expect(one.options[one.reference]!.site).toBe("hq");
    expect(one.bindings[one.reference]).toEqual(
      base.choices.find((c) => c.index === 19)!.bindings[
        base.choices.find((c) => c.index === 19)!.reference
      ],
    );
    expect(tasks.game.actionSequence).toEqual(base.game.actionSequence);
  }, 120000);
  it("retains both funded placements but never opens the protected central priority", () => {
    const { batch, choices } = run(
      { mode: "observe", scope: "tasks" },
      "1a6a5e78c6da77bdaedcf1d309986d83",
      {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_bit_denial_lock"),
      },
      5,
    );
    const conflict = batch.windows.find((w) => w.index === 3)!.domain!.band
      .decision!;
    const { tasks, offers } = conflict;
    expect(tasks.score.placement!.ice).toBe(tasks.defense.placements[0]!.ice);
    expect(tasks.defense.placements[0]!.fort).toBe("hq");
    expect(tasks.score.deadline).toMatchObject({
      advancesNeeded: 4,
      advancesNow: 1,
      advancesNext: 3,
    });
    expect(offers.score.layer).toMatchObject({
      rezCredits: 1,
      reserveCredits: 4,
    });
    expect(
      compareProtectionTasks(conflict, offers, () => {
        throw Error("priority");
      }),
    ).toEqual({ kind: "score", reason: "funded_opening" });
    const ordinary = { ...conflict, defense: "P5" as const, opening: false };
    expect(
      compareProtectionTasks(ordinary, offers, (x) => {
        expect(x.defense).toHaveLength(1);
        expect(JSON.stringify(x)).not.toContain(tasks.score.placement!.ice);
        return { central: 1, score: 0 };
      }).kind,
    ).toBe("generic");
    expect(
      choices
        .find((c) => c.index === 3)!
        .options.map((o) => o.role)
        .sort(),
    ).toEqual(["economy", "score"]);
  }, 120000);
  it("compares the two funded opening sites once before Defense commits the same ICE", () => {
    const start = "6d006e6ab32154dbca34bcc60d1f1530";
    const decks = {
      corp: deck("standard_corp_ivory_bastion"),
      runner: deck("standard_runner_bit_denial_lock"),
    };
    const base = run({ mode: "observe", scope: "tasks" }, start, decks, 4);
    const frame = base.batch.windows.at(-1)!;
    const d = frame.domain!.band.decision!;
    expect(d.reason).toBe("funded_opening");
    const { input, binding } = frame.allocationRequests.find(
      (q) =>
        q.binding.centralAction === d.actions[0] &&
        q.binding.scoreAction === d.scoreAction &&
        q.binding.project === d.project &&
        q.binding.need === d.need,
    )!;
    expect(discretionaryOpening(input)).toBe(true);
    for (const z of [
      { threat: "acute" as const },
      { threat: "terminal" as const },
      { successfulTurns: 1 },
      { multiaccess: true },
      { recentRunsOrAccesses: 1 },
      { accessAfter: { numerator: 1, denominator: 2 } },
    ])
      expect(
        discretionaryOpening({ ...input, central: { ...input.central, ...z } }),
      ).toBe(false);
    for (const w of [
      { timing: null },
      { closeout: true },
      { reserveCredits: input.score.creditsLeft + 1 },
      { scoreCredits: input.score.creditsLeft + 1 },
      { timing: { ...input.score.timing!, guaranteedNext: 0 } },
    ])
      expect(
        discretionaryOpening({ ...input, score: { ...input.score, ...w } }),
      ).toBe(false);
    const compare = (central: number) => {
      const calls: unknown[] = [];
      const trial = run(
        {
          mode: "opening",
          scope: "tasks",
          actionIndex: frame.index,
          evaluateOpening(pair) {
            calls.push(pair);
            return { central, score: 0 };
          },
        },
        start,
        decks,
        4,
      );
      expect(calls).toEqual([input]);
      return trial;
    };
    expect(compare(0).game.actionSequence).toEqual(base.game.actionSequence);
    const other = compare(1);
    expect(other.game.actionSequence.slice(0, frame.index)).toEqual(
      base.game.actionSequence.slice(0, frame.index),
    );
    const alt = other.batch.windows.at(-1)!.domain!.band.decision!;
    expect(alt.tasks).toEqual(d.tasks);
    expect(alt).toMatchObject({
      kind: "generic",
      reason: "opening_choice",
      taskValues: { central: 1, score: 0 },
    });
    expect(alt.tasks.defense.placements).toContainEqual(
      expect.objectContaining({
        action: binding.centralAction,
        ice: binding.ice,
        fort: input.central.fort,
      }),
    );
    expect(alt.tasks.score.placement).toMatchObject({
      ice: binding.ice,
      fort: "new_remote",
    });
    const step = other.batch.study.agendaWindows.at(-1)!;
    const chosen = other.choices.at(-1)!;
    expect(chosen.options[chosen.selected]?.provider).toBe("defense");
    expect(step).toMatchObject({
      actionType: "install_card",
      actionId: binding.centralAction,
      resolution: {
        kind: "plan",
        stateVersion: binding.version,
        planId: chosen.bindings[chosen.selected]!.plan,
        candidateId: chosen.bindings[chosen.selected]!.candidate,
      },
    });
    expect(() => compare(Number.NaN)).toThrow("corp_allocation:invalid_values");
    expect(() =>
      run(
        {
          mode: "opening",
          scope: "tasks",
          actionIndex: 4,
          evaluateOpening() {
            throw Error("forbidden");
          },
        },
        "651a3e238dbb82872e4a40327a036e02",
        decks,
        5,
      ),
    ).toThrow("corp_protection:unavailable_task");
  }, 120000);
  it("binds the competing ordinary protection task once through Defense", () => {
    expect(() =>
      run(
        {
          mode: "protection",
          scope: "tasks",
          actionIndex: 3,
          evaluateProtection() {
            throw Error("forbidden");
          },
        },
        "1a6a5e78c6da77bdaedcf1d309986d83",
        {
          corp: deck("standard_corp_ivory_bastion"),
          runner: deck("standard_runner_bit_denial_lock"),
        },
        5,
      ),
    ).toThrow("corp_protection:unavailable_task");
    const initial = "741b94cf8371a8e40381106bbe6bb3ee";
    const decks = {
      corp: deck("standard_corp_ivory_bastion"),
      runner: deck("standard_runner_rnd_interface_dig"),
    };
    const baseline = run(
      { mode: "observe", scope: "tasks" },
      initial,
      decks,
      14,
    );
    expect(() =>
      run(
        {
          mode: "protection",
          scope: "tasks",
          actionIndex: 14,
          evaluateProtection() {
            throw Error("active_commitment");
          },
        },
        initial,
        decks,
        15,
      ),
    ).toThrow("corp_protection:unavailable_task");
    const calls: unknown[] = [];
    const other = run(
      {
        mode: "protection",
        scope: "tasks",
        actionIndex: 13,
        evaluateProtection(offers) {
          calls.push(offers);
          return { central: 1, score: 0 };
        },
      },
      initial,
      decks,
      14,
    );
    expect(other.game.actionSequence.slice(0, 13)).toEqual(
      baseline.game.actionSequence.slice(0, 13),
    );
    const a = baseline.batch.windows.at(-1)!.domain!.band.decision!;
    const b = other.batch.windows.at(-1)!.domain!.band.decision!;
    expect(calls).toEqual([a.offers]);
    expect(b.tasks).toEqual(a.tasks);
    expect(a.kind).toBe("score");
    expect(b.kind).toBe("generic");
    const step = other.batch.study.agendaWindows.at(-1)!;
    expect(b.actions).toContain(step.actionId);
    expect(baseline.batch.study.agendaWindows.at(-1)).toMatchObject({
      actionId: a.scoreAction,
      actionType: "draw_card",
    });
    expect(step.actionType).toBe("install_card");
    expect(b.centralTarget).toBe("hq");
    expect(step.resolution).toMatchObject({
      kind: "plan",
      replan: "turn_changed",
      stateVersion: b.version,
    });
  }, 120000);
  it("switches the actual installation with public central pressure and keeps the reference prefix", () => {
    const start = "361c206a7c4ce8774ff41d4e58cffe92";
    const decks = {
      corp: deck("standard_corp_trq25_p3r_1"),
      runner: deck("standard_runner_ice_destruction_runner"),
    };
    const base = run({ mode: "observe" }, start, decks, 24);
    const calls: CorpStrategicInput[] = [];
    const result = run(
      {
        mode: "evaluate",
        evaluate(x) {
          calls.push(x);
          return evaluateDeterministicCorpStrategy(x);
        },
      },
      start,
      decks,
      24,
    );
    const choice = result.choices.find((c) => c.index === 19)!;
    const binding = choice.bindings[choice.selected]!;
    expect(result.game.actionSequence.slice(0, 19)).toEqual(
      base.game.actionSequence.slice(0, 19),
    );
    expect(choice.options[choice.reference]!.site).toBe("hq");
    expect(choice.options[choice.selected]!.site).toBe("rd");
    expect(binding.action).not.toBe(choice.bindings[choice.reference]!.action);
    expect(
      result.batch.study.agendaWindows.find((w) => w.actionIndex === 19),
    ).toMatchObject({
      actionId: binding.action,
      actionType: "install_card",
      resolution: {
        kind: "plan",
        candidateId: binding.candidate,
        planId: binding.plan,
        stateVersion: choice.version,
      },
    });
    const x = calls.find((item) =>
      item.alternatives.some((o) => o.role === "hand"),
    )!;
    expect(evaluateDeterministicCorpStrategy(x)).toEqual(choice.values);
    const inverse = {
      ...x,
      context: {
        ...x.context,
        position: { ...x.context.position, hqPressure: 1, rdPressure: 0 },
      },
    };
    const values = evaluateDeterministicCorpStrategy(inverse);
    expect(values[choice.reference]).toBeGreaterThan(values[choice.selected]!);
  }, 120000);
  it("hands the selected score protection to the actual executor before the next free choice", () => {
    const { batch, choices } = run({
      mode: "evaluate",
      actionIndex: 3,
      evaluate: (x) =>
        x.alternatives.map(
          (o) => +(o.role === "score" && o.provider === "defense"),
        ),
    });
    const first = choices[0]!,
      binding = first.bindings[first.selected]!,
      applied = batch.study.agendaWindows[0]!;
    expect(first.selected).not.toBe(first.reference);
    expect(binding.action).not.toBe(first.bindings[first.reference]!.action);
    expect(applied.actionType).toBe("install_card");
    expect(applied.actionId).toBe(binding.action);
    expect(applied.resolution).toMatchObject({
      kind: "plan",
      candidateId: binding.candidate,
      planId: binding.plan,
      stateVersion: first.version,
    });
    expect(binding.need).not.toBeNull();
    expect(choices.filter((x) => x.values)).toHaveLength(1);
    expect(choices[1]!.version).toBeGreaterThan(first.version);
  });
  it("waits for internal continuation even if the full search was necessary", () => {
    const { choices, batch } = run(
      { mode: "evaluate", evaluate: (x) => x.alternatives.map(() => 0) },
      "860bba3f4e289bfc83bcb73f03720453",
      {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_bit_denial_lock"),
      },
    );
    expect(
      batch.study.agendaWindows.find((w) => w.actionIndex === 5)?.resolution,
    ).toMatchObject({ kind: "plan", continuation: true });
    expect(choices.find((w) => w.index === 5)).toMatchObject({
      block: "retained",
      values: null,
    });
  });
  it(
    "rechecks the requested second HQ layer in Defense and compares both funded orders",
    { timeout: 120000 },
    () => {
      const seed = "e86e2696c85ed065117e3ef82ff5570e";
      const decks = {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_bit_denial_lock"),
      };
      const experiment = {
        mode: "evaluate",
        scope: "portfolio",
        positionPlanning: true,
        continuation: "bind",
        purposeCredits: true,
        evaluate: evaluateDeterministicCorpStrategy,
      } as const;
      const original = run(experiment, seed, decks, 21);
      const missing = original.batch.positionReviews!.find(
        (r) =>
          r.reason === "not_offered" &&
          r.type === "install_card" &&
          r.target === "hq",
      )!;
      expect(missing).toMatchObject({ matched: false, cost: 1 });
      const revised = run(
        { ...experiment, followUpOffers: true },
        seed,
        decks,
        21,
      );
      const reviewed = revised.batch.positionReviews!.find(
        (r) => r.index === missing.index,
      )!;
      expect(reviewed).toMatchObject({
        source: missing.source,
        target: missing.target,
        matched: true,
        installation: { stage: "offered", provider: "defense" },
      });
      expect(revised.game.actionSequence.slice(0, missing.index)).toEqual(
        original.game.actionSequence.slice(0, missing.index),
      );
      const choice = revised.choices.find((c) => c.index === reviewed.index)!;
      const binding = choice.bindings[choice.selected]!;
      expect(binding.action).toBe(reviewed.installation!.action);
      expect(choice.options[choice.selected]!.provider).toBe("defense");
      expect(
        revised.batch.study.agendaWindows.find(
          (w) => w.actionIndex === reviewed.index,
        )?.resolution,
      ).toMatchObject({
        kind: "plan",
        actionId: binding.action,
        planId: binding.plan,
        candidateId: binding.candidate,
        stateVersion: choice.version,
      });
      const tied = run(
        { ...experiment, followUpOffers: true, resolveTies: true },
        seed,
        decks,
        21,
      );
      const change = tied.batch.positionReviews!.find(
        (r) => r.reason === "safer_tie" && r.target === "hq",
      )!;
      expect(change).toMatchObject({ matched: false, advantage: 0 });
      const comparison = tied.choices.find((c) => c.index === change.index)!;
      const chosen = comparison.options[comparison.selected]!,
        requested = comparison.options[change.offered!]!;
      expect(chosen.site).toBe(requested.site);
      expect(chosen.protection!.access).toEqual(requested.protection!.access);
      expect(chosen.protection!.rez).toBeLessThan(requested.protection!.rez);
    },
  );
  const followUp = {
    mode: "evaluate",
    scope: "portfolio",
    positionPlanning: true,
    purposeCredits: true,
    continuation: "bind",
    evaluate: evaluateDeterministicCorpStrategy,
  } as const;

  it(
    "does not forecast a second new remote after the first fort was built",
    { timeout: 120000 },
    () => {
      const initial = "1b06e82190c5d6523990756e8707fbd3";
      const decks = {
        corp: deck("standard_corp_chrome_rush_bureau"),
        runner: deck("standard_runner_ice_destruction_runner"),
      };
      const previous = run(followUp, initial, decks, 47, "firstFort");
      const revised = run(
        { ...followUp, followUpOffers: true },
        initial,
        decks,
        47,
        "firstFort",
      );
      const request = previous.batch.positionReviews!.find(
        (r) => r.index === 46,
      )!;
      expect(request).toMatchObject({
        goal: "remote",
        reason: "not_offered",
        type: "install_card",
        target: "new_remote",
      });
      const before = previous.choices.find((c) => c.index === request.origin)!;
      const after = revised.choices.find((c) => c.index === request.origin)!;
      expect(before.bindings[before.selected]!.site).toBe("new_remote");
      expect(revised.game.actionSequence.slice(0, request.origin)).toEqual(
        previous.game.actionSequence.slice(0, request.origin),
      );
      const first = after.bindings.findIndex(
        (b) => b.action === before.bindings[before.selected]!.action,
      );
      expect(first).toBeGreaterThanOrEqual(0);
      expect(after.options[first]!.outlook!.steps[1]?.type).not.toBe(
        "install_card",
      );
      expect(
        revised.batch.positionReviews!.some(
          (r) =>
            r.index === request.index &&
            r.source === request.source &&
            r.target === request.target,
        ),
      ).toBe(false);
    },
  );

  it(
    "retains the physical agenda requested after funding even with equivalent strategic features",
    { timeout: 120000 },
    () => {
      const revised = run(
        { ...followUp, followUpOffers: true },
        "e9fbe9f400f948262722ce1708a7ed36",
        {
          corp: deck("standard_corp_dr_dreffs_letzte_visite"),
          runner: deck("standard_runner_trq19_a2_1"),
        },
        90,
      );
      const checked = revised.batch.positionReviews!.find(
        (r) => r.index === 89,
      )!;
      expect(checked).toMatchObject({
        goal: "economy",
        matched: true,
        installation: { provider: "score", stage: "offered" },
      });
      const choice = revised.choices.find((c) => c.index === checked.index)!;
      const plans = choice.bindings.filter(
        (b, i) =>
          b.site === checked.target && choice.options[i]!.provider === "score",
      );
      expect(new Set(plans.map((b) => b.action)).size).toBeGreaterThan(1);
      expect(choice.bindings[choice.selected]!.action).toBe(
        checked.installation!.action,
      );
    },
  );

  const receipts = {
    ...followUp,
    followUpOffers: true,
    resolveTies: true,
    incomeActions: true,
  } as const;
  it(
    "explains the private comparison without changing inputs, selection, execution or replay",
    { timeout: 120000 },
    () => {
      const config = {
        ...receipts,
        earlyDefense: true,
        defenseVariants: true,
        planReview: true,
        goalPressure: true,
      } as const;
      const decks = {
        corp: deck("standard_corp_chrome_rush_bureau"),
        runner: deck("standard_runner_ice_destruction_runner"),
      };
      const seed = "287f9f4687a0b3be5a4e734337bc889c";
      function sample(explain: boolean) {
        const inputs: CorpStrategicInput[] = [];
        const result = run(
          {
            ...config,
            ...(explain ? { explainDecisions: true as const } : {}),
            evaluate(input) {
              inputs.push(input);
              return evaluateDeterministicCorpStrategy(input);
            },
          },
          seed,
          decks,
          48,
          "hqFirst",
        );
        return { ...result, inputs };
      }
      const control = sample(false),
        traced = sample(true);
      expect(control.batch.windows.every((w) => !("observation" in w))).toBe(
        true,
      );
      expect(() => explainCorpDecisions(control.batch)).toThrow(
        "missing_or_stale_observation",
      );
      expect(traced.inputs).toEqual(control.inputs);
      expect(traced.choices).toEqual(control.choices);
      expect(traced.batch.study.agendaWindows).toEqual(
        control.batch.study.agendaWindows,
      );
      expect(traced.game.finalStateHash).toBe(control.game.finalStateHash);
      const windows = explainCorpDecisions(traced.batch);
      expect(windows.length).toBe(traced.batch.study.agendaWindows.length);
      expect(
        windows.some((w) => w.decision?.block && !w.decision.evaluated),
      ).toBe(true);
      expect(
        windows.some((w) =>
          w.decision?.options.some((o) => o.binding.additionalDefense),
        ),
      ).toBe(true);
      expect(windows.some((w) => w.observation.previews.length)).toBe(true);
      const forecast = windows.flatMap((w) =>
        w.observation.previews.flatMap((p) => p.position?.agendaWindow ?? []),
      );
      expect(forecast.length).toBeGreaterThan(0);
      for (const result of forecast) {
        expect(result.version).toBeGreaterThan(result.from);
        for (const site of result.sites) {
          expect(site.firstMarker).toBe(
            site.markers > 0 &&
              (site.prior === null || site.prior.markers === 0),
          );
          if (result.unresolved !== null) expect(site.access).toBeNull();
        }
      }
      const bound = forecast[0]!;
      bound.from++;
      expect(() => explainCorpDecisions(traced.batch)).toThrow(
        "corp_explanation:agenda_site_binding",
      );
      bound.from--;
      const owner = traced.batch.windows.find((w) =>
        w.planOffers?.trace.some((t) => t.stage === "score_discovery"),
      )!;
      const claim = owner.planOffers!.trace.find(
        (t) => t.stage === "score_discovery",
      )!;
      const origin = claim.scoreOrigin!;
      expect(origin).toBeGreaterThanOrEqual(0);
      claim.scoreOrigin = owner.domain!.discovered.length;
      expect(() => explainCorpDecisions(traced.batch)).toThrow(
        "corp_explanation:score_origin",
      );
      claim.scoreOrigin = origin;
      const pair = windows.find((w) => w.index === 29)!.observation
        .windowPairs[0]!;
      expect(pair).toMatchObject({
        version: 29,
        reserve: 3,
        wait: { knowledge: "known", maximum: 0, rez: 2 },
        install: { knowledge: "known", maximum: 2, rez: 0 },
      });
      pair.version++;
      expect(() => explainCorpDecisions(traced.batch)).toThrow(
        "corp_explanation:agenda_window_binding",
      );
      pair.version--;
      expect(
        windows.some((w) => w.decision?.options.some((o) => o.contributions)),
      ).toBe(true);
      expect(windows.some((w) => w.decision?.linear?.basic.rows)).toBe(true);
      expect(windows.some((w) => w.decision?.linear?.search)).toBe(true);
      for (const w of windows) {
        const d = w.decision;
        if (!d) continue;
        expect(d.origins).toHaveLength(10);
        if (!d.evaluated) expect(d.linear).toBeNull();
        const draft = d.linear?.basic;
        if (draft?.rows) {
          expect(d.open).toEqual([]);
          const search = d.linear!.search!;
          expect(search.groups).toHaveLength(d.options.length);
          for (const group of search.groups) {
            const recorded = group.entries.find(
              (r) => r.index === group.retained,
            )!;
            expect(recorded.value).toBe(draft.rows[group.option]!.total);
            expect(group.highest).toBe(
              Math.max(...group.entries.map((r) => r.value)),
            );
            expect(group.first).toBe(group.leaders[0]);
            expect(group.gain).toBeGreaterThanOrEqual(0);
            for (const index of group.open)
              expect(
                w.observation.previews[index]!.position?.after.attack,
              ).toBeNull();
          }
          expect(draft.rows).toHaveLength(d.options.length);
          for (const row of draft.rows) {
            const option = d.options[row.index]!;
            expect(option.after!.window).toBe("measured");
            const before = draft.origin ? option.before!.free : 0;
            expect(row.components.liquidity).toBe(
              Math.min(2, option.after!.free) - Math.min(2, before),
            );
            expect(
              Object.values(row.components).reduce((a, b) => a + b, 0),
            ).toBe(row.total);
          }
        }
        for (const p of w.observation.previews) {
          expect(p.followUps.length).toEqual(p.path.length - 1);
          expect(d.options[p.option]).toBeDefined();
          if (p.value === null) expect(p.position).toBeUndefined();
          else
            expect(
              Object.values(p.position!.contributions).reduce(
                (a, b) => a + b,
                0,
              ),
            ).toBe(p.value);
        }
        expect(w.candidates.some((c) => c.outcome === "not_observed")).toBe(
          false,
        );
        if (d.evaluated)
          expect(d.options[d.selected]!.binding.action).toBe(
            w.execution.action,
          );
        for (const o of d.options) {
          if (d.evaluated) expect(o.adjustment).toBe(0);
          if (d.open.length || !d.evaluated) expect(o.contributions).toBeNull();
          if (o.contributions)
            expect(
              Object.values(o.contributions).reduce((a, b) => a + b, 0),
            ).toEqual(o.value);
        }
      }
      const bad = windows
        .flatMap((w) => w.observation.previews)
        .find((p) => p.position)!;
      const original = bad.value!;
      bad.value = original + 1;
      expect(() => explainCorpDecisions(traced.batch)).toThrow(
        "corp_explanation:preview_binding",
      );
      bad.value = original;
      const version = traced.batch.windows[0]!.observation!;
      version.version++;
      expect(() => explainCorpDecisions(traced.batch)).toThrow(
        "stale_observation",
      );
    },
  );
  it(
    "compares two HQ funding recipients and liquidity, then executes exactly one basic credit",
    { timeout: 120000 },
    () => {
      const initial = "1b06e82190c5d6523990756e8707fbd3";
      const index = 32;
      const decks = {
        corp: deck("standard_corp_chrome_rush_bureau"),
        runner: deck("standard_runner_ice_destruction_runner"),
      };
      const config = {
        ...receipts,
        earlyDefense: true,
        defenseVariants: true,
        planReview: true,
        goalPressure: true,
        explainDecisions: true,
      } as const;
      const expanded = { ...config, fundingPurposes: true } as const;
      const baseline = run(config, initial, decks, index + 2, "hqFirst");
      const trial = run(expanded, initial, decks, index + 2, "hqFirst");
      const previous = baseline.choices.find((c) => c.index === index)!;
      expect(previous.block).toBe("single_purpose");
      const calls = trial.choices.filter((c) => c.values);
      const call = calls.findIndex((c) => c.index === index);
      expect(call).toBeGreaterThanOrEqual(0);
      const choice = calls[call]!;
      const command = previous.bindings[previous.selected]!.action;
      expect(choice.bindings).toHaveLength(3);
      expect(new Set(choice.bindings.map((b) => b.action))).toEqual(
        new Set([command]),
      );
      expect(new Set(choice.bindings.map((b) => b.invocation)).size).toBe(1);
      expect(new Set(choice.bindings.map((b) => b.need)).size).toBe(3);
      expect(
        new Set(choice.bindings.flatMap((b) => b.fundedCard?.copy ?? [])).size,
      ).toBe(2);
      const targets = choice.options.map((o) => o.funding!.target);
      expect(targets).toEqual(expect.arrayContaining([2, 4, 5]));
      const small = targets.indexOf(2);
      expect(targets[choice.reference]).toBe(4);
      expect(choice.selected).toBe(choice.reference);
      expect(choice.values).toEqual([9, 9, 9]);
      expect(choice.options[targets.indexOf(5)]!.funding!.kind).toBe(
        "liquidity",
      );
      let nodes = 0;
      for (const o of choice.options) {
        expect(o.funding).toMatchObject({ gain: 1, balance: 2 });
        const preview = o.outlook!;
        expect(preview.steps[0]).toMatchObject({
          type: "gain_credit",
          cashAfter: 2,
          clicksAfter: 2,
        });
        nodes += preview.nodes;
        if (o.funding!.kind === "defense") {
          expect(o.site).toBe("hq");
          expect(
            preview.review!.refused.some(
              (r) => r.reason === "defense_recipient_changed",
            ),
          ).toBe(true);
        }
      }
      expect(nodes).toBeLessThanOrEqual(24);
      let current = 0;
      const changed = run(
        {
          ...expanded,
          evaluate(input) {
            if (current++ !== call)
              return evaluateDeterministicCorpStrategy(input);
            expect(input.alternatives).toEqual(choice.options);
            for (const b of choice.bindings) {
              if (b.fundedCard)
                expect(JSON.stringify(input)).not.toContain(b.fundedCard.copy);
            }
            return input.alternatives.map((_, i) => (i === small ? 10 : 0));
          },
        },
        initial,
        decks,
        index + 2,
        "hqFirst",
      );
      const selected = changed.choices.find((c) => c.index === index)!;
      expect(selected.selected).toBe(small);
      const recipient = choice.bindings[small]!;
      expect(selected.bindings[selected.selected]).toEqual(recipient);
      const windows = explainCorpDecisions(changed.batch);
      const evaluated = windows.find((w) => w.index === index)!.decision!;
      // The evaluator received 9/9/9. Both distinct installations were
      // still present in the preview and lost by one point there.
      for (const o of evaluated.options) {
        if (o.funding!.kind === "liquidity") {
          expect(o.installation).toBeNull();
          continue;
        }
        const r = o.installation!;
        expect(r.retained).toEqual([
          "gain_credit",
          "gain_credit",
          "gain_credit",
        ]);
        expect(r.retainedValue).toBe(9);
        const finished = r.attempts.filter((a) => a.stop === "turn_complete");
        expect(finished.map((a) => a.installStep).sort()).toEqual([2, 3]);
        for (const a of finished) {
          expect(a).toMatchObject({ retained: false, value: 8, gap: 1 });
          expect(a.changes!.reduce((sum, d) => sum + d.difference, 0)).toBe(1);
        }
      }
      expect(windows.find((w) => w.index === index)!.execution).toMatchObject({
        action: command,
        command: "gain_credit",
        resolution: {
          candidateId: recipient.candidate,
          planId: recipient.plan,
        },
      });
      const prefix = (sample: ReturnType<typeof run>) =>
        sample.game.actionSequence
          .slice(0, index + 1)
          .map((a) => a.stateHashAfter);
      expect(prefix(changed)).toEqual(prefix(baseline));
      expect(prefix(trial)).toEqual(prefix(baseline));
      expect(windows.find((w) => w.index === index + 1)).toMatchObject({
        credits: 2,
        clicks: 2,
      });
      // Same command on the next click is no evidence that the old
      // defense order is still offered under that recipient.
      expect(
        trial.batch.positionReviews!.find((r) => r.origin === index),
      ).toMatchObject({ reason: "not_offered", offered: null, matched: true });
    },
  );
  it(
    "submits additional installation paths to one scorer and rechecks the chosen exact copy",
    { timeout: 120000 },
    () => {
      const initial = "1b06e82190c5d6523990756e8707fbd3";
      const index = 32;
      const decks = {
        corp: deck("standard_corp_chrome_rush_bureau"),
        runner: deck("standard_runner_ice_destruction_runner"),
      };
      const config = {
        ...receipts,
        earlyDefense: true,
        defenseVariants: true,
        planReview: true,
        goalPressure: true,
        fundedInstallations: true,
      } as const;
      expect(() => run(config, initial, decks)).toThrow(
        "corp_strategy:experiment_config",
      );
      const expanded = {
        ...config,
        fundingPurposes: true,
        explainDecisions: true,
      } as const;
      const trial = run(expanded, initial, decks, index + 2, "hqFirst");
      const calls = trial.choices.filter((c) => c.values);
      const call = calls.findIndex((c) => c.index === index);
      expect(call).toBeGreaterThanOrEqual(0);
      const choice = calls[call]!;
      expect(choice.options).toHaveLength(3);
      const log = explainCorpDecisions(trial.batch).find(
        (w) => w.index === index,
      )!;
      const paths = log.decision!.paths!;
      const groups = log.decision!.options.map((o) => o.continuations);
      expect(groups).toHaveLength(3);
      for (const group of groups) {
        expect(group!.retained).toBe(2);
        expect(group!.rows.map((r) => r.path.indexOf("install_card"))).toEqual([
          1, 2, -1,
        ]);
        expect(group!.trials).toEqual([
          { rate: 3, values: [8, 8, 9], leaders: [2] },
          { rate: 2, values: [6, 6, 6], leaders: [0, 1, 2] },
          { rate: 1, values: [4, 4, 3], leaders: [0, 1] },
          { rate: 0, values: [2, 2, 0], leaders: [0, 1] },
        ]);
      }
      const gap = log.decision!.reserve!;
      expect(gap.rows).toHaveLength(7);
      expect(gap.trials[0]!.values).toEqual(paths.map((p) => p.value));
      expect(gap.trials[0]!.leaders).toEqual([0, 1, 2]);
      for (const [i, row] of gap.rows.entries()) {
        expect(row.penalty + row.otherFunding).toBe(
          paths[i]!.contributions.funding,
        );
      }
      expect(paths.map((p) => p.value)).toEqual([9, 9, 9, 8, 8, 8, 8]);
      expect(paths.filter((p) => p.selected)).toHaveLength(1);
      expect(paths.filter((p) => p.retained).map((p) => p.slot)).toEqual([
        0, 1, 2,
      ]);
      for (const p of paths.filter((p) => p.additional)) {
        const bound = choice.bindings[p.option]!;
        expect(p.followUps[p.path.indexOf("install_card") - 1]).toEqual({
          source: bound.fundedCard!.copy,
          server: "hq",
        });
      }
      function chooseInstallation(target: number) {
        let current = 0;
        return run(
          {
            ...expanded,
            evaluate(input) {
              if (current++ !== call)
                return evaluateDeterministicCorpStrategy(input);
              expect(input.alternatives).toHaveLength(7);
              for (const b of choice.bindings) {
                if (b.fundedCard)
                  expect(JSON.stringify(input)).not.toContain(
                    b.fundedCard.copy,
                  );
              }
              const scores = input.alternatives.map((o) =>
                o.funding?.target === target &&
                o.outlook?.steps[1]?.type === "install_card"
                  ? 11
                  : 9,
              );
              expect(scores.filter((v) => v === 11)).toHaveLength(1);
              return scores;
            },
          },
          initial,
          decks,
          index + 2,
          "hqFirst",
        );
      }
      const changed = chooseInstallation(2);
      const windows = explainCorpDecisions(changed.batch);
      const w = windows.find((a) => a.index === index)!;
      const selected = w.decision!.paths!.find((p) => p.selected)!;
      expect(w.decision!.options.map((o) => o.continuations)).toEqual(groups);
      expect(w.decision!.reserve).toEqual(gap);
      expect(selected).toMatchObject({
        additional: true,
        value: 11,
        adjustment: 3,
      });
      expect(w.execution.action).toBe(log.execution.action);
      expect(w.execution.hash).toBe(log.execution.hash);
      const review = changed.batch.positionReviews!.find(
        (r) => r.origin === index,
      )!;
      expect(review).toMatchObject({
        index: index + 1,
        type: "install_card",
        source: selected.followUps[0]!.source,
        target: "hq",
      });
      expect(w.decision!.options[selected.option]!.projected![1]!.type).toBe(
        "install_card",
      );
      expect(w.creditUse).toMatchObject({
        target: 2,
        targetReached: true,
        followUp: "target_action",
        affordability: "no_payment",
        next: {
          command: "install_card",
          source: selected.followUps[0]!.source,
          site: "hq",
        },
      });
      expect(review.matched).toBe(true);
      const immediate = w.observation.projectedIce.find(
        (p) => p.option === selected.option && p.path.length === 2,
      )!;
      expect(immediate.quote).toMatchObject({
        credits: 2,
        clicks: 2,
        site: "hq",
        source: selected.followUps[0]!.source,
        routes: [
          {
            install: 0,
            funded: true,
            current: true,
            gap: 0,
            selected: [{ credits: 2 }],
          },
        ],
      });
      expect(
        windows.find((p) => p.index === index + 1)!.observation.requestedIce,
      ).toEqual(immediate.quote);
      // Same first action and board. The other ICE has no currently
      // executable owner route. Never force it from a promising preview.
      const withheld = chooseInstallation(4);
      const other = explainCorpDecisions(withheld.batch).find(
        (a) => a.index === index,
      )!;
      const rejected = other.decision!.paths!.find((p) => p.selected)!;
      expect(rejected.additional).toBe(true);
      expect(rejected.followUps[0]!.source).not.toBe(
        selected.followUps[0]!.source,
      );
      expect(other.execution.hash).toBe(w.execution.hash);
      expect(other.creditUse).toMatchObject({
        target: 4,
        targetReached: false,
        followUp: "further_income",
        next: { command: "gain_credit" },
      });
      expect(
        withheld.batch.positionReviews!.find((r) => r.origin === index),
      ).toMatchObject({
        type: "install_card",
        target: "hq",
        source: rejected.followUps[0]!.source,
        matched: false,
        reason: "not_offered",
        installation: { reason: "owner_signal_without_current_route" },
      });
      const pathEvidence = choice.paths!;
      const later = other.observation.projectedIce.find(
        (p) => p.option === rejected.option && p.path.length === 2,
      )!;
      expect(later.quote).toMatchObject({
        credits: 2,
        clicks: 2,
        site: "hq",
        source: rejected.followUps[0]!.source,
        routes: [
          {
            install: 0,
            disposition: "funding_only",
            funded: false,
            current: false,
            gap: 2,
            selected: [],
            minimum: [{ credits: 4 }],
          },
        ],
      });
      const actual = explainCorpDecisions(withheld.batch).find(
        (p) => p.index === index + 1,
      )!;
      expect(actual.observation.requestedIce).toEqual(later.quote);
      later.quote.version++;
      expect(() => explainCorpDecisions(withheld.batch)).toThrow(
        "corp_explanation:projected_ice_binding",
      );
      const last = log.observation.previews
        .filter((p) => p.option === 0 && p.preferred)
        .at(-1)!;
      last.preferred = false;
      expect(() => explainCorpDecisions(trial.batch)).toThrow(
        "corp_reserve:search_binding",
      );
      last.preferred = true;
      pathEvidence.selected[0] = pathEvidence.selected[1]!;
      expect(() => explainCorpDecisions(trial.batch)).toThrow(
        "corp_explanation:path_selection",
      );
    },
  );
  const measuredConfig = {
    ...receipts,
    earlyDefense: true,
    defenseVariants: true,
    planReview: true,
    goalPressure: true,
    explainDecisions: true,
  } as const;
  it(
    "keeps the protection draw inventory and horizon outside the evaluator and before the blind draw",
    { timeout: 120000 },
    () => {
      const start = "741b94cf8371a8e40381106bbe6bb3ee";
      const decks = {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_rnd_interface_dig"),
      };
      const { explainDecisions: _trace, ...config } = measuredConfig;
      function collect(explain: boolean, firstClick = false) {
        const inputs: CorpStrategicInput[] = [];
        const data = run(
          {
            ...config,
            ...(firstClick ? { firstClick: true as const } : {}),
            ...(explain ? { explainDecisions: true as const } : {}),
            evaluate(input) {
              inputs.push(input);
              return evaluateDeterministicCorpStrategy(input);
            },
          },
          start,
          decks,
          16,
        );
        return { ...data, inputs };
      }
      const old = collect(false),
        current = collect(true);
      expect(current.inputs).toEqual(old.inputs);
      expect(current.inputs.length).toBeGreaterThan(0);
      expect(current.game.actionSequence).toEqual(old.game.actionSequence);
      expect(current.choices).toEqual(old.choices);
      const inspect = () =>
        explainCorpDecisions(current.batch).find((w) => w.index === 13)!;
      const w = inspect();
      expect(w.execution.command).toBe("draw_card");
      const trial = collect(true, true);
      expect(trial.game.actionSequence).toEqual(current.game.actionSequence);
      expect(
        trial.inputs.map((input) => ({
          ...input,
          alternatives: input.alternatives.map(
            ({ firstClick: _quote, ...o }) => o,
          ),
        })),
      ).toEqual(current.inputs);
      const compared = explainCorpDecisions(trial.batch).find(
        (v) => v.index === 13,
      )!;
      expect(compared.observation.previews).toEqual(w.observation.previews);
      expect(w.decision?.firstClick).toBeUndefined();
      const click = compared.decision!.firstClick!;
      expect(click).toMatchObject({
        version: 13,
        abstain: "incomplete",
        values: null,
        rows: [
          {
            command: "gain_credit",
            reason: null,
            quote: { effects: { netCreditsAfterKnownAction: 1 } },
          },
          {
            command: "draw_card",
            reason: "information_boundary",
            quote: {
              protection: {
                remaining: 45,
                suitable: 16,
                scoreReserve: 5,
                freeClicks: 2,
                ordinaryInstallUpperBound: 16,
              },
              effects: {
                netCreditsAfterKnownAction: null,
                netHandAfterKnownAction: null,
              },
            },
          },
        ],
      });
      expect(
        click.scenarios.find((s) => s.reason === "score_reserve"),
      ).toMatchObject({
        target: 5,
        scores: [
          { delta: { liquidity: 0, clicks: -3, overload: 0, total: -3 } },
          {
            delta: null,
            handIfOrdinary: 5,
            utilityToTieCredit: 0,
            receiptToMatchCreditCash: 1,
          },
        ],
        leaders: [],
      });
      const frame = current.batch.windows.find(
        (entry) => entry.index === w.index,
      )!;
      expect(explainCreditVsProtectionDraw(frame)).toMatchObject([
        {
          version: 13,
          credit: {
            availableBefore: 8,
            scoreReserve: { status: "already_met" },
          },
          draw: {
            freeClicks: 2,
            inventory: {
              status: "confirmed",
              suitableCopies: 16,
              remaining: 45,
            },
            funding: { status: "open" },
          },
        },
      ]);
      expect(w.protectionDraws).toMatchObject([
        {
          version: 13,
          selected: true,
          fort: "new_remote",
          present: true,
          inventory: "confirmed",
          suitable: 16,
          remaining: 45,
          reconciled: 16,
          hand: 4,
          handAfter: 5,
          capacity: 5,
          clicksAvailable: 2,
          creditReserve: 5,
          sameTurn: true,
          cleanup: false,
          exposed: false,
          cards: 1,
        },
      ]);
      const observed = w.observation.draws[0]!;
      expect(w.protectionDraws[0]!.oneClick).toMatchObject({
        cash: 8,
        creditIndex: 0,
        clicksAfter: 2,
        scoreReserve: {
          target: 5,
          buffer: 3,
          gain: 0,
          firstPositiveExtraCost: 2,
          exactClosureExtraCost: 4,
        },
      });
      const index = w.protectionDraws[0]!.option!;
      expect(w.decision!.options[index]!.stop).toBe("information_boundary");
      expect(w.decision!.immediate![index]!.after).toBeNull();
      expect(w.decision!.coverage!.byOption[index]).toMatchObject({
        visits: 1,
        unknown: 1,
        endings: 0,
        pending: 0,
      });
      const first = w.observation.previews.find((p) => p.visit === 1)!;
      first.visit = 2;
      expect(inspect).toThrow("corp_explanation:search_order");
      first.visit = 1;
      observed.reconciled = null;
      expect(inspect().protectionDraws[0]!.inventory).toBe("unresolved");
      observed.reconciled = 15;
      expect(inspect().protectionDraws[0]!.inventory).toBe("disagrees");
      observed.reconciled = 16;
      observed.sameTurn = false;
      expect(() => inspect()).toThrow(
        "corp_explanation:protection_draw_binding",
      );
      observed.sameTurn = true;
      observed.fort = "hq";
      expect(() => inspect()).toThrow(
        "corp_explanation:protection_draw_binding",
      );
    },
  );
  it(
    "rechecks only the bound agenda in the physical fort opened by its own ICE",
    { timeout: 120000 },
    () => {
      const decks = {
        corp: deck("standard_corp_ivory_bastion"),
        runner: deck("standard_runner_trq25_p2r_1"),
      };
      const probe = (experiment: CorpStrategyExperiment) =>
        run(experiment, "corp-ice-project-32", decks, 36);
      const reference = probe(measuredConfig);
      const trial = probe({ ...measuredConfig, agendaAfterIceAt: 32 });
      expect(trial.game.actionSequence).toEqual(reference.game.actionSequence);
      const b = reference.choices.find((c) => c.index === 32)!;
      const c = trial.choices.find((t) => t.index === 32)!;
      expect(trial.choices.filter((t) => t.agendaAfterIce)).toEqual([c]);
      expect(b.agendaAfterIce).toBeUndefined();
      expect(c.bindings).toEqual(b.bindings);
      expect(b.values).toEqual([-8, -9, -4]);
      expect(c.values).toEqual([-8, -9, 28]);
      expect(c.paths).toBeUndefined();
      expect(c.selected).toBe(2);
      const w = explainCorpDecisions(trial.batch).find((t) => t.index === 32)!;
      expect(w.decision!.agendaAfterIce).toMatchObject([
        {
          option: 2,
          agenda: "c2o6",
          ice: "c2s5",
          fort: "r1",
          requested: "new_remote",
          points: 4,
          quoted: true,
          extra: true,
          reason: null,
          stop: "expanded",
          measured: 2,
          retained: true,
        },
      ]);
      expect(w.observation.previews).toContainEqual(
        expect.objectContaining({
          option: 2,
          path: ["install_card", "install_card"],
          followUps: [{ source: "c2o6", server: "new_remote" }],
          stop: "no_continuation_rank",
        }),
      );
      const previous = reference.batch.windows.find((t) => t.index === 32)!
        .observation!.previews;
      const coverage = w.decision!.coverage!;
      expect(coverage.limit).toBe(24);
      expect(coverage.byDepth[0]).toBe(3);
      expect(coverage.covered).toBe(3);
      expect(coverage.byOption[2]!.endings).toBeGreaterThanOrEqual(2);
      expect(coverage.byOption[2]!.excluded).toBeGreaterThan(0);
      expect(coverage.byDepth.reduce((n, count) => n + count, 0)).toEqual(
        c.options.reduce((n, o) => n + o.outlook!.nodes, 0),
      );
      const priced = previous.filter((p) => p.value !== null);
      expect(
        w.observation.previews
          .filter((p) => p.value !== null)
          .slice(0, priced.length),
      ).toEqual(priced);
      expect(
        c.options.reduce((n, o) => n + o.outlook!.nodes, 0),
      ).toBeLessThanOrEqual(24);
      expect(
        trial.batch.positionReviews!.filter((r) => r.origin === 32),
      ).toMatchObject([
        {
          index: 33,
          type: "install_card",
          source: "c2o6",
          target: "r1",
          reason: "continued",
          matched: true,
        },
        { index: 34, type: "advance_card", reason: "priority", matched: true },
      ]);
      c.agendaAfterIce![0]!.fort = "r2";
      expect(() => explainCorpDecisions(trial.batch)).toThrow(
        "corp_explanation:agenda_after_ice_binding",
      );
    },
  );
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
      const endingsAt = 33;
      const decks = {
        corp: deck("standard_corp_chrome_rush_bureau"),
        runner: deck("standard_runner_ice_destruction_runner"),
      };
      const config = { ...measuredConfig, endingsAt };
      const probe = (experiment: CorpStrategyExperiment) =>
        run(experiment, initial, decks, endingsAt + 2, "hqFirst");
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
      expect(paths).toHaveLength(3);
      expect(new Set(paths.map((p) => p.preview)).size).toBe(paths.length);
      const extra = paths.find((p) => p.additional)!;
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
      const fake = choice.paths!.extra[0]!.followUps[0]!;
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
      // The installation must displace one projected payout. Check the
      // review at the actual installation, whichever click it occupies.
      const actions = revised.game.actionSequence.slice(97, 99);
      expect(actions.map((a) => a.actionType).sort()).toEqual([
        "activated_card_ability",
        "install_card",
      ]);
      const installation = actions.findIndex((a) => a.actionType === "install_card");
      expect(actions[installation]!.corpNewRemoteCreated).toBe(true);
      expect(
        revised.batch.positionReviews!.find((r) => r.index === 97 + installation),
      ).toMatchObject({
        origin: 96,
        type: "activated_card_ability",
        reason: "protected",
        matched: false,
      });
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
    "shares the remote investment budget between a new and a reusable fort",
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
      expect(
        remote.some((o) =>
          o.outlook!.review!.refused.some(
            (r) => r.reason === "remote_investment_used",
          ),
        ),
      ).toBe(true);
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
    "uses only operation variants that have an owner after the credit step",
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
        195,
      );
      const c = r.choices.find((x) => x.index === 192)!;
      expect(
        c.options.some((o) =>
          o.outlook!.review!.refused.some(
            (r) => r.reason === "no_current_operation_route",
          ),
        ),
      ).toBe(true);
      const follow = r.batch.positionReviews!.find((q) => q.index === 193);
      expect(follow).toBeDefined();
      expect(follow!.reason).not.toBe("not_offered");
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
      simulateAiGame({ replayPolicy: "always", ...setup, corpStrategyExperiment: { mode: "observe" } }),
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
