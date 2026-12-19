import { afterEach, expect, it } from "vitest";
import type { AiDecision, GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { freshlyRiggedFixture } from "../../../engine/src/test-fixtures/freshly-rigged-fixture";
import { addRezzedCorpIceForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  apply,
  moveRunnerCardCopyToGrip,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  add,
  fixture as emptyGripFixture,
} from "../../../../tests/maintenance-window/look-what-turned-up/fixture";

afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "freshly-rigged-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function execute(state: GameState, decision: AiDecision) {
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
it("takes the paid mandatory install and re-evaluates the post-install central choice through the actual Engine", () => {
  const f = freshlyRiggedFixture(false);
  const target = moveRunnerCardCopyToGrip(f.state, 351);
  addRezzedCorpIceForTest(f.state, 465, "hq", "exposed-hq-wall");
  const before = structuredClone(f.state);
  const event = getLegalActions(f.state, "runner").find(
    (a) => a.type === "play_event" && a.source === f.id,
  )!;
  const played = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: event.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!played.ok) throw Error(JSON.stringify(played.error));
  const offer = input(played.state);
  expect(offer.playerView.pendingChoice?.minSelections).toBe(1);
  const decision = chooseAiAction(offer);
  expect(decision.selectedChoices?.selectedOptionIds).toHaveLength(1);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.develop_board_and_hand");
  const ids = decision.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(ids)) throw Error("missing install selection");
  const selected = offer.playerView.pendingChoice!.options.find(
    (o) => o.id === ids[0],
  )!.card!.instanceId;
  const installed = execute(played.state, decision);
  expect([
    ...installed.runner.rig.hardware,
    ...installed.runner.rig.programs,
  ]).toContain(selected);
  expect(played.state.runner.grip).toContain(selected);
  expect(installed.runner.grip).not.toContain(selected);
  expect(
    offer.playerView.pendingChoice?.options.some(
      (o) => o.card?.instanceId === target,
    ),
  ).toBe(true);
  const destination = input(installed);
  const chooseFort = chooseAiAction(destination);
  const plan = chooseFort.decisionDebug?.planFirstDecision;
  expect(plan?.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(plan?.route?.actionId).toBe(chooseFort.actionId);
  expect(chooseFort.selectedChoices?.selectedOptionIds).toEqual(["rd"]);
  const run = execute(installed, chooseFort);
  expect(run.run?.attackedServerId).toBe("rd");
  expect(
    replayEvents(before, run.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(run) });
});

it.each([true, false])(
  "distinguishes mandatory and optional native memory-sacrifice installation (mandatory: %s)",
  (required) => {
    let state = emptyGripFixture();
    state.runner.clicks = 12;
    state.runner.credits = 60;
    const eventId = required ? add(state, 1240, "required-install") : "prep";
    for (const [definition, id] of [
      [664, "wall-coverage"],
      [226, "gate-coverage"],
      [712, "sentry-coverage"],
    ] as const) {
      add(state, definition, id);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      );
    }
    const target = add(
      state,
      686,
      "non-breaker-install",
      required ? "grip" : "stack",
    );
    expect(state.runner.memoryUsed).toBe(state.runner.memoryLimit);
    expect(validateGameState(state).ok).toBe(true);
    const before = structuredClone(state);
    state = apply(
      state,
      "runner",
      (a) => a.type === "play_event" && a.source === eventId,
    );
    const io = input(state);
    const choice = io.playerView.pendingChoice!;
    expect(choice.minSelections).toBe(required ? 1 : 0);
    expect(choice.options).toHaveLength(1);
    expect(choice.options[0]?.card?.instanceId).toBe(target);
    expect(
      choice.options[0]?.runnerInstallAction?.payload
        ?.runnerProgramTrashBeforeInstall,
    ).toBe(true);
    const d = chooseAiAction(io);
    const initialPlan = d.decisionDebug?.planFirstDecision;
    expect(initialPlan?.selectedPlan?.moduleId).toBe(
      "runner.develop_board_and_hand",
    );
    expect(initialPlan?.route?.actionId).toBe(d.actionId);
    expect(d.selectedChoices?.selectedOptionIds).toEqual(
      required ? [choice.options[0]!.id] : [],
    );
    const credits = state.runner.credits;
    const quote = choice.options[0]!.runnerInstallAction!;
    const installCredits = quote.costs.reduce(
      (sum, c) => sum + (c.credits ?? 0),
      0,
    );
    state = execute(state, d);
    if (!required) {
      expect(state.runner.rig.programs).toEqual(before.runner.rig.programs);
      expect(state.runner.grip).toContain(target);
    } else {
      expect(state.pendingChoice?.continuation?.family).toBe(
        "runner_program_trash_before_install",
      );
      const mi = input(state);
      const md = chooseAiAction(mi);
      const sacrificeIds = md.selectedChoices?.selectedOptionIds;
      if (
        !Array.isArray(sacrificeIds) ||
        sacrificeIds.length !== 1 ||
        typeof sacrificeIds[0] !== "string"
      )
        throw Error("missing exact memory sacrifice");
      expect(mi.playerView.pendingChoice?.options.map((o) => o.id)).toContain(
        sacrificeIds[0],
      );
      expect(md.decisionDebug?.planFirstDecision?.leafExecutorInstanceId).toBe(
        initialPlan?.leafExecutorInstanceId,
      );
      state = execute(state, md);
      expect(state.runner.rig.programs).toContain(target);
      expect(
        state.runner.rig.programs.filter((id) =>
          before.runner.rig.programs.includes(id),
        ),
      ).toHaveLength(before.runner.rig.programs.length - 1);
      expect(state.runner.credits).toBe(credits - installCredits);
      expect(state.runner.memoryUsed).toBeLessThanOrEqual(
        state.runner.memoryLimit,
      );
      const run = chooseAiAction(input(state));
      expect(run.selectedChoices?.selectedOptionIds).toHaveLength(1);
      state = execute(state, run);
      expect(["hq", "rd"]).toContain(state.run?.attackedServerId);
    }
    expect(validateGameState(state).ok).toBe(true);
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(state),
    });
  },
);
