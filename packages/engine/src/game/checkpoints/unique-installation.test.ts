import { describe, expect, it } from "vitest";
import {
  RULES_FORMAT_IDS,
  type GameState,
  type LegalAction,
  type RulesFormatId,
} from "@netgrid/shared";
import {
  createGame,
  applyAction,
  getLegalActions,
  getPlayerView,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  removeEverywhere,
  scoreCorpAgendaForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { hashState } from "../hash";
import { UNIQUE_CLEANUP_SOURCE } from "./unique-checkpoint";

function stateWithCopies(definitionId: number, format: RulesFormatId) {
  const state = createGame({
    rulesFormatId: format,
    seed: "unique-install",
    setupMode: "completed",
    runnerDeck: {
      id: "unique-probe",
      name: "Unique probe",
      side: "runner",
      identity: 587,
      cards: [{ id: definitionId, quantity: 2 }],
    },
  });
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.runner.clicks = 4;
  state.runner.credits = 100;
  return state;
}
function perform(
  state: GameState,
  action: LegalAction,
  selectedChoices?: string[],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices
      ? {
          selectedChoices: {
            selectedOptionIds: selectedChoices,
            choiceId: state.pendingChoice!.choiceId,
          },
        }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result;
}
function install(state: GameState) {
  const action = getLegalActions(state, "runner").find(
    (action) => action.type === "install_card",
  );
  expect(action).toBeDefined();
  return perform(state, action!).state;
}

describe("classical Unique installation checkpoint", () => {
  it.each([true, false])(
    "restores the actual optional rez after an Archives installation, only if its copy remains (new: %s)",
    (keepNew) => {
      let state = createGame({
        setupMode: "completed",
        seed: "unique-archives",
        corpDeck: {
          id: "unique-archives",
          name: "Unique Archives",
          side: "corp",
          identity: 3,
          cards: [
            { id: 29, quantity: 2 },
            { id: 646, quantity: 1 },
          ],
        },
      });
      state.activeSide = "corp";
      state.phase = "corp_action_phase";
      state.timingPoint = "corp_action.main";
      state.corp.clicks = 3;
      state.corp.credits = 20;
      const source = scoreCorpAgendaForTest(state, 646);
      state.cardInstances[source]!.counters = { rebuild: 3 };
      state = perform(
        state,
        getLegalActions(state, "corp").find(
          (action) =>
            action.type === "install_card" &&
            action.payload?.serverId === "new_remote" &&
            state.cardInstances[String(action.payload.cardId)]?.definitionId ===
              29,
        )!,
      ).state;
      const oldId = state.corp.servers.flatMap((server) => server.root)[0]!;
      const newId = state.corp.hq.find(
        (id) => state.cardInstances[id]!.definitionId === 29,
      )!;
      removeEverywhere(state, newId);
      state.corp.archives.push(newId);
      state.cardInstances[newId]!.zone = { side: "corp", zone: "archives" };
      state.cardInstances[newId]!.faceup = true;
      const initial = structuredClone(state),
        eventStart = state.eventLog.length;
      const installAction = getLegalActions(state, "corp").find(
        (action) =>
          action.type === "activated_card_ability" &&
          action.source === source &&
          action.payload?.targetCardId === newId &&
          action.payload?.serverId === "new_remote",
      )!;
      expect(installAction).toBeDefined();
      state = perform(state, installAction).state;
      expect(state.pendingChoice?.source).toBe(UNIQUE_CLEANUP_SOURCE);
      state = perform(
        state,
        getLegalActions(state, "corp").find(
          (action) => action.type === "resolve_choice",
        )!,
        [`keep_${keepNew ? newId : oldId}`],
      ).state;
      if (keepNew) {
        expect(state.pendingChoice?.source).toBe(
          "corp.archives_root_install_rez",
        );
        const rez = getLegalActions(state, "corp").find(
          (action) => action.type === "resolve_choice",
        )!;
        state = perform(state, rez, ["rez"]).state;
        expect(state.cardInstances[newId]!.rezzed).toBe(true);
      } else expect(state.pendingChoice).toBeUndefined();
      const keptId = keepNew ? newId : oldId;
      const discardedId = keepNew ? oldId : newId;
      expect(state.corp.servers.flatMap((server) => server.root)).toEqual([
        keptId,
      ]);
      expect(state.corp.archives).toContain(discardedId);
      expect(state.cardInstances[discardedId]!.zone).toEqual({
        side: "corp",
        zone: "archives",
      });
      expect(state.cardInstances[source]!.counters?.rebuild).toBe(2);
      expect(state).not.toHaveProperty("choiceContinuationOriginAction");
      expect(state.corp.clicks).toBe(1);
      const replay = replayEvents(initial, state.eventLog.slice(eventStart));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    },
  );
  it("includes unrezzed Corp copies without exposing the private choice or kept instance", () => {
    let state = createGame({
      setupMode: "completed",
      seed: "hidden-unique",
      corpDeck: {
        id: "unique-corp",
        name: "Unique Corp",
        side: "corp",
        identity: 3,
        cards: [{ id: 29, quantity: 2 }],
      },
    });
    state.activeSide = "corp";
    state.phase = "corp_action_phase";
    state.timingPoint = "corp_action.main";
    state.corp.clicks = 3;
    state.corp.credits = 20;
    for (let count = 0; count < 2; count++)
      state = perform(
        state,
        getLegalActions(state, "corp").find(
          (action) =>
            action.type === "install_card" &&
            action.payload?.serverId === "new_remote",
        )!,
      ).state;
    expect(state.pendingChoice?.source).toBe(UNIQUE_CLEANUP_SOURCE);
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      "Strategic Planning Group",
    );
    expect(getPlayerView(state, "corp").pendingChoice?.options).toHaveLength(2);
    const keepId = state.uniqueCleanup!.candidateIds[0]!;
    const result = perform(
      state,
      getLegalActions(state, "corp").find(
        (action) => action.type === "resolve_choice",
      )!,
      [`keep_${keepId}`],
    );
    expect(result.state.corp.servers.flatMap((server) => server.root)).toEqual([
      keepId,
    ]);
    expect(JSON.stringify(result.event.publicPayload)).not.toContain(keepId);
    expect(validateGameState(result.state).ok).toBe(true);
  });
  it.each(RULES_FORMAT_IDS)(
    "allows the second printed Unique copy in %s, pays once and keeps either instance",
    (format) => {
      for (const keepOld of [true, false]) {
        let state = install(stateWithCopies(204, format));
        const oldId = state.runner.rig.resources[0]!;
        state.cardInstances[oldId]!.counters = { bit: 2 };
        const oldCredits = state.runner.credits;
        state = install(state);
        expect(state.runner.rig.resources).toHaveLength(2);
        expect(state.pendingChoice?.source).toBe(UNIQUE_CLEANUP_SOURCE);
        expect(getLegalActions(state, "corp")).toHaveLength(0);
        const keepId = state.runner.rig.resources.find((id) =>
          keepOld ? id === oldId : id !== oldId,
        )!;
        const discardId = state.runner.rig.resources.find(
          (id) => id !== keepId,
        )!;
        const actor = getPlayerView(state, "runner");
        expect(actor.pendingChoice?.options).toHaveLength(2);
        expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
        const action = getLegalActions(state, "runner").find(
          (action) => action.type === "resolve_choice",
        )!;
        const before = hashState(state);
        const stale = applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: action.actionId,
          clientKnownStateVersion: state.stateVersion - 1,
          selectedChoices: {
            choiceId: state.pendingChoice!.choiceId,
            selectedOptionIds: [`keep_${keepId}`],
          },
        });
        expect(stale.ok).toBe(false);
        expect(hashState(state)).toBe(before);
        const result = perform(state, action, [`keep_${keepId}`]);
        state = result.state;
        expect(state.runner.rig.resources).toEqual([keepId]);
        expect(state.runner.heap).toEqual([discardId]);
        expect(state.cardInstances[discardId]!.zone).toEqual({
          side: "runner",
          zone: "heap",
        });
        expect(state.runner.clicks).toBe(2);
        expect(state.runner.credits).toBe(oldCredits - 0);
        expect(state.cardInstances[keepId]!.counters).toEqual(
          keepOld ? { bit: 2 } : undefined,
        );
        expect(state.pendingChoice).toBeUndefined();
        expect(validateGameState(state).ok).toBe(true);
        expect(result.event.publicPayload.uniqueCleanupResolved).toBe(true);
      }
    },
  );
  it.each(
    RULES_FORMAT_IDS.flatMap((format) =>
      [152, 157].map((definitionId) => ({ format, definitionId })),
    ),
  )(
    "applies format-conditional Unique to $definitionId only in Revised ($format)",
    ({ format, definitionId }) => {
      let state = install(stateWithCopies(definitionId, format));
      state = install(state);
      expect(state.pendingChoice?.source === UNIQUE_CLEANUP_SOURCE).toBe(
        format === "revised_constructed",
      );
      expect(
        getPlayerView(state, "runner").own.rig?.[0]?.subtypes?.includes(
          "unique",
        ),
      ).toBe(format === "revised_constructed");
    },
  );
});
