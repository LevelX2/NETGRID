import { expect, it } from "vitest";
import { getLegalActions, validateGameState } from "@netgrid/engine";
import {
  emptyRunnerGripForTest,
  installRunnerResourceForTest,
  installRunnerProgramCopyForTest,
  moveRunnerCardToGrip,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
import { agendaRiskFixture } from "../score/agenda-risk.native.test-support";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { verifyReplay } from "../../simulation/corp-fort.test-support";
import {
  assessCorpAgendaWindowRisk,
  type AgendaRiskNotes,
} from "./corp-agenda-window-risk";

it.each(
  [233, 591].flatMap((breaker) => [
    { breaker, active: false, liquid: 0, maximum: 4 },
    { breaker, active: true, liquid: 0, maximum: 2 },
    { breaker, active: true, liquid: 1, maximum: 4 },
  ]),
)(
  "carries three restricted credits across runs with breaker $breaker, active ICE $active, $liquid extra credit",
  ({ breaker, liquid, active, maximum }) => {
    const layers = breaker === 591 ? 2 : 1;
    let before!: GameState;
    let cloak!: string;
    const game = agendaRiskFixture({
      name: "repeat-credit-" + breaker,
      runnerDeckCards: [
        { id: breaker, quantity: 20 },
        { id: 223, quantity: 20 },
      ],
      handIceCount: layers - 1,
      agendaCount: 2,
      agendasInHq: 2,
      iceDefinitionId: breaker === 233 ? 457 : 456,
      initializeRunner(s) {
        emptyRunnerGripForTest(s);
        installRunnerProgramCopyForTest(s, breaker);
        cloak = moveRunnerCardToGrip(s, 223);
        s.runner.credits = 7 + liquid + (active ? layers - 1 : 0);
        before = structuredClone(s);
      },
    });
    const any = () => true;
    const run = () =>
      game.perform("start_run", (a) => a.payload?.serverId === "hq", "runner");
    const pass = () => {
      game.perform("break_subroutine", any, "runner");
      game.perform("continue_run", any, "runner");
      game.perform("continue_run", any, "runner");
    };
    for (let n = 0; n < layers; n++) game.installIce("hq");
    game.perform("end_turn");
    // Make the protection decision observable before the measured turn.
    // The failed approach does not touch either agenda or the new pool.
    if (active) {
      run();
      game.perform("rez_ice");
      if (layers === 2) {
        pass();
        game.perform("rez_ice");
      }
      game.perform("continue_run", any, "runner");
      expect(game.state.run).toBeUndefined();
      game.perform("end_turn", any, "runner");
      game.perform("mandatory_draw");
      game.installIce("archives");
      game.perform("end_turn");
    }
    game.perform("install_card", (a) => a.source === cloak, "runner");
    game.perform("draw_card", any, "runner");
    const pool = () =>
      game
        .input()
        .playerView.opponent.rig!.find((c) => c.definitionId === 223)!
        .counterDisplays!.find((d) => d.creditPool)!.amount;
    const risk = () => assessCorpAgendaWindowRisk(game.input());
    const steal = () => {
      game.perform("access_card", any, "runner");
      game.perform("steal_agenda", any, "runner");
    };
    expect(pool()).toBe(3);
    expect(game.state.runner.clicks).toBe(2);
    expect(game.state.runner.credits).toBe(liquid);
    const notes: AgendaRiskNotes = new WeakMap();
    notes.economy = new WeakMap();
    const initial = assessCorpAgendaWindowRisk(
      game.input(),
      0,
      undefined,
      notes,
    );
    expect(initial).toEqual(risk());
    const measured = notes.economy.get(initial)!;
    if (active) {
      const first = measured.direct.get("hq")!;
      expect(first.steps[0]!.pools?.nonNoisy).toBe(2);
      expect(measured.maximum?.steps).toHaveLength(liquid ? 2 : 1);
      if (liquid)
        expect(measured.maximum!.steps[1]).toMatchObject({
          cashSpent: 1,
          pools: { nonNoisy: 1 },
        });
      expect(first.creditsLeft).toBe(liquid);
      expect(first.steps[0]!.cashSpent).toBe(0);
    }
    if (!active) {
      expect(initial).toMatchObject({ jointRezCredits: 0 });
      for (let attack = 0; attack < 2; attack++) {
        run();
        for (let i = 0; i < layers; i++) {
          game.perform("decline_rez");
          game.perform("continue_run", any, "runner");
        }
        steal();
      }
      expect(pool()).toBe(3);
    } else {
      run();
      for (let n = 0; n < layers; n++) {
        if (breaker === 233) game.perform("pump_breaker", any, "runner");
        pass();
      }
      steal();
      expect(pool()).toBe(1);
      expect(game.state.runner.credits).toBe(liquid);
      expect(risk()).toMatchObject({
        knowledge: "known",
        runnerClicks: 1,
        maximumAccessiblePoints: maximum - 2,
      });
      run();
      if (breaker === 233) game.perform("pump_breaker", any, "runner");
      else pass();
      if (liquid) {
        pass();
        steal();
      } else {
        expect(
          getLegalActions(game.state, "runner").some(
            (a) => a.type === "break_subroutine",
          ),
        ).toBe(false);
        game.perform("continue_run", any, "runner");
        expect(game.state.run).toBeUndefined();
      }
      expect(game.state.runner.credits).toBe(0);
    }
    expect(game.state.runner.scoreArea.length * 2).toBe(maximum);
    expect(validateGameState(before).ok).toBe(true);
    expect(validateGameState(game.state).ok).toBe(true);
    verifyReplay(before, game.state);
    expect(initial).toMatchObject({
      knowledge: "known",
      maximumAccessiblePoints: maximum,
      conditionalPointExposure: maximum,
    });
  },
);

it("does not copy a spent strength source into a recovered rig", () => {
  let before!: GameState;
  let card!: string;
  const game = agendaRiskFixture({
    name: "repeat-prepared-consumption",
    runnerDeckCards: [233, 666, 377, 591].map((id) => ({ id, quantity: 10 })),
    agendaCount: 2,
    agendasInHq: 2,
    handIceCount: 0,
    iceDefinitionId: 457,
    initializeRunner(s) {
      installRunnerProgramCopyForTest(s, 233);
      installRunnerProgramCopyForTest(s, 666);
      installRunnerResourceForTest(s, 377);
      card = moveRunnerCardToGrip(s, 591);
      s.runner.grip = s.runner.grip.filter((id) => id !== card);
      s.runner.heap.push(card);
      s.cardInstances[card]!.zone = { side: "runner", zone: "heap" };
      s.runner.credits = 12;
      before = structuredClone(s);
    },
  });
  game.installIce("hq");
  game.perform("end_turn");
  const input = game.input();
  expect(
    visibleRunnerHeapBreakerPreparations(input, 2, { atRunnerTurnStart: true }),
  ).not.toHaveLength(0);
  expect(assessCorpAgendaWindowRisk(input)).toMatchObject({
    knowledge: "unknown",
    reason: "cross_run_prepared_consumption",
  });
  game.perform(
    "activated_card_ability",
    (a) => game.state.cardInstances[a.source]?.definitionId === 377,
    "runner",
  );
  game.perform("install_card", (a) => a.source === card, "runner");
  expect(assessCorpAgendaWindowRisk(game.input())).toMatchObject({
    knowledge: "known",
    runnerClicks: 2,
    maximumAccessiblePoints: 4,
  });
  expect(validateGameState(before).ok).toBe(true);
  expect(validateGameState(game.state).ok).toBe(true);
  verifyReplay(before, game.state);
});

it("separates a run-triggered source from a pool fixed for the turn", () => {
  let before!: GameState;
  let card!: string;
  const game = agendaRiskFixture({
    name: "repeat-accumulating-source",
    runnerDeckCards: [233, 1188].map((id) => ({ id, quantity: 20 })),
    agendaCount: 2,
    agendasInHq: 2,
    handIceCount: 0,
    iceDefinitionId: 457,
    initializeRunner(s) {
      installRunnerProgramCopyForTest(s, 233);
      card = moveRunnerCardToGrip(s, 1188);
      s.runner.credits = 12;
      before = structuredClone(s);
    },
  });
  game.installIce("hq");
  game.perform("end_turn");
  const any = () => true;
  game.perform("install_card", (a) => a.source === card, "runner");
  game.perform("start_run", (a) => a.payload?.serverId === "hq", "runner");
  game.perform("rez_ice");
  game.perform("continue_run", any, "runner");
  expect(game.state.run).toBeUndefined();
  const input = game.input();
  expect(
    input.playerView.opponent.rig!.find((c) => c.definitionId === 1188)!
      .counterDisplays,
  ).toContainEqual(
    expect.objectContaining({
      amount: 3,
      creditPool: expect.objectContaining({
        runStartQuote: expect.objectContaining({ amount: 4, creditGain: 1 }),
      }),
    }),
  );
  expect(assessCorpAgendaWindowRisk(input)).toMatchObject({
    knowledge: "unknown",
    reason: "cross_run_pool_refresh",
  });
  game.perform("draw_card", any, "runner");
  expect(assessCorpAgendaWindowRisk(game.input())).toMatchObject({
    knowledge: "known",
    runnerClicks: 1,
    maximumAccessiblePoints: 2,
  });
  expect(validateGameState(before).ok).toBe(true);
  expect(validateGameState(game.state).ok).toBe(true);
  verifyReplay(before, game.state);
});

it.each([
  { cash: 4, clicks: 2, maximum: 2 },
  { cash: 5, clicks: 2, maximum: 4 },
  { cash: 4, clicks: 4, maximum: 6 },
])(
  "checks Iris again with the unspent part of $cash credits over $clicks runs",
  ({ cash, clicks, maximum }) => {
    let before!: GameState;
    const game = agendaRiskFixture({
      name: `repeat-iris-${cash}-${clicks}`,
      runnerProgramId: 233,
      agendaCount: clicks,
      agendasInHq: clicks,
      handIceCount: 0,
      iceDefinitionId: 659,
      initializeRunner(s) {
        s.runner.credits = cash;
        before = structuredClone(s);
      },
    });
    game.installIce("hq");
    game.perform("end_turn");
    const any = () => true;
    while (game.state.runner.clicks > clicks)
      game.perform("draw_card", any, "runner");
    const risk = () => assessCorpAgendaWindowRisk(game.input());
    const initial = risk();
    for (let n = 0; n < 2; n++) {
      const stop = n === 1 && cash === 4;
      game.perform("start_run", (a) => a.payload?.serverId === "hq", "runner");
      if (n === 0) game.perform("rez_ice");
      game.perform("continue_run", any, "runner");
      const { action, decision } = game.decide();
      expect(decision.selectedChoices?.selectedOptionIds).toEqual([
        stop ? "maintenance" : "normal",
      ]);
      game.apply(action, decision.selectedChoices);
      expect(
        game.state.pendingChoice?.options.find((option) => option.id === "pay")
          ?.metadata?.creditCost,
      ).toBe(stop ? 4 : 1);
      game.apply(
        getLegalActions(game.state, "runner").find(
          (a) => a.type === "resolve_choice",
        )!,
        {
          choiceId: game.state.pendingChoice!.choiceId,
          selectedOptionIds: [stop ? "end_run" : "pay"],
        },
      );
      if (stop) {
        expect(game.state.run).toBeUndefined();
      } else {
        game.perform("continue_run", any, "runner");
        game.perform("continue_run", any, "runner");
        game.perform("access_card", any, "runner");
        game.perform("steal_agenda", any, "runner");
      }
      if (n === 0 && clicks === 2)
        expect(risk()).toMatchObject({
          knowledge: "known",
          runnerCredits: cash - 1,
          maximumAccessiblePoints: maximum - 2,
        });
    }
    if (clicks === 4) {
      expect(risk()).toMatchObject({
        knowledge: "known",
        runnerClicks: 2,
        maximumAccessiblePoints: 4,
      });
      for (let n = 0; n < 2; n++) {
        game.perform(
          "start_run",
          (a) => a.payload?.serverId === "hq",
          "runner",
        );
        game.perform("continue_run", any, "runner");
        game.perform("continue_run", any, "runner");
        game.perform("access_card", any, "runner");
        game.perform("steal_agenda", any, "runner");
      }
    }
    expect(game.state.runner.scoreArea.length * 2).toBe(maximum);
    expect(game.state.runner.credits).toBe(3);
    expect(validateGameState(before).ok).toBe(true);
    expect(validateGameState(game.state).ok).toBe(true);
    verifyReplay(before, game.state);
    expect(initial).toMatchObject(
      clicks === 4
        ? { knowledge: "unknown", reason: "cross_run_defender_overload" }
        : {
            knowledge: "known",
            maximumAccessiblePoints: maximum,
            conditionalPointExposure: maximum,
          },
    );
  },
);

it.each([false, true])(
  "keeps a second route open when an earlier attack can fund an initially impossible break, staged=%s",
  (staged) => {
    let dwarf!: string;
    let before!: GameState;
    let card!: string;
    const game = agendaRiskFixture({
      name: "repeat-accumulation-opens-hq",
      runnerDeckCards: (staged ? [233, 1188, 35, 388] : [233, 1188]).map(
        (id) => ({ id, quantity: 20 }),
      ),
      agendaCount: 2,
      agendasInHq: 2,
      handIceCount: 1,
      credits: 20,
      iceDefinitionId: 457,
      initializeRunner(s) {
        emptyRunnerGripForTest(s);
        if (staged) {
          installRunnerProgramCopyForTest(s, 35);
          s.runner.memoryUsed++;
          installRunnerResourceForTest(s, 388);
          dwarf = moveRunnerCardToGrip(s, 233);
        } else installRunnerProgramCopyForTest(s, 233);
        card = moveRunnerCardToGrip(s, 1188);
        s.runner.credits = staged ? 13 : 6;
        before = structuredClone(s);
      },
    });
    const any = () => true;
    const run = (server: string) =>
      game.perform(
        "start_run",
        (a) => a.payload?.serverId === server,
        "runner",
      );
    const pass = () => {
      game.perform("pump_breaker", any, "runner");
      game.perform("break_subroutine", any, "runner");
      game.perform("continue_run", any, "runner");
      game.perform("continue_run", any, "runner");
    };
    const take = () => {
      game.perform("access_card", any, "runner");
      game.perform("steal_agenda", any, "runner");
    };
    game.installIce("hq");
    game.installIce("hq");
    game.perform(
      "install_card",
      (a) =>
        a.payload?.placement === "root" && a.payload.serverId === "new_remote",
    );
    game.perform("end_turn");
    run("hq");
    game.perform("rez_ice");
    if (staged) game.perform("pump_breaker", any, "runner");
    pass();
    game.perform("rez_ice");
    game.perform("continue_run", any, "runner");
    expect(game.state.run).toBeUndefined();
    game.perform("end_turn", any, "runner");
    game.perform("mandatory_draw");
    game.installIce("archives");
    game.perform("end_turn");
    game.perform("install_card", (a) => a.source === card, "runner");
    const remove = () =>
      game.perform(
        "trigger_ability",
        (a) =>
          a.payload?.delayedInstallAbility === "remove_shell_counter" &&
          a.payload.targetCardId === dwarf,
        "runner",
      );
    if (staged) {
      expect(game.state.runner.rig.programs).toEqual([card]);
      game.perform(
        "trigger_ability",
        (a) =>
          a.payload?.delayedInstallAbility === "set_aside_from_grip" &&
          a.payload.targetCardId === dwarf,
        "runner",
      );
      for (let i = 0; i < 3; i++) remove();
    } else game.perform("draw_card", any, "runner");
    expect(game.state.runner.credits).toBe(staged ? 3 : 0);
    expect(game.state.runner.clicks).toBe(2);
    const quoted = () =>
      game
        .input()
        .playerView.opponent.rig!.find((c) => c.definitionId === 1188)!
        .counterDisplays!.find((d) => d.creditPool)!.creditPool!.runStartQuote!
        .amount;
    expect(quoted()).toBe(3);
    const initial = assessCorpAgendaWindowRisk(game.input());
    if (staged) for (let i = 0; i < 3; i++) remove();
    run("r1");
    take();
    expect(quoted()).toBe(4);
    expect(assessCorpAgendaWindowRisk(game.input())).toMatchObject({
      knowledge: "known",
      runnerClicks: 1,
      runnerCredits: 0,
      maximumAccessiblePoints: 2,
    });
    run("hq");
    pass();
    pass();
    take();
    expect(game.state.runner.scoreArea.length).toBe(2);
    expect(validateGameState(before).ok).toBe(true);
    expect(validateGameState(game.state).ok).toBe(true);
    verifyReplay(before, game.state);
    expect(initial).toMatchObject({
      knowledge: "unknown",
      reason: "cross_run_pool_refresh",
    });
  },
);

it.each([
  { clicks: 2, cash: 7, maximum: 4 },
  { clicks: 2, cash: 8, maximum: 4, worm: true },
  { clicks: 1, cash: 4, maximum: 0 },
  { clicks: 1, cash: 5, maximum: 2 },
])(
  "pays remaining Shell counters only once for $clicks run(s) with $cash credits",
  ({ clicks, cash, maximum, worm }) => {
    const counters = worm ? 4 : 3;
    let before!: GameState;
    let card!: string;
    const game = agendaRiskFixture({
      name: "repeat-shell-" + cash,
      runnerDeckCards: (worm ? [233, 388, 286] : [233, 388]).map((id) => ({
        id,
        quantity: 20,
      })),
      agendaCount: 2,
      agendasInHq: 2,
      handIceCount: 0,
      iceDefinitionId: 457,
      initializeRunner(s) {
        emptyRunnerGripForTest(s);
        installRunnerResourceForTest(s, 388);
        card = moveRunnerCardToGrip(s, 233);
        if (worm) installRunnerProgramCopyForTest(s, 286);
        s.runner.credits = cash + 6 - counters;
        before = structuredClone(s);
      },
    });
    const any = () => true;
    const run = () =>
      game.perform("start_run", (a) => a.payload?.serverId === "hq", "runner");
    game.installIce("hq");
    game.perform("end_turn");
    run();
    game.perform("rez_ice");
    game.perform("continue_run", any, "runner");
    expect(game.state.run).toBeUndefined();
    game.perform(
      "trigger_ability",
      (a) =>
        a.payload?.delayedInstallAbility === "set_aside_from_grip" &&
        a.payload.targetCardId === card,
      "runner",
    );
    const remove = () =>
      game.perform(
        "trigger_ability",
        (a) =>
          a.payload?.delayedInstallAbility === "remove_shell_counter" &&
          a.payload.targetCardId === card,
        "runner",
      );
    expect(game.state.cardInstances[card]!.counters?.shell).toBe(6);
    for (let i = 0; i < 6 - counters; i++) remove();
    if (clicks === 1) game.perform("draw_card", any, "runner");
    expect(game.state.runner.clicks).toBe(clicks);
    expect(game.state.runner.credits).toBe(cash);
    const input = game.input();
    expect(input.playerView.specialZones?.setAside[0]?.counters?.shell).toBe(
      counters,
    );
    const initial = assessCorpAgendaWindowRisk(input);
    for (let i = 0; i < counters; i++) remove();
    expect(game.state.runner.credits).toBe(cash - counters);
    expect(game.state.runner.rig.programs).toContain(card);
    expect(assessCorpAgendaWindowRisk(game.input())).toMatchObject({
      knowledge: "known",
      runnerClicks: clicks,
      maximumAccessiblePoints: maximum,
    });
    for (let n = 0; n < clicks; n++) {
      run();
      game.perform("pump_breaker", (a) => a.source === card, "runner");
      if (!maximum) {
        expect(
          getLegalActions(game.state, "runner").some(
            (a) => a.type === "break_subroutine",
          ),
        ).toBe(false);
        game.perform("continue_run", any, "runner");
        expect(game.state.run).toBeUndefined();
        break;
      }
      game.perform("break_subroutine", (a) => a.source === card, "runner");
      game.perform("continue_run", any, "runner");
      game.perform("continue_run", any, "runner");
      game.perform("access_card", any, "runner");
      game.perform("steal_agenda", any, "runner");
    }
    expect(game.state.runner.scoreArea.length * 2).toBe(maximum);
    expect(game.state.runner.credits).toBe(0);
    expect(validateGameState(before).ok).toBe(true);
    expect(validateGameState(game.state).ok).toBe(true);
    verifyReplay(before, game.state);
    expect(initial).toMatchObject(
      clicks > 1
        ? { knowledge: "unknown", reason: "cross_run_prepared_consumption" }
        : { knowledge: "known", maximumAccessiblePoints: maximum },
    );
  },
);
