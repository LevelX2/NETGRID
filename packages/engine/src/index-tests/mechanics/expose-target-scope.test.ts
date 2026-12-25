import { describe, expect, it } from "vitest";
import type { CardInstanceId, GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  onrV1Game,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";

function conceal(state: GameState, cardId: CardInstanceId) {
  state.cardInstances[cardId]!.rezzed = false;
  state.cardInstances[cardId]!.faceup = false;
  return cardId;
}

function fixture(definitionId = 254, includeConcealedRoots = true) {
  const state = toRunnerTurn(onrV1Game(`expose-target-scope-${definitionId}`));
  const sourceId = addInstalledRunnerProgramForTest(
    state,
    definitionId,
    "source",
  );
  state.runner.credits = 10;
  state.runner.memoryUsed = 1;
  const roots = includeConcealedRoots
    ? [
        conceal(state, addRezzedCorpRootForTest(state, 117, "r1", "node")),
        conceal(state, addRezzedCorpRootForTest(state, 424, "r2", "agenda")),
        conceal(state, addRezzedCorpRootForTest(state, 578, "hq", "upgrade")),
      ]
    : [];
  const ice = [
    conceal(state, addRezzedCorpIceForTest(state, 491, "hq", "central_ice")),
    conceal(state, addRezzedCorpIceForTest(state, 491, "r1", "remote_ice")),
  ];
  addRezzedCorpRootForTest(state, 117, "rd", "rezzed_node");
  return { state, sourceId, roots, ice };
}

function activate(state: GameState, sourceId: CardInstanceId) {
  return apply(
    state,
    "runner",
    (action) =>
      action.type === "activated_card_ability" && action.source === sourceId,
  );
}

function expectReplay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
}

describe("Expose target scopes", () => {
  it.each([0, 1, 2])(
    "offers only concealed fort roots to Mouse and exposes root %i for one action without credits",
    (index) => {
      const { state: before, sourceId, roots } = fixture();
      let state = activate(before, sourceId);
      expect(
        state.pendingChoice?.options.map((option) => option.value).sort(),
      ).toEqual([...roots].sort());
      expect(state.runner.clicks).toBe(before.runner.clicks - 1);
      expect(state.runner.credits).toBe(before.runner.credits);
      const targetId = roots[index]!;
      const option = state.pendingChoice!.options.find(
        (entry) => entry.value === targetId,
      )!;
      state = applyChoice(state, "runner", option.id);
      expect(state.pendingChoice?.source).toContain(
        "p3_36.expose_installed_card_review:",
      );
      const view = getPlayerView(state, "runner");
      const projectedRoots = view.servers.flatMap((server) => server.root);
      expect(projectedRoots.find((card) => card.instanceId === state.cardInstances[targetId]!.publicInstallation)).toMatchObject({
        known: true,
        definitionId: state.cardInstances[targetId]!.definitionId,
      });
      for (const other of roots.filter((id) => id !== targetId)) {
        expect(projectedRoots.some((card) => card.instanceId === other)).toBe(false);
      }
      expect(
        view.servers
          .flatMap((server) => server.ice)
          .every((card) => !card.known),
      ).toBe(true);
      state = applyChoice(state, "runner", "done");
      expectReplay(before, state);
    },
  );

  it("does not offer Mouse when only ICE and rezzed roots are installed", () => {
    const { state, sourceId } = fixture(254, false);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "activated_card_ability" &&
          action.source === sourceId,
      ),
    ).toBe(false);
  });

  it("revalidates Mouse's scope if a pending target binding points to ICE", () => {
    const { state: before, sourceId, ice } = fixture();
    const state = activate(before, sourceId);
    const option = state.pendingChoice!.options[0]!;
    option.value = ice[0]!;
    const action = getLegalActions(state, "runner").find(
      (entry) => entry.type === "resolve_choice",
    )!;
    const beforeHash = hashState(state);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [option.id],
      },
    });
    expect(result.ok).toBe(false);
    expect(hashState(state)).toBe(beforeHash);
  });

  it("keeps SeeYa's unrestricted scope able to expose ICE for one action and one credit", () => {
    const { state: before, sourceId, roots, ice } = fixture(270);
    let state = activate(before, sourceId);
    expect(
      state.pendingChoice?.options.map((option) => option.value).sort(),
    ).toEqual([...roots, ...ice].sort());
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    expect(state.runner.credits).toBe(before.runner.credits - 1);
    const option = state.pendingChoice!.options.find(
      (entry) => entry.value === ice[0],
    )!;
    state = applyChoice(state, "runner", option.id);
    expect(
      getPlayerView(state, "runner").servers.find(
        (server) => server.id === "hq",
      )!.ice[0],
    ).toMatchObject({ known: true, definitionId: 491, instanceId: state.cardInstances[ice[0]!]!.publicInstallation });
    state = applyChoice(state, "runner", "done");
    expectReplay(before, state);
  });
});
