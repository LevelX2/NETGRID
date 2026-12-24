import { describe, expect, it } from "vitest";
import {
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  eventVisibilityForAction,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameEvent } from "@netgrid/shared";
import {
  apply,
  mustAction,
  putCorpCardOnTopOfRd,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  projectEngineEventToPublicEvent,
  projectEngineEventToServerRecord,
  projectReplayEventsForPerspective,
} from "./event-projection";

describe("server event projection", () => {
  it("preserves the Engine turn serial as a public cadence fact", () => {
    const event: GameEvent = {
      eventId: 10,
      type: "start_run",
      stateVersionBefore: 20,
      stateVersionAfter: 21,
      turnSerial: 9,
      stateHashAfter: "hash" as never,
      publicPayload: {
        actor: "runner",
        actionType: "start_run",
        serverId: "hq",
      },
    };

    expect(projectEngineEventToPublicEvent(event)).toMatchObject({
      turnSerial: 9,
    });
  });

  it("reveals the R&D top card only in the accessing Runner's replay and only at access", () => {
    const cardDefinitionId = 617;
    const title = CARD_DEFINITIONS_BY_ID[cardDefinitionId]!.title;
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "server-replay-rd-access-visibility",
        runnerDeck: DEMO_DECKS.demo_runner_008,
        corpDeck: DEMO_DECKS.demo_corp_008,
      }),
    );
    putCorpCardOnTopOfRd(state, cardDefinitionId);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    const run = state.eventLog.at(-1)!;
    const access = mustAction(
      state,
      "runner",
      (action) => action.type === "access_card",
    );
    state = apply(
      state,
      "runner",
      (action) => action.actionId === access.actionId,
    );
    const reveal = state.eventLog.at(-1)!;
    const events = [
      projectEngineEventToServerRecord(state.matchId, run, false, 0),
      projectEngineEventToServerRecord(
        state.matchId,
        reveal,
        eventVisibilityForAction(access) === "hidden_info_barrier",
        0,
      ),
    ];
    const [runnerRun, runnerAccess] = projectReplayEventsForPerspective(
      events,
      "runner",
    );
    const [corpRun, corpAccess] = projectReplayEventsForPerspective(
      events,
      "corp",
    );

    for (const projected of [runnerRun, corpRun]) {
      expect(projected?.type).toBe("start_run");
      expect(projected?.publicPayload).not.toHaveProperty("cardDefinitionId");
      expect(projected?.publicPayload).not.toHaveProperty("title", title);
    }
    const binding = {
      eventId: reveal.eventId,
      type: "access_card",
      stateVersionBefore: reveal.stateVersionBefore,
      stateVersionAfter: reveal.stateVersionAfter,
      historyRevision: 0,
    };
    expect(events[1]?.hiddenInfoBarrier).toBe(true);
    expect(events[1]?.stateHashAfter).toBe(reveal.stateHashAfter);
    for (const projected of [runnerRun, corpRun, runnerAccess, corpAccess]) {
      expect(projected).not.toHaveProperty("stateHashAfter");
      expect(JSON.stringify(projected)).not.toContain(reveal.stateHashAfter);
    }
    expect(runnerAccess).toMatchObject({
      ...binding,
      publicPayload: { actor: "runner", cardDefinitionId, title },
    });
    expect(corpAccess).toMatchObject({
      ...binding,
      publicPayload: { actor: "runner", redactedKind: "accessed_card" },
    });
    expect(corpAccess?.publicPayload).not.toHaveProperty("cardDefinitionId");
    expect(corpAccess?.publicPayload).not.toHaveProperty("title");
  });
});
