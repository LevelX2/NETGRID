import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { describe, expect, it } from "vitest";
import { creditUse } from "../plans/corp-credit-use";
import { runnerBlindRdCut } from "../runner/run-window/run-window-optional-choices";
import { runnerRetryBudget } from "../plans/corp-protection-horizon";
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
  type CorpStrategicInput,
  type CorpStrategyBatch,
} from "../simulation";
import { deck, seed, setup, run } from "./corp-strategy-choice.test-support";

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
      // Equal value may have a different index in a fresh comparison.
      // The confirmed continued step, not the tie-breaking slot, is the contract.
      expect(changed.advantage).toBe(0);
      const watched = watch.game.actionSequence[changed.index]!;
      const bound = bind.game.actionSequence[changed.index]!;
      expect(watched.actionType).toBe("gain_credit");
      expect(bound).toMatchObject({
        actionType: "install_card",
        corpNewRemoteCreated: true,
        installPlacement: "ice",
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const confirmed = bind.batch.study.agendaWindows.find(
        (w) => w.actionIndex === changed.index,
      )!;
      expect(confirmed).toMatchObject({
        actionType: "install_card",
        stateVersion: bound.stateVersionBefore,
        stateHashAfter: bound.stateHashAfter,
        selection: "direct",
      });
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
    let lastRunnerDeck: AiDeckStrategyDeckSnapshot | undefined;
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
      testOnlyDecisionCheckpointCapture: {
        actionIndices: [40],
        capture(frame) {
          expect(frame.side).toBe("runner");
          lastRunnerDeck = frame.deckSnapshot;
        },
      },
      diagnosticAppliedActionCapture({ input: preceding, actionIndex, stateAfter: boundary }) {
        // The authored 42-command prefix opens the real choice at its final
        // boundary. Evaluate precisely that choice with the live simulation
        // context rather than extending free play to another arbitrary cap.
        if (actionIndex !== 41) return;
        expect(lastRunnerDeck?.side).toBe("runner");
        const stateBefore = structuredClone(boundary);
        expect(stateBefore.stateVersion).toBe(42);
        expect(stateBefore.run).toMatchObject({ runId: 39, attackedServerId: "rd" });
        expect(stateBefore.pendingChoice).toMatchObject({
          side: "runner", sourceCardDefinitionId: 253,
          stateVersion: 42, visibility: "hidden_info_barrier",
        });
        expect(preceding.decisionId.endsWith(":41:corp")).toBe(true);
        const scope = preceding.decisionId.slice(0, -":41:corp".length);
        const input = buildAiDecisionInput(stateBefore, "runner", {
          difficulty: setup.runnerDifficulty,
          actionNumber: 42,
          decisionId: scope + ":42:runner",
          profileId: `runner-ai-v0.9-${setup.runnerDifficulty}`,
          ownDeckSnapshot: lastRunnerDeck!,
        });
        const choice = input.playerView.pendingChoice!;
        expect(choice.source.startsWith("pre_access.top_rd_reorder:")).toBe(true);
        const decision = chooseAiAction(input, simulationEngineRuntimeOptions(stateBefore, "corp"));
        const legalAction = input.legalActions.find(a => a.actionId === decision.actionId)!;
        expect(legalAction).toMatchObject({
          type: "resolve_choice", side: "runner", expiresAtStateVersion: 42,
          choiceRequirements: [expect.objectContaining({ choiceId: choice.choiceId })],
        });
        expect(decision.selectedChoices?.choiceId).toBe(choice.choiceId);
        const result = applyAction(stateBefore, {
          matchId: stateBefore.matchId,
          side: "runner",
          actionId: legalAction.actionId,
          clientKnownStateVersion: stateBefore.stateVersion,
          selectedChoices: decision.selectedChoices!,
        });
        if (!result.ok) throw Error(result.error.message);
        const stateAfter = result.state;
        const replay = replayEvents(stateBefore, [result.event]);
        expect(replay.ok).toBe(true);
        expect(hashState(replay.state)).toBe(hashState(stateAfter));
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
});
