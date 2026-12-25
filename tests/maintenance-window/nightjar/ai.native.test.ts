import { expect, it } from "vitest";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { cardSpec as nightjar } from "../../../packages/cards/src/specs/maintenance-window/mw_r04_nightjar.card-spec";
import { cardSpec as sumo } from "../../../packages/cards/src/specs/proteus/onr_proteus_040_sumo-2008.card-spec";
import {
  getPlayerView,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { chooseRunnerAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { currentMaintenanceBreakFacts } from "../../../packages/ai/src/actions/maintenance-break-facts";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
} from "../../../packages/shared/src/index";
import { completeEncounterBreakerPayment } from "../../../packages/ai/src/runner/run-window/run-window-encounter-payment";
import { runnerRigAfterEncounter } from "../../../packages/ai/src/runtime/runner-rig-after-encounter";
import { creditsToBreakVisibleSubroutinesWithBreaker } from "../../../packages/ai/src/run-analysis/visible-run-breaker-path";
import { assessKnownRezzedIcePath } from "../../../packages/ai/src/visible-run-analysis";
import { fixture, apply, offered, isSpike, assertReplay } from "./fixture";
import {
  knownSentryContest,
  maintainedRigForRepair,
  addKnownSentryForAiFixture,
} from "./ai-fixture";

it("quotes the real strength-independent single break without buying unnecessary pumps", () => {
  const f = fixture(),
    view = getPlayerView(f.state, "runner"),
    ice = view.servers
      .find((server) => server.id === "hq")!
      .ice.find((card) => card.instanceId === publicInstallationOf(f.state, f.ice) && card.definitionId === 98)!,
    breaker = view.own.rig!.find((card) => card.instanceId === f.breaker)!;
  expect(ice.strength).toBe(5);
  expect(breaker.strength).toBe(1);
  const assessment = creditsToBreakVisibleSubroutinesWithBreaker(
    breaker,
    ice,
    ice.effectiveRunQuote!.subroutines,
  );
  expect(assessment).toMatchObject({
    cost: 1,
    sourceEntersMaintenance: true,
    endingStrength: 1,
  });
  const before = structuredClone(view.own.rig),
    path = assessKnownRezzedIcePath([ice], view.own.rig!, 1);
  expect(path.blocked).toBe(false);
  expect(path.creditsAfterPath).toBe(0);
  expect(view.own.rig).toEqual(before);
  expect(path.maintenanceSourceIds).toEqual([f.breaker]);
  const next = runnerRigAfterEncounter(
    view.own.rig!,
    path.carriedBreakerStrengthAfterPath,
    path.maintenanceSourceIds,
  );
  expect(next.find((card) => card.instanceId === f.breaker)?.maintenance).toBe(
    true,
  );
});
it("does not infer usable breaker abilities from the installed source after its real spike", () => {
  const f = fixture(),
    state = apply(f.state, offered(f.state, "runner", isSpike)),
    view = getPlayerView(state, "runner"),
    ice = view.servers
      .find((server) => server.id === "hq")!
      .ice.find((card) => card.instanceId === publicInstallationOf(state, f.ice) && card.definitionId === 98)!,
    breaker = view.own.rig!.find((card) => card.instanceId === f.breaker)!;
  expect(breaker.maintenance).toBe(true);
  expect(
    creditsToBreakVisibleSubroutinesWithBreaker(
      breaker,
      ice,
      ice.effectiveRunQuote!.subroutines,
    ),
  ).toBeUndefined();
});
function input(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "nightjar-ai",
      side: "runner",
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
        { cardId: 660, quantity: 3 },
      ],
    },
  });
}
it("the actual native Runner plans a known single Sentry for its one-credit maintenance break", () => {
  const f = knownSentryContest();
  let state = f.state;
  expect(state.run).toBeUndefined();
  expect(state.cardInstances[f.breaker]!.maintenance).toBeUndefined();
  const before = input(state),
    d = chooseRunnerAction(before);
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  const a = getLegalActions(state, "runner").find(
    (a) => a.actionId === d.actionId,
  )!;
  expect(
    a.type === "start_run" || a.payload?.runnerEventRun === true,
    JSON.stringify({
      a,
      plan: d.decisionDebug?.planFirstDecision?.selectedPlan,
    }),
  ).toBe(true);
  expect(a.payload?.serverId).toBe(f.serverId);
  state = apply(state, a);
  for (let n = 0; n < 6 && !state.cardInstances[f.breaker]!.maintenance; n++) {
    const side = state.activeSide;
    if (side === "corp")
      state = apply(
        state,
        offered(state, "corp", (a) => a.type === "continue_run"),
      );
    else {
      const current = input(state);
      const spike = current.legalActions.find(isSpike);
      if (spike)
        expect(
          currentMaintenanceBreakFacts(current, spike),
          JSON.stringify({ spike, rig: current.playerView.own.rig }),
        ).toBeDefined();
      const decision = chooseRunnerAction(current),
        action = getLegalActions(state, "runner").find(
          (a) => a.actionId === decision.actionId,
        )!;
      expect(decision.fallbackUsed).toBe(false);
      expect(decision.timeoutUsed).toBe(false);
      if (isSpike(action)) {
        const debug = decision.decisionDebug!.planFirstDecision!;
        expect(debug.selectedPlan?.moduleId).toBe("runner.convert_run_window");
        expect(debug.selectedStep?.planInstanceId).toBe(
          debug.selectedPlan?.instanceId,
        );
        expect(debug.route).toMatchObject({
          actionId: action.actionId,
          stateVersion: state.stateVersion,
          planInstanceId: debug.selectedStep!.planInstanceId,
          stepId: debug.selectedStep!.stepId,
        });
      }
      state = apply(state, action);
    }
  }
  expect(state.cardInstances[f.breaker]!.maintenance).toBe(true);
  expect(state.runner.credits).toBe(0);
  expect(state.runner.rig.programs).toContain(f.breaker);
  assertReplay(f.state, state);
});
it("Coverage actually repairs the known installed answer at its full current price", () => {
  const f = maintainedRigForRepair(),
    before = input(f.state);
  const d = chooseRunnerAction(before);
  const a = getLegalActions(f.state, "runner").find(
    (a) => a.actionId === d.actionId,
  )!;
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(
    a.type,
    JSON.stringify({
      a,
      plan: d.decisionDebug?.planFirstDecision?.selectedPlan,
    }),
  ).toBe("repair_card");
  expect(a.source).toBe(f.breaker);
  expect(d.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId).toBe(
    "runner.rig_and_coverage",
  );
  const after = apply(f.state, a);
  expect(after.runner.credits).toBe(1);
  expect(after.cardInstances[f.breaker]!.maintenance).toBeUndefined();
  expect(getPlayerView(after, "runner").own.memoryUsed).toBe(
    before.playerView.own.memoryUsed,
  );
  assertReplay(f.state, after);
});
it("ordinary pumping keeps its source-preserving complete payment alternative", () => {
  const f = fixture(),
    current = input(f.state),
    pump = current.legalActions.find(
      (action) => action.type === "pump_breaker" && action.source === f.breaker,
    )!;
  const payment = completeEncounterBreakerPayment(current, pump);
  const [regular, printedPump] = nightjar.engine.icebreakerAbilities;
  const gap =
    sumo.engine.characteristics.strength.value -
    nightjar.engine.characteristics.strength.value;
  if (printedPump?.kind !== "increase_strength")
    throw Error("Nightjar pump missing");
  const pumps = Math.ceil(Math.max(0, gap) / printedPump.amount);
  expect(payment?.cost).toBe(
    pumps * printedPump.cost.amount + regular!.cost.amount,
  );
  expect(
    payment?.rig.find((card) => card.instanceId === f.breaker)?.maintenance,
  ).toBeUndefined();
});
it("two known real ICE sources cannot reuse the one-shot maintenance break", () => {
  const f = fixture();
  addKnownSentryForAiFixture(f.state, "hq");
  const view = getPlayerView(f.state, "runner"),
    ice = view.servers.find((server) => server.id === "hq")!.ice,
    rig = structuredClone(view.own.rig!);
  expect(ice).toHaveLength(2);
  const path = assessKnownRezzedIcePath(ice, view.own.rig!, 2);
  expect(path.blocked).toBe(true);
  expect(view.own.rig).toEqual(rig);
});
const driftCases: [string, (action: LegalAction) => void][] = [
  [
    "wrong side",
    (action) => {
      action.side = "corp";
    },
  ],
  [
    "wrong state",
    (action) => {
      action.expiresAtStateVersion++;
    },
  ],
  [
    "wrong source",
    (action) => {
      action.costs[1]!.maintenanceSourceCardId = "foreign";
    },
  ],
  [
    "wrong credit price",
    (action) => {
      action.costs[0]!.credits!++;
    },
  ],
  [
    "wrong ability",
    (action) => {
      action.payload!.cardImplementationAbilityId = -1;
    },
  ],
  [
    "wrong target",
    (action) => {
      action.payload!.iceId = "foreign";
    },
  ],
  [
    "wrong subroutine",
    (action) => {
      action.payload!.subroutineIndex = 99;
    },
  ],
];
it.each(driftCases)("rejects current spike binding drift: %s", (_, mutate) => {
  const f = fixture(),
    current = input(f.state),
    action = current.legalActions.find(isSpike)!;
  mutate(action);
  expect(currentMaintenanceBreakFacts(current, action)).toBeUndefined();
});
