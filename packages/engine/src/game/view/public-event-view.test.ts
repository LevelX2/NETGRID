import { assertSafeEventPayloadForSurface } from "./surface-policy";
import { describe, expect, it } from "vitest";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  createGameAfterSetup,
  getPlayerView,
  eventVisibilityForAction,
  isHiddenInfoBarrierEvent,
} from "../../index";
import {
  apply,
  mustAction,
  putCorpCardOnTopOfRd,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { toPublicEvent } from "./public-event-view";

describe("PublicEvent projection", () => {
  it("preserves the Engine turn serial as a public cadence fact", () => {
    expect(
      toPublicEvent({
        eventId: 8,
        type: "gain_credit",
        stateVersionBefore: 10,
        stateVersionAfter: 11,
        turnSerial: 7,
        stateHashAfter: "hash" as never,
        publicPayload: {
          actor: "runner",
          actionType: "gain_credit",
        },
      }),
    ).toMatchObject({ turnSerial: 7 });
  });

  it("classifies access as a hidden-info barrier event", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "v093-event-classification",
        runnerDeck: DEMO_DECKS.demo_runner_008,
        corpDeck: DEMO_DECKS.demo_corp_008,
      }),
    );
    putCorpCardOnTopOfRd(state, 617);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    const access = mustAction(
      state,
      "runner",
      (action) => action.type === "access_card",
    );
    expect(eventVisibilityForAction(access)).toBe("hidden_info_barrier");

    state = apply(
      state,
      "runner",
      (action) => action.actionId === access.actionId,
    );
    const event = state.eventLog.at(-1);
    expect(event).toBeDefined();
    if (!event) throw new Error("Missing access event");
    expect(event.visibilityClass).toBe("hidden_info_barrier");
    expect(isHiddenInfoBarrierEvent(event)).toBe(true);
    const runnerEvent = getPlayerView(state, "runner").publicEvents.find(
      (candidate) => candidate.eventId === event.eventId,
    );
    const corpEvent = getPlayerView(state, "corp").publicEvents.find(
      (candidate) => candidate.eventId === event.eventId,
    );
    expect(runnerEvent?.publicPayload).toMatchObject({
      actionType: "access_card",
      cardDefinitionId: 617,
      title: "Project Agenda",
    });
    expect(corpEvent?.publicPayload).toMatchObject({
      actionType: "access_card",
      redactedKind: "accessed_card",
    });
    expect(corpEvent?.publicPayload).not.toHaveProperty("cardDefinitionId");
    expect(JSON.stringify(corpEvent)).not.toContain("Project Agenda");
  });

  it("detects hidden card lists when auditing a projected event", () => {
    const event = toPublicEvent({
      eventId: 2,
      type: "test",
      stateVersionBefore: 1,
      stateVersionAfter: 2,
      stateHashAfter: "hash" as never,
      publicPayload: {
        actor: "corp",
        actionType: "test",
        hqCardIds: ["secret_card"],
      },
    });
    expect(() =>
      assertSafeEventPayloadForSurface(event.publicPayload, "public_event"),
    ).toThrow(/hidden card data/i);
  });
});
