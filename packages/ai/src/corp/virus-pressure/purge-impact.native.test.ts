import { afterEach, expect, it } from "vitest";
import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseCorpAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  moveCorpCardToHq,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { exactHq } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  fixture,
  operation,
} from "../../../../../tests/maintenance-window/system-housekeeping/fixture";
import { buildCorpVirusPressureSignals } from "./virus-pressure-signals";

afterEach(resetResidentPlanPortfolioMemory);

it("uses the current Engine subroutines for the ICE purge bonus", () => {
  const { state: active, ice, source } = fixture();
  exactHq(active, [source]);
  Object.assign(active.cardInstances[ice]!, {
    rezzed: true,
    faceup: true,
    counters: { pattel: 2 },
  });
  const overloaded = structuredClone(active);
  overloaded.cardInstances[ice]!.maintenance = true;
  expect(validateGameState(active).ok).toBe(true);
  expect(validateGameState(overloaded).ok).toBe(true);

  const inspect = (state: typeof active) => {
    const input = nativeInput(state, "corp");
    const visible = input.playerView.servers
      .find((server) => server.id === "hq")
      ?.ice.find((card) => card.instanceId === ice);
    const purge = operation(state, source, "purge_location", ice);
    const signal = buildCorpVirusPressureSignals(input).find(
      (entry) => entry.actionId === purge.actionId,
    );
    expect(signal?.virusCounters).toBe(2);
    return { visible, purge, signal };
  };
  const whileActive = inspect(active);
  const whileOverloaded = inspect(overloaded);
  expect(whileActive.visible?.effectiveRunQuote?.subroutines).toEqual([
    expect.objectContaining({ type: "choose_mode" }),
  ]);
  expect(whileOverloaded.visible?.effectiveRunQuote?.subroutines).toEqual([]);
  expect(
    whileActive.signal!.impactValue - whileOverloaded.signal!.impactValue,
  ).toBeGreaterThan(0);
  expect(
    apply(overloaded, whileOverloaded.purge).cardInstances[ice]?.counters
      ?.pattel,
  ).toBeUndefined();
});

it.each([5, 6])(
  "chooses recurring action relief over $0 Pox markers at the same local purge cost",
  (archiveCounters) => {
    const { state, source } = fixture();
    exactHq(state, [source]);
    state.corp.clicks = 1;
    state.corp.credits = 6;
    state.poxCountersByServer = { archives: archiveCounters };
    state.purgeableRunnerVirusCounters = { corp: { pipe: 1 } };
    expect(validateGameState(state).ok).toBe(true);

    const input = nativeInput(state, "corp");
    const pipe = operation(state, source, "purge_location", "corp");
    const archives = operation(state, source, "purge_location", "archives");
    expect(pipe.costs).toEqual(archives.costs);
    const signals = buildCorpVirusPressureSignals(input);
    const pipeSignal = signals.find(
      (signal) => signal.actionId === pipe.actionId,
    )!;
    const archivesSignal = signals.find(
      (signal) => signal.actionId === archives.actionId,
    )!;
    expect(pipeSignal).toMatchObject({ critical: true, purgeUseful: true });
    expect(archivesSignal).toMatchObject({ critical: true, purgeUseful: true });
    expect(pipeSignal.impactValue).toBeGreaterThan(archivesSignal.impactValue);

    const decision = chooseCorpAction(input);
    expect(decision.actionId).toBe(pipe.actionId);
    const debug = decision.decisionDebug?.planFirstDecision;
    expect(debug?.selectedPlan?.moduleId).toBe(
      "corp.respond_to_virus_pressure",
    );
    expect(debug?.route).toMatchObject({
      actionId: pipe.actionId,
      stepId: debug?.selectedStep?.stepId,
      stateVersion: state.stateVersion,
    });

    const nextCorpTurn = (head: typeof pipe) => {
      const afterPurge = apply(state, head);
      const runner = toRunnerTurnFromCorpMain(afterPurge);
      return apply(
        runner,
        offered(runner, "runner", (a) => a.type === "end_turn"),
      );
    };
    const after = nextCorpTurn(pipe);
    expect(after.purgeableRunnerVirusCounters?.corp?.pipe).toBeUndefined();
    expect(after.poxCountersByServer?.archives).toBe(archiveCounters);
    expect(after.corpActionDebt).toBeUndefined();
    expect(nextCorpTurn(archives).corpActionDebt?.forgoActionsPending).toBe(1);
    const replay = replayEvents(
      state,
      after.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  },
);

it.each([
  { pox: 1, fait: 1, active: 0 },
  { pox: 2, fait: 1, active: 2 },
  { pox: 1, fait: 2, active: 2 },
  { pox: 3, fait: 1, active: 2 },
])(
  "quotes separate active Pox and Fait groups on the same fort ($pox Pox, $fait Fait)",
  ({ pox, fait, active }) => {
    const { state, source } = fixture();
    const agenda = putCorpRootInRemote(state, 6);
    const ice = moveCorpCardToHq(state, 91);
    exactHq(state, [source, ice]);
    const installPrice = () =>
      offered(
        state,
        "corp",
        (action) =>
          action.type === "install_card" &&
          action.source === ice &&
          action.payload?.serverId === "r1",
      ).costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0);
    const difficulty = () =>
      getPlayerView(state, "corp")
        .servers.find((server) => server.id === "r1")
        ?.root.find((card) => card.instanceId === agenda)
        ?.advancementRequirement;
    const originalPrice = installPrice();
    const originalDifficulty = difficulty()!;
    state.poxCountersByServer = { r1: pox };
    state.serverAgendaCostCountersByServer = { r1: fait };
    expect(validateGameState(state).ok).toBe(true);
    expect(installPrice()).toBe(originalPrice + (pox >= 2 ? 1 : 0));
    expect(difficulty()).toBe(originalDifficulty + (fait >= 2 ? 1 : 0));

    const input = nativeInput(state, "corp");
    const standard = offered(
      state,
      "corp",
      (a) => a.type === "purge_virus_counters",
    );
    const local = operation(state, source, "purge_location", "r1");
    const signals = buildCorpVirusPressureSignals(input);
    for (const action of [standard, local]) {
      expect(
        signals.find((signal) => signal.actionId === action.actionId),
      ).toMatchObject({
        virusCounters: active,
        purgeUseful: active > 0,
      });
    }
    if (active === 0) {
      expect([standard.actionId, local.actionId]).not.toContain(
        chooseCorpAction(input).actionId,
      );
    }
    const purged = apply(state, standard);
    expect(purged.poxCountersByServer?.r1).toBeUndefined();
    expect(purged.serverAgendaCostCountersByServer?.r1).toBeUndefined();
  },
);
