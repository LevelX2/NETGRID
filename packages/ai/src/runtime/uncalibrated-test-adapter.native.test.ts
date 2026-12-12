import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { hashState, replayEvents, getLegalActions } from "@netgrid/engine";
import {
  fixture,
  use,
  boostActions,
  strength,
} from "../../../../tests/maintenance-window/uncalibrated-test-adapter/fixture";
import { removeEverywhere } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  validateRunnerStrengthBoostQuote,
  currentRunnerStrengthBoostOutcomes,
} from "../actions/runner-strength-boost-quote";
afterEach(resetResidentPlanPortfolioMemory);
it.each([
  "action",
  "source",
  "target",
  "version",
  "mode",
  "amount",
  "threshold",
  "board",
] as const)("rejects drifting %s quote bindings", (kind) => {
  const f = fixture(),
    input = inputFor(f.state, f),
    action = input.legalActions.find((a) => a.runnerStrengthBoostQuote)!;
  const changed = structuredClone(action),
    q = changed.runnerStrengthBoostQuote!;
  if (kind === "action") q.actionId += "stale";
  if (kind === "source") q.sourceCardInstanceId = f.target;
  if (kind === "target") q.targetCardInstanceId = f.ids[0]!;
  if (kind === "version") q.stateVersion++;
  if (kind === "mode") changed.payload!.strengthBoostMode = "die";
  if (kind === "amount") changed.payload!.strengthBoostAmount = 8;
  if (kind === "threshold") changed.payload!.strengthBoostDieThreshold = 2;
  if (kind === "board" && q.complete)
    q.outcomes[0]!.after.own.rig!.push(q.outcomes[0]!.after.own.rig![0]!);
  expect(() => validateRunnerStrengthBoostQuote(changed)).toThrow(
    "runner_strength_boost_quote_invalid",
  );
  expect(
    currentRunnerStrengthBoostOutcomes(
      {
        ...input,
        playerView: {
          ...input.playerView,
          stateVersion: input.playerView.stateVersion + 1,
        },
      },
      action,
    ),
  ).toBeUndefined();
});
it("installs reusable strength support through the native development head before any run", () => {
  const f = fixture({ iceCount: 2, spareBreakers: 3 }),
    state = f.beforeAdapter;
  state.runner.credits = 8;
  state.runner.clicks = 1;
  const hq = state.corp.servers.find((s) => s.id === "hq")!,
    rd = state.corp.servers.find((s) => s.id === "rd")!;
  const ice = hq.ice.pop()!;
  rd.ice.push(ice);
  state.cardInstances[ice]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "rd",
  };
  for (const id of state.runner.grip.slice())
    if (id !== f.ids[0]) {
      removeEverywhere(state, id);
      state.runner.stack.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
  for (const c of Object.values(state.cardInstances).filter(
    (c) => c.definitionId === 251 && c.instanceId !== f.target,
  )) {
    removeEverywhere(state, c.instanceId);
    state.runner.grip.push(c.instanceId);
    c.zone = { side: "runner", zone: "grip" };
  }
  for (const server of state.corp.servers)
    for (const id of server.ice)
      Object.assign(state.cardInstances[id]!, {
        strengthModifier: 12,
        rezzed: true,
        faceup: true,
      });
  const input = inputFor(state, f),
    decision = chooseAiAction(input);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId),
  ).toMatchObject({ type: "install_card", source: f.ids[0] });
  expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(plan.route?.actionId).toBe(decision.actionId);
  expect(plan.turnPlanning?.selectedLine).toBeDefined();
  expect(decision.fallbackUsed).toBe(false);
  const after = use(
    state,
    (a) => a.actionId === decision.actionId,
    decision.selectedChoices,
  );
  expect(after.runner.rig.hardware).toContain(f.ids[0]);
  expect(after.runner.credits).toBe(6);
  expect(after.runner.clicks).toBe(0);
  expect(after.run).toBeUndefined();
  expect(after.cardInstances[f.target]!.strengthModifier ?? 0).toBe(0);
});
function inputFor(
  state: ReturnType<typeof fixture>["state"],
  f: ReturnType<typeof fixture>,
) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: f.runnerDeck.id,
      side: "runner",
      cards: f.runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
