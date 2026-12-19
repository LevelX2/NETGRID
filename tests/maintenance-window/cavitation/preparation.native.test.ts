import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r44_cavitation.card-spec";
import { afterEach, expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "../../../packages/ai/src/runtime/match-runtime-memory";
import {
  persistentFunctionalProfileForCard,
  signalsForCard,
} from "../../../packages/ai/src/runner/hand-development/runner-persistent-install-evaluation";
import { currentPostPassCounterPreparation } from "../../../packages/ai/src/actions/post-pass-counter-preparation";
import { getPlayerView, hashState } from "../../../packages/engine/src/index";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { fixture, runnerDeck, apply, offer, assertReplay } from "./fixture";

function prepare() {
  const f = fixture();
  // Complete the ordinary three-breaker rig first; conditional support must
  // not displace a missing coverage answer in its native preparation test.
  for (const definitionId of [591, 597]) {
    const id = [...f.state.runner.grip, ...f.state.runner.stack].find(
      (id) => f.state.cardInstances[id]!.definitionId === definitionId,
    )!;
    f.state.runner.stack = f.state.runner.stack.filter(
      (cardId) => cardId !== id,
    );
    if (!f.state.runner.grip.includes(id)) f.state.runner.grip.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
    f.state = apply(
      f.state,
      offer(
        f.state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  }
  const state = f.state;
  removeFromAllZones(state, f.source);
  state.runner.memoryUsed -= 1;
  for (const id of state.runner.grip) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  // Ordinary duplicate breakers provide a hand buffer without a second,
  // stronger new rig capability competing for the final MU slot.
  state.runner.grip = state.runner.stack.filter((id) =>
    [591, 597].includes(state.cardInstances[id]!.definitionId),
  );
  state.runner.stack = state.runner.stack.filter(
    (id) => !state.runner.grip.includes(id),
  );
  for (const id of state.runner.grip)
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  state.runner.grip.push(f.source);
  Object.assign(state.cardInstances[f.source]!, {
    zone: { side: "runner", zone: "grip" },
    faceup: true,
    rezzed: false,
  });
  Object.assign(state.cardInstances[f.ice]!, { faceup: true, rezzed: true });
  state.runner.credits = 20;
  state.runner.clicks = 4;
  return f;
}
function inputFor(state: ReturnType<typeof prepare>["state"]) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: runnerDeck.id,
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

it("keeps conditional counter pressure out of income coverage before installation", () => {
  const f = prepare(),
    before = hashState(f.state),
    input = inputFor(f.state);
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === f.source,
  )!;
  const profile = persistentFunctionalProfileForCard(
    source,
    signalsForCard(source, []).text,
  );
  expect(profile.functionalCoverage).toContain("post_pass_counter_pressure");
  expect(profile.functionalCoverage).not.toContain("economy_engine");
  expect(
    currentPostPassCounterPreparation(input, f.source)?.targets,
  ).not.toHaveLength(0);
  chooseAiAction(input);
  const signals = residentPlanPortfolioSnapshot(input)!
    .instances.filter((i) => i.moduleId === "runner.develop_board_and_hand")
    .map(
      (i) =>
        (
          i.moduleState as {
            signal: { definitionId?: number; purposeCode?: string };
          }
        ).signal,
    )
    .filter((s) => s.definitionId === 714);
  expect(signals).toHaveLength(1);
  expect(signals[0]!.purposeCode).toBe("prepare_post_pass_strength_counters");
  expect(hashState(f.state)).toBe(before);
  expect(getPlayerView(f.state, "corp")).not.toHaveProperty(
    "runnerPostPassCounterPreparations",
  );
});

it("materializes a genuine funded installation under the existing Development root and executes it", () => {
  const f = prepare(),
    before = structuredClone(f.state),
    input = inputFor(f.state);
  // A development window competing with all native non-run actions. Run
  // investment is tested separately; every retained offer is from the Engine.
  input.legalActions = input.legalActions.filter((a) => a.type !== "start_run");
  const action = input.legalActions.find(
    (a) => a.type === "install_card" && a.source === f.source,
  )!;
  const decision = chooseAiAction(input);
  expect(
    decision.actionId,
    JSON.stringify({
      chosen: input.legalActions.find((a) => a.actionId === decision.actionId),
      hand: input.playerView.own.gripOrHq.map((c) => ({
        id: c.instanceId,
        def: c.definitionId,
        title: c.title,
      })),
      plan: decision.decisionDebug?.planFirstDecision?.selectedPlan,
    }),
  ).toBe(action.actionId);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(debug.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  const after = apply(f.state, action, decision.selectedChoices);
  expect(after.runner.rig.programs).toContain(f.source);
  expect(after.runner.credits).toBe(
    before.runner.credits - cardSpec.engine.characteristics.numeric.installCost,
  );
  expect(after.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
  assertReplay(before, after);
});

it.each([
  "unfunded_installation",
  "no_consumer",
  "no_counter_benefit",
] as const)(
  "defers conditional setup with %s instead of inventing an economy provider",
  (reason) => {
    const f = prepare(),
      state = f.state;
    if (reason === "unfunded_installation")
      state.runner.credits =
        cardSpec.engine.characteristics.numeric.installCost - 1;
    if (reason === "no_counter_benefit")
      state.cardInstances[f.ice]!.counters = { strain: 20 };
    if (reason === "no_consumer") {
      for (const id of [...state.runner.rig.programs]) {
        removeFromAllZones(state, id);
        state.runner.stack.push(id);
        state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
      }
      state.runner.rig.programs = [];
      state.runner.memoryUsed = 0;
    }
    const input = inputFor(state);
    input.legalActions = input.legalActions.filter(
      (a) => a.type !== "start_run",
    );
    const decision = chooseAiAction(input);
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.source,
    ).not.toBe(f.source);
    expect(
      residentPlanPortfolioSnapshot(input)!.instances.filter(
        (i) =>
          i.moduleId === "runner.develop_board_and_hand" &&
          (i.moduleState as { signal: { definitionId?: number } }).signal
            .definitionId === 714,
      ),
    ).toHaveLength(0);
  },
);

it("rejects stale and missing preparation data instead of guessing wear strength", () => {
  const f = prepare(),
    input = inputFor(f.state);
  input.playerView.runnerPostPassCounterPreparations![0]!.stateVersion -= 1;
  expect(() => currentPostPassCounterPreparation(input, f.source)).toThrow(
    "post_pass_counter_preparation_quote_missing_or_invalid",
  );
  input.playerView.runnerPostPassCounterPreparations = [];
  expect(() => currentPostPassCounterPreparation(input, f.source)).toThrow(
    "post_pass_counter_preparation_quote_missing_or_invalid",
  );
});

it.each(["other_fort", "concealed_target"] as const)(
  "rejects a preparation quote with %s at the strict DTO boundary",
  (mode) => {
    const f = prepare(),
      input = inputFor(f.state);
    const quote = input.playerView.runnerPostPassCounterPreparations![0]!;
    const target = quote.targets[0]!;
    if (mode === "other_fort") target.serverId = "archives";
    else
      input.playerView.servers
        .find((s) => s.id === target.serverId)!
        .ice.find((c) => c.instanceId === target.targetIceId)!.known = false;
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "Invalid Engine post-pass counter preparation quote.",
    );
  },
);
