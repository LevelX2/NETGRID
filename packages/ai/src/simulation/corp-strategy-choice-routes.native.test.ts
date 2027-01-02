import {
  applyAction,
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  apply,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { buildPlanningStateIdentity } from "../plans/turn-planning-contracts";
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
      const before = original.choices.find((c) => c.index === 45)!;
      const slot = before.bindings.findIndex((b) => b.additionalDefense && b.need);
      expect(slot).toBeGreaterThanOrEqual(0);
      const link = before.bindings[slot]!;
      expect(link.site).toBe("new_remote");
      expect(link.root).not.toBe(link.plan);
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
          actionIndex: before.index,
          evaluate: (x) => x.alternatives.map((_, j) => Number(j === slot)),
        },
        gameSeed,
        decks,
        71,
      );
      expect(
        changed.batch.study.agendaWindows.find((w) => w.actionIndex === before.index),
      ).toMatchObject({
        actionId: link.action,
        resolution: { candidateId: link.candidate, planId: link.plan },
      });
      expect(
        changed.game.actionSequence.slice(0, before.index).map((x) => x.stateHashAfter),
      ).toEqual(
        original.game.actionSequence.slice(0, before.index).map((x) => x.stateHashAfter),
      );
      expect(changed.game.actionSequence[before.index]!.stateHashAfter).not.toBe(
        original.game.actionSequence[before.index]!.stateHashAfter,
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
    // Controlled native continuation: the preceding free-play strategy is not
    // part of this choice's contract. Install the actual source and initiate
    // the R&D run using current legal Engine offers.
    const runnerDeck = {
      ...MECHANIC_SMOKE_DECKS.runAccess.runner,
      cards: [
        { id: 253, quantity: 1 },
        ...MECHANIC_SMOKE_DECKS.runAccess.runner.cards.filter(
          (c) => c.id !== 253,
        ),
      ],
    };
    let state = toRunnerTurn(
      createGameAfterSetup({
        matchId: "native-blind-rd-cut-binding",
        seed: "native-blind-rd-cut-binding",
        runnerDeck,
        corpDeck: MECHANIC_SMOKE_DECKS.runAccess.corp,
      }),
    );
    state.runner.credits = 20;
    state.runner.memoryLimit = 8;
    const source = moveRunnerCardCopyToGrip(state, 253);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    );
    const options = {
      difficulty: setup.runnerDifficulty,
      ownDeckSnapshot: {
        deckSnapshotId: "native-blind-rd-cut-runner",
        side: "runner" as const,
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    };
    const opening = buildAiDecisionInput(state, "runner", options);
    const rdRun = opening.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!;
    expect(rdRun).toBeDefined();
    // Constrain the prior decision to the real R&D run so that it supplies
    // a genuine PlanExecutionOrigin; free run-target selection is not tested.
    const controlled = {
      ...opening,
      legalActions: [rdRun],
      playerView: { ...opening.playerView, legalActions: [rdRun] },
    };
    controlled.planningStateIdentity = buildPlanningStateIdentity(controlled);
    const runDecision = chooseAiAction(
      controlled,
      simulationEngineRuntimeOptions(state, "runner"),
    );
    expect(runDecision.actionId).toBe(rdRun.actionId);
    expect(runDecision.fallbackUsed || runDecision.timeoutUsed).toBe(false);
    const stateBefore = apply(state, "runner", (a) => a.actionId === runDecision.actionId);
    expect(stateBefore.run).toMatchObject({ attackedServerId: "rd" });
    expect(stateBefore.pendingChoice).toMatchObject({
      side: "runner",
      sourceCardDefinitionId: 253,
      stateVersion: stateBefore.stateVersion,
      visibility: "hidden_info_barrier",
    });
    const input = buildAiDecisionInput(stateBefore, "runner", options);
    const choice = input.playerView.pendingChoice!;
    expect(choice.source.startsWith("pre_access.top_rd_reorder:")).toBe(true);
    const decision = chooseAiAction(
      input,
      simulationEngineRuntimeOptions(stateBefore, "corp"),
    );
    const legalAction = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(legalAction).toMatchObject({
      type: "resolve_choice",
      side: "runner",
      expiresAtStateVersion: stateBefore.stateVersion,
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
  });
  it("accounts for every registered Corp owner, including execution and turn completion", () => {
    expect(Object.keys(corpStrategicRoles).sort()).toEqual(
      CORP_TURN_PLANNING_MODULE_COVERAGE.map((x) => x.moduleId).sort(),
    );
    expect(new Set(Object.values(corpStrategicRoles)).size).toBe(
      CORP_TURN_PLANNING_MODULE_COVERAGE.length,
    );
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