it.each([
  { gap: 1, mode: "safe" },
  { gap: 3, mode: "die" },
])(
  "chooses $mode against gap $gap and completes the native break under the same owner",
  ({ gap, mode }) => {
    const f = fixture();
    f.state.cardInstances[f.iceIds[0]!]!.strengthModifier = gap - 2;
    const before = structuredClone(f.state);
    let state = f.state;
    const input = inputFor(state, f);
    const dto = buildAiDecisionInputDto(input);
    const actions = boostActions(state);
    expect(
      dto.legalActions.find((a) => a.actionId === actions[0]!.actionId)
        ?.runnerStrengthBoostQuote,
    ).toEqual(
      input.legalActions.find((a) => a.actionId === actions[0]!.actionId)
        ?.runnerStrengthBoostQuote,
    );
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(
      action,
      JSON.stringify(decision.decisionDebug?.planFirstDecision?.dispositions),
    ).toMatchObject({ source: f.ids[0], payload: { strengthBoostMode: mode } });
    const pf = decision.decisionDebug!.planFirstDecision!;
    expect(pf.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(pf.route?.actionId).toBe(action.actionId);
    expect(pf.turnPlanning?.boundary?.kind).toBe(
      mode === "die" ? "public_random_outcome" : "engine_continuation",
    );
    expect(decision.fallbackUsed).toBe(false);
    state = use(
      state,
      (a) => a.actionId === decision.actionId,
      decision.selectedChoices,
    );
    expect(boostActions(state)).toEqual([]);
    const afterBoost = strength(state, f.target);
    const beforeCredits = state.runner.credits;
    for (
      let n = 0;
      n < 6 && !state.run!.brokenSubroutineIndexes.includes(0);
      n++
    ) {
      const current = inputFor(state, f);
      const next = chooseAiAction(current);
      const offer = current.legalActions.find(
        (a) => a.actionId === next.actionId,
      )!;
      expect(["pump_breaker", "break_subroutine"]).toContain(offer.type);
      expect(
        next.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
      ).toBe("runner.convert_run_window");
      state = use(
        state,
        (a) => a.actionId === next.actionId,
        next.selectedChoices,
      );
    }
    expect(state.run!.brokenSubroutineIndexes).toEqual([0]);
    expect(state.runner.credits).toBe(
      beforeCredits - Math.max(0, gap - afterBoost) * 2 - 2,
    );
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
  30_000,
);
it("preserves the unused copy when no current strength payment is saved", () => {
  const f = fixture();
  f.state.cardInstances[f.iceIds[0]!]!.strengthModifier = -2;
  const input = inputFor(f.state, f),
    decision = chooseAiAction(input);
  expect(boostActions(f.state)).toHaveLength(2);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
  ).toBe("break_subroutine");
  const after = use(
    f.state,
    (a) => a.actionId === decision.actionId,
    decision.selectedChoices,
  );
  expect(after.run!.runStrengthBoostUsedSourceIds).toBeUndefined();
  expect(after.run!.brokenSubroutineIndexes).toEqual([0]);
});
it("keeps the die option unselected when only the safe outcome can fund the break", () => {
  const f = fixture();
  f.state.cardInstances[f.iceIds[0]!]!.strengthModifier = -1;
  f.state.runner.credits = 2;
  const input = inputFor(f.state, f),
    decision = chooseAiAction(input);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId),
  ).toMatchObject({ payload: { strengthBoostMode: "safe" } });
  let state = use(
    f.state,
    (a) => a.actionId === decision.actionId,
    decision.selectedChoices,
  );
  const next = chooseAiAction(inputFor(state, f));
  expect(
    getLegalActions(state, "runner").find((a) => a.actionId === next.actionId)
      ?.type,
  ).toBe("break_subroutine");
  state = use(state, (a) => a.actionId === next.actionId, next.selectedChoices);
  expect(state.runner.credits).toBe(0);
});
