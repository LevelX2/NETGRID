import type { GameState, LegalAction, Side } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  putCorpRootInRemote,
  scoreRunnerAgendaForTest,
  toRunnerTurn,
  v199CardReleaseGame,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { passRootRezWindowBeforeAccessIfOpen } from "../../test-fixtures/index-test-helpers";

// Native reproduction of SP-745, originally captured in
// test-fixtures/meta586/bizarre-unrezzed-g15-d354.json. The historical snapshot
// and its provenance remain unchanged; current games own current turn records.
function accessFixture() {
  const state = toRunnerTurn(v199CardReleaseGame("bizarre-rez-regression"));
  state.runner.credits = 20;
  state.corp.credits = 20;
  for (const definitionId of [415, 415, 588, 588])
    scoreRunnerAgendaForTest(state, definitionId);
  const sourceId = putCorpRootInRemote(state, 563);
  const agendaId = putCorpRootInRemote(state, 588);
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(6);
  expect(validateGameState(state).ok).toBe(true);
  return { state, sourceId, agendaId };
}

function act(
  state: GameState,
  side: Side,
  predicate: (action: LegalAction) => boolean,
): GameState {
  const next = apply(state, side, predicate);
  expect(validateGameState(next).ok).toBe(true);
  return next;
}

function startAccess(state: GameState, rezSourceId?: string): GameState {
  let next = act(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "r1",
  );
  if (next.timingPoint === "run.jack_out_window")
    next = act(next, "runner", (action) => action.type === "continue_run");
  if (rezSourceId)
    next = act(
      next,
      "corp",
      (action) =>
        action.type === "rez_card" && action.payload?.cardId === rezSourceId,
    );
  next = passRootRezWindowBeforeAccessIfOpen(next);
  expect(validateGameState(next).ok).toBe(true);
  return next;
}

describe("Bizarre Encryption Scheme activation (SP-745)", () => {
  it.each([false, true])(
    "requires rez for activation and preserves an activated effect after trash (rezzed %s)",
    (rezzed) => {
      const fixture = accessFixture();
      const initial = structuredClone(fixture.state);
      let state = startAccess(
        fixture.state,
        rezzed ? fixture.sourceId : undefined,
      );
      state = act(state, "runner", (action) => action.type === "access_card");
      expect(state.run?.accessedCardId).toBe(fixture.sourceId);
      expect(state.run?.runDurationEffects?.length ?? 0).toBe(rezzed ? 1 : 0);
      state = act(
        state,
        "runner",
        (action) => action.type === "trash_accessed_card",
      );
      expect(state.corp.archives).toContain(fixture.sourceId);
      expect(state.run?.runDurationEffects?.length ?? 0).toBe(rezzed ? 1 : 0);
      const agendaAccess = getLegalActions(state, "runner").find((action) => action.type === "access_card")!;
      expect(agendaAccess).toBeDefined();
      state = act(state, "runner", (action) => action.actionId === agendaAccess.actionId);
      expect(state.run?.accessedCardId).toBe(fixture.agendaId);
      state = act(state, "runner", (action) => action.type === "steal_agenda");
      if (rezzed) {
        expect(getPlayerView(state, "runner").own.agendaPoints).toBe(6);
        expect(state.winner).toBeNull();
        expect(state.delayedAccessEffects).toHaveLength(1);
        expect(state.runner.scoreArea).not.toContain(fixture.agendaId);
        expect(state.cardInstances[fixture.agendaId]!.zone).toEqual({ side: "corp", zone: "serverRoot", serverId: "r1" });
        expect(state.run).toBeUndefined();
        expect(getLegalActions(state, "runner").some((action) => action.type === "access_card" || action.type === "steal_agenda")).toBe(false);
        const afterReplacement = hashGameState(state);
        expect(applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: agendaAccess.actionId,
          clientKnownStateVersion: state.stateVersion,
          idempotencyKey: "extra-access-after-replacement",
        }).ok).toBe(false);
        expect(hashGameState(state)).toBe(afterReplacement);
        expect(
          state.corp.servers.find((server) => server.id === "r1")?.root,
        ).toContain(fixture.agendaId);
        state = startAccess(state);
        expect(state.run?.attackedServerId).toBe("r1");
        state = act(state, "runner", (action) => action.type === "access_card");
        expect(state.run?.accessedCardId).toBe(fixture.agendaId);
        expect(state.run?.runDurationEffects?.length ?? 0).toBe(0);
        state = act(
          state,
          "runner",
          (action) => action.type === "steal_agenda",
        );
      } else {
        expect(state.delayedAccessEffects?.length ?? 0).toBe(0);
      }
      expect(getPlayerView(state, "runner").own.agendaPoints).toBe(8);
      expect(state.runner.scoreArea.filter((id) => id === fixture.agendaId)).toHaveLength(1);
      expect(state.cardInstances[fixture.agendaId]!.zone).toEqual({ side: "runner", zone: "scoreArea" });
      expect(state.corp.servers.find(({ id }) => id === "r1")?.root ?? []).not.toContain(fixture.agendaId);
      expect(state.winner).toBe("runner");
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashGameState(replay.state)).toBe(hashGameState(state));
    },
  );
});
