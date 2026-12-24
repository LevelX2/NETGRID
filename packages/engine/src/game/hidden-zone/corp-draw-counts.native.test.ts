import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  createGameAfterSetup,
  hashState,
  replayGameEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  keepOnlyCorpHqCards,
  putCorpRootInRemote,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { corpDrawCounts } from "./corp-draw-counts";
import { DEMO_DECKS } from "@netgrid/shared";

it.each([false, true])(
  "preserves a native zero-card refresh without opening a replacement, source=%s",
  (replacement) => {
    let state = createGameAfterSetup({
      seed: "zero-card-refresh",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: 548, quantity: 1 },
          { id: 29, quantity: 1 },
        ],
      },
      runnerDeck: DEMO_DECKS.demo_runner_001,
    });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    const source = putCorpRootInRemote(state, 548);
    Object.assign(state.cardInstances[source]!, { rezzed: true, faceup: true });
    if (replacement) {
      const group = putCorpRootInRemote(state, 29);
      Object.assign(state.cardInstances[group]!, {
        rezzed: true,
        faceup: true,
      });
    }
    keepOnlyCorpHqCards(state, []);
    expect(validateGameState(state).ok).toBe(true);
    expect(corpDrawCounts(state, 0)).toMatchObject({
      grossDrawCount: 0,
      replacement: {
        extraDrawCount: 0,
        postDrawDispositionCount: 0,
        sourceCount: 0,
      },
      mandatoryGrossDrawCount: replacement ? 2 : 1,
    });
    const action = getLegalActions(state, "corp").find(
      (a) =>
        a.source === source &&
        a.payload?.v1917AssetAbility === "rescheduler_hq_shuffle_draw",
    )!;
    expect(action).toBeDefined();
    expect(action.payload).toMatchObject({
      corpZoneTransitionProjectionGrossDrawCount: 0,
      corpZoneTransitionProjectionPostDrawDispositionCount: 0,
    });
    const before = structuredClone(state);
    const stale = applyAction(state, {
      matchId: state.matchId, side: action.side, actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
    });
    expect(stale).toMatchObject({ ok: false, error: { code: "ERR_STALE_STATE" } });
    expect(stale.state).toEqual(before);
    expect(state).toEqual(before);
    const after = apply(state, "corp", (a) => a.actionId === action.actionId);
    expect(after.corp.hq).toHaveLength(0);
    expect(after.corp.rd.slice().sort()).toEqual(before.corp.rd.slice().sort());
    for (const id of after.corp.rd)
      expect(after.cardInstances[id]?.zone).toEqual({ side: "corp", zone: "rd" });
    expect(after.corp.archives).toEqual(before.corp.archives);
    expect(state).toEqual(before);
    expect(after.pendingChoice).toBeUndefined();
    expect(after.winner).toBeNull();
    const replay = replayGameEvents(
      state,
      after.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  },
);
