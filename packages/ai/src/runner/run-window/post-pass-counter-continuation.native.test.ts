import { afterEach, expect, it } from "vitest";
import { getLegalActions } from "@netgrid/engine";
import { addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { createRandomDraw } from "../../../../engine/src/game/state/draw-random";
import { settlePublicInstallations } from "../../../../engine/src/game/state/public-installation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { currentPostPassCounterFacts } from "../../actions/post-pass-counter-facts";
import {
  apply,
  assertReplay,
  breakAndPass,
  counters,
  fixture,
  nextEncounter,
  offer,
  runnerDeck,
} from "../../../../../tests/maintenance-window/cavitation/fixture";

function inputFor(state: Parameters<typeof buildAiDecisionInput>[0]) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}
afterEach(() => {
  resetResidentPlanPortfolioMemory();
  releaseAiMatchRuntime("cavitation-native");
});

it.each([
  { twoIce: true, lethalRisk: false },
  { twoIce: true, lethalRisk: true },
  { twoIce: false, lethalRisk: false },
])(
  "compares the free native post-pass counter and revalidates current continuation ($twoIce inner, $lethalRisk lethal risk)",
  ({ twoIce, lethalRisk }) => {
    const f = fixture(1, false, twoIce);
    // Controlled initial HQ route; all native offers remain available at
    // the actual post-pass decisions.
    f.state.runner.credits = 93;
    const start = inputFor(f.state);
    start.legalActions = start.legalActions.filter(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const started = apply(
      f.state,
      start.legalActions.find(
        (a) => a.actionId === chooseAiAction(start).actionId,
      )!,
    );
    const encounter = nextEncounter(started);
    // Controlled public current-board premise after establishing the native HQ
    // root. No hidden ICE inference; all subsequent offers are native.
    if (twoIce) {
      encounter.cardInstances[f.inner]!.rezzed = true;
      encounter.cardInstances[f.inner]!.faceup = true;
    }
    const state = breakAndPass(encounter);
    // Last-ICE case: only the actual next access window remains, with no
    // prior bound abort. Control a small current credit reserve independently.
    if (!twoIce) state.runner.credits = 3;
    const before = structuredClone(state),
      input = inputFor(state);
    const nativeMark = counters(state).find(
      (offer) => offer.source === f.source,
    );
    const mark = input.legalActions.find(
      (a) => a.actionId === nativeMark?.actionId,
    )!;
    const continuation = input.legalActions.find(
      (a) => a.type === "continue_run",
    )!;
    const jack = input.legalActions.find((a) => a.type === "jack_out")!;
    expect(input.playerView.run?.position?.kind).toBe(
      twoIce ? "ice" : "server",
    );
    expect(mark && continuation && jack).toBeTruthy();
    expect(currentPostPassCounterFacts(input, mark)?.quote.complete).toBe(true);
    const d = chooseAiAction(input);
    const p = d.decisionDebug!.planFirstDecision!;
    expect(d.actionId).toBe(mark.actionId);
    const after = apply(state, mark, d.selectedChoices);
    expect(after.cardInstances[f.ice]!.counters?.strain).toBe(2);
    expect(after.runner.credits).toBe(before.runner.credits);
    assertReplay(before, after);
    const lines = p.turnPlanning!.consideredLines!;
    const selectedLine = lines.find(
      (line) => line.firstActionId === mark.actionId,
    )!;
    const markHead = p.turnPlanning!.heads.find(
      (head) => head.actionId === mark.actionId,
    )!;
    expect(selectedLine).toMatchObject({
      stepCount: 1,
      stopReason: "observation_boundary",
      scalarValue: markHead.assessment!.stepValue,
      evaluationValues: { agenda_progress: markHead.assessment!.stepValue },
    });
    expect(selectedLine.evidenceCodes).toContain(
      "runner_post_pass_counter_incremental_effect",
    );
    expect(
      lines.some((line) => line.firstActionId === continuation.actionId),
    ).toBe(true);
    expect(
      lines.some(
        (line) => line.steps.length > 1 && line.firstActionId === mark.actionId,
      ),
    ).toBe(false);
    // Controlled new current funding/hand observation, not a fictional
    // projected payment or a replay of the original laboratory fixture.
    if (lethalRisk) {
      after.runner.credits = 0;
      // The still-rezzed inner Data Darts has three net damage, which is
      // now lethal if left unbroken. Preserve one actual own grip card.
      for (const id of after.runner.grip.splice(1)) {
        after.runner.heap.push(id);
        Object.assign(after.cardInstances[id]!, {
          zone: { side: "runner", zone: "heap" },
          faceup: true,
          rezzed: true,
        });
      }
      expect(after.runner.grip).toHaveLength(1);
    }
    const beforeNext = structuredClone(after);
    const next = inputFor(after),
      decision = chooseAiAction(next);
    const nextAction = next.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(nextAction.type).toBe(lethalRisk ? "jack_out" : "continue_run");
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: p.rootPlanInstanceId,
      leafExecutorInstanceId: p.leafExecutorInstanceId,
      route: {
        actionId: nextAction.actionId,
        stateVersion: after.stateVersion,
      },
    });
    const continued = apply(after, nextAction, decision.selectedChoices);
    if (lethalRisk) expect(continued.run).toBeUndefined();
    else expect(continued.run?.runId).toBe(state.run!.runId);
    assertReplay(beforeNext, continued);
  },
);

it("keeps the native Rio random run ending before any post-pass counter offer", () => {
  const f = fixture();
  const started = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  let state = nextEncounter(started);
  // Complete the actual break sequence using native offers, then set the
  // public Rio root in this controlled current position.
  for (let i = 0; i < 20; i++) {
    const actions = getLegalActions(state, "runner");
    const action =
      actions.find((a) => a.type === "break_subroutine") ??
      (state.run!.brokenSubroutineIndexes.length === 0
        ? actions.find((a) => a.type === "pump_breaker")
        : undefined);
    if (!action) break;
    state = apply(state, action);
  }
  expect(state.run?.brokenSubroutineIndexes).toHaveLength(2);
  // Test-only deterministic choice of a synthetic public instance identity;
  // no random state mutation, extra game starts or speculative Engine applies.
  const suffix = Array.from({ length: 64 }, (_, i) => "rio-control-" + i).find(
    (id) =>
      createRandomDraw(
        state.seed,
        [
          18,
          579,
          state.run!.runId,
          state.run!.encounteredIceId!,
          `p354_${id}_579`,
        ],
        state.randomCounter,
        "engine",
        state.randomAlgorithm,
      ).value <
      1 / 6,
  );
  expect(suffix).toBeDefined();
  const rio = addRezzedCorpRootForTest(state, 579, "hq", suffix!);
  settlePublicInstallations(state);
  const before = structuredClone(state);
  const pass = offer(state, "runner", (a) => a.type === "continue_run");
  const after = apply(state, pass);
  expect(after.randomCounter).toBe(before.randomCounter + 1);
  expect(after.randomDrawRecords.at(-1)?.purpose).toEqual([
    18,
    579,
    before.run!.runId,
    f.ice,
    rio,
  ]);
  expect(after.run).toBeUndefined();
  expect(counters(after)).toEqual([]);
  expect(after.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
  assertReplay(before, after);
});
