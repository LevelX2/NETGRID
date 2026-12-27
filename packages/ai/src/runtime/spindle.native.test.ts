import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../input-dto";
import { projectRunnerRigForKnownPath } from "../runner/rig-coverage/projected-rig-path";
import { hashState, getPlayerView } from "../../../engine/src/index";
import {
  fixture,
  install,
  encounter,
  apply,
  strength,
  assertReplay,
  SPINDLE,
  HARDWARE,
  runnerDeck,
} from "../../../../tests/maintenance-window/spindle/fixture";

afterEach(resetResidentPlanPortfolioMemory);

it.each([false, true])(
  "uses Engine strength for the native pump/break head (hardware=%s)",
  (hardware) => {
    const f = fixture([SPINDLE, HARDWARE], 17);
    let state = install(f.state, f.cards[0]!);
    if (hardware) state = install(state, f.cards[1]!);
    state = encounter(state, f.ice);
    const before = structuredClone(state),
      credits = state.runner.credits;
    const expectedPumps = hardware ? 1 : 3;
    const types: string[] = [];
    for (let n = 0; n < expectedPumps + 2; n++) {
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
      const hash = hashState(state);
      const decision = chooseAiAction(input);
      expect(hashState(state)).toBe(hash);
      expect(decision.fallbackUsed).toBe(false);
      expect(decision.timeoutUsed).toBe(false);
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action?.source).toBe(f.cards[0]);
      expect(action?.type).toBe(
        n < expectedPumps ? "pump_breaker" : "break_subroutine",
      );
      const pf = decision.decisionDebug!.planFirstDecision!;
      expect(pf.selectedPlan?.moduleId).toBe("runner.convert_run_window");
      expect(pf.route).toMatchObject({
        actionId: decision.actionId,
        stateVersion: state.stateVersion,
        planInstanceId: pf.selectedStep!.planInstanceId,
        stepId: pf.selectedStep!.stepId,
      });
      types.push(action.type);
      state = apply(state, action, decision.selectedChoices);
    }
    expect(types.filter((t) => t === "pump_breaker")).toHaveLength(
      expectedPumps,
    );
    expect(state.runner.credits).toBe(credits - expectedPumps - 2);
    expect(state.run!.brokenSubroutineIndexes).toEqual([0, 1]);
    expect(strength(state, f.cards[0]!)).toBe(5);
    assertReplay(before, state);
    const visible = getPlayerView(state, "corp");
    expect(JSON.stringify(visible)).not.toContain(
      "runnerInstalledCardTypesThisTurn",
    );
  },
);

it("selects and pays the real decoder installation head with ordinary competing actions", () => {
  const f = fixture();
  let state = install(f.state, f.cards[1]!);
  state.cardInstances[f.ice]!.rezzed = true;
  state.cardInstances[f.ice]!.faceup = true;
  const before = structuredClone(state);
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
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toMatchObject({ type: "install_card", source: f.cards[0] });
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect([
    "runner.rig_and_coverage",
    "runner.develop_board_and_hand",
  ]).toContain(pf.selectedPlan?.moduleId);
  expect(pf.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  });
  state = apply(state, action, decision.selectedChoices);
  expect(state.runner.credits).toBe(before.runner.credits - 4);
  expect(strength(state, f.cards[0]!)).toBe(2);
  assertReplay(before, state);
});

it.each(["breaker", "hardware"] as const)(
  "carries the native whole-board quote through DTO and Coverage when installing %s",
  (kind) => {
    const f = fixture();
    const first = kind === "breaker" ? f.cards[1]! : f.cards[0]!;
    const targetId = kind === "breaker" ? f.cards[0]! : f.cards[1]!;
    const state = install(f.state, first);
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
    const dto = buildAiDecisionInputDto(input);
    const action = dto.legalActions.find(
      (a) => a.type === "install_card" && a.source === targetId,
    )!;
    const quote = action.runnerInitialPoolInstallQuote!;
    expect(quote).toMatchObject({
      complete: true,
      actionId: action.actionId,
      stateVersion: state.stateVersion,
    });
    if (!quote.complete) throw Error(quote.reason);
    const target = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === targetId,
    )!;
    const projected = projectRunnerRigForKnownPath(input, [
      ...input.playerView.own.rig!,
      target,
    ]);
    expect(projected.status).toBe("complete");
    if (projected.status !== "complete") throw Error(projected.reason);
    expect(
      projected.input.playerView.own.rig?.find(
        (c) => c.instanceId === f.cards[0],
      )?.strength,
    ).toBe(kind === "hardware" ? 4 : 2);
    expect(() => buildAiDecisionInputDto(projected.input)).not.toThrow();
    const after = apply(state, action);
    expect(
      getPlayerView(after, "runner").own.rig
        ?.map((c) => [c.instanceId, c.strength] as const)
        .sort(([a], [b]) => a.localeCompare(b)),
    ).toEqual(
      projected.input.playerView.own.rig
        ?.map((c) => [c.instanceId, c.strength] as const)
        .sort(([a], [b]) => a.localeCompare(b)),
    );
    const stale = structuredClone(input);
    stale.legalActions.find((a) => a.actionId === action.actionId)!
      .runnerInitialPoolInstallQuote!.stateVersion--;
    expect(() =>
      projectRunnerRigForKnownPath(stale, [
        ...input.playerView.own.rig!,
        target,
      ]),
    ).toThrow();
    assertReplay(state, after);
  },
);
