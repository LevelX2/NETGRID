import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  spectatorEventCursor,
  type ApiSpectatorView,
  type GameState,
  type PublicGameEvent,
  type Side,
  type VisibleCard,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  buildOpenHandPlayerViews,
  buildSpectatorPlayerViews,
  spectatorEvent,
  spectatorViewAfter,
} from "./spectator-view";

function newGame(): GameState {
  return createGameAfterSetup({
    matchId: "spectator-view",
    seed: "spectator-view",
    runnerDeck: DEMO_DECKS.demo_runner_008,
    corpDeck: DEMO_DECKS.demo_corp_008,
  });
}

/** Plays offered actions in turn, so installs, runs and accesses all occur. */
function statesOfGame(steps: number): GameState[] {
  let state = newGame();
  const states = [state];
  for (let step = 0; step < steps && !state.winner; step++) {
    const offers = (["runner", "corp"] as const).flatMap((side) =>
      getLegalActions(state, side),
    );
    const accepted = offers.some((_, attempt) => {
      const action = offers[(step * 7 + attempt) % offers.length]!;
      if (action.type === "end_turn" && attempt < offers.length - 1)
        return false;
      const result = applyAction(state, {
        matchId: state.matchId,
        side: action.side,
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        ...(state.pendingChoice && action.type === "resolve_choice"
          ? {
              selectedChoices: {
                choiceId: state.pendingChoice.choiceId,
                selectedOptionIds: state.pendingChoice.options
                  .slice(0, Math.max(1, state.pendingChoice.minSelections))
                  .map((option) => option.id),
              },
            }
          : {}),
      });
      if (result.ok) state = result.state;
      return result.ok;
    });
    if (!accepted) break;
    states.push(state);
  }
  return states;
}

function openCards(
  value: unknown,
  cards = new Map<string, number | undefined>(),
) {
  if (typeof value !== "object" || value === null) return cards;
  const card = value as Partial<VisibleCard>;
  if (card.known === true && card.instanceId)
    cards.set(card.instanceId, card.definitionId);
  for (const nested of Object.values(value)) openCards(nested, cards);
  return cards;
}

describe("spectator view of a game with a human player", () => {
  it("opens a card only if both players know it", () => {
    const states = statesOfGame(120);
    expect(states.length).toBeGreaterThan(40);
    let opened = 0;
    for (const state of states) {
      const known = {
        runner: openCards(getPlayerView(state, "runner")),
        corp: openCards(getPlayerView(state, "corp")),
      };
      const views = buildSpectatorPlayerViews(state);
      const serialized = JSON.stringify(views);
      for (const [id, definitionId] of openCards(views)) {
        opened++;
        expect(known.runner.get(id)).toBe(definitionId);
        expect(known.corp.get(id)).toBe(definitionId);
      }
      // The real id of a concealed card would link it to a later reveal.
      for (const id of Object.keys(state.cardInstances))
        if (!known.runner.has(id) || !known.corp.has(id))
          expect(serialized).not.toContain(`"${id}"`);
    }
    expect(opened).toBeGreaterThan(0);
  });

  it("keeps public counts and resources while both hands stay closed", () => {
    for (const state of statesOfGame(60)) {
      const views = buildSpectatorPlayerViews(state);
      for (const side of ["runner", "corp"] as const) {
        const native = getPlayerView(state, side);
        const view = views[side];
        expect(view.side).toBe(side);
        expect(view.own).toMatchObject({
          credits: native.own.credits,
          clicks: native.own.clicks,
          agendaPoints: native.own.agendaPoints,
          tags: native.own.tags,
          maxHandSize: native.own.maxHandSize,
          stackOrRdCount: native.own.stackOrRdCount,
        });
        expect(view.own.gripOrHq).toHaveLength(native.own.gripOrHq.length);
        expect(view.own.gripOrHq.some((card) => card.known)).toBe(false);
        expect(view.own.heapOrArchives).toHaveLength(
          native.own.heapOrArchives.length,
        );
        expect(view.opponent).toMatchObject({
          credits: native.opponent.credits,
          handCount: native.opponent.handCount,
          deckCount: native.opponent.deckCount,
          discardCount: native.opponent.discardCount,
        });
        expect(
          view.servers.map((server) => [server.id, server.ice.length]),
        ).toEqual(
          native.servers.map((server) => [server.id, server.ice.length]),
        );
      }
    }
  });

  it("drops decisions, offers and quotes that belong to one player", () => {
    const state = newGame();
    expect(getPlayerView(state, "corp").corpCentralAccessQuotes).toBeDefined();
    for (const view of Object.values(buildSpectatorPlayerViews(state))) {
      expect(view.legalActions).toEqual([]);
      expect(view.publicEvents).toEqual([]);
      expect(view).not.toHaveProperty("pendingChoice");
      expect(view).not.toHaveProperty("deckMetadata");
      expect(view).not.toHaveProperty("corpCentralAccessQuotes");
    }
  });
});

describe("spectator updates", () => {
  const event = (eventId: number, stateHashAfter: string) =>
    ({ eventId, stateHashAfter }) as PublicGameEvent;
  const view = {
    historyRevision: 0,
    publicEvents: [event(1, "a"), event(2, "b"), event(3, "c")],
  } as ApiSpectatorView;

  it("sends only the events after the one a spectator holds", () => {
    const update = spectatorViewAfter(
      view,
      spectatorEventCursor(0, event(2, "b")),
    );
    expect(update.onlyNewEvents).toBe(true);
    expect(update.view.publicEvents).toEqual([event(3, "c")]);
  });

  it("sends everything after an undo, a long pause or to a new spectator", () => {
    for (const cursor of [
      spectatorEventCursor(0, event(2, "undone")),
      spectatorEventCursor(0, event(99, "z")),
      spectatorEventCursor(0, undefined),
      null,
    ])
      expect(spectatorViewAfter(view, cursor)).toEqual({
        view,
        onlyNewEvents: false,
      });
  });
});

describe("spectator view of a game between two AIs", () => {
  it("shows each side with its own open hand and without decisions", () => {
    const state = newGame();
    const views = buildOpenHandPlayerViews(state);
    for (const side of ["runner", "corp"] as const satisfies Side[]) {
      expect(views[side].own.gripOrHq.every((card) => card.known)).toBe(true);
      expect(views[side].legalActions).toEqual([]);
      expect(views[side]).not.toHaveProperty("pendingChoice");
    }
  });
});

describe("spectator events", () => {
  const access = (serverId: "rd" | "r1"): PublicGameEvent => ({
    eventId: 1 as PublicGameEvent["eventId"],
    type: "access_card",
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    stateHashAfter: "fnv1a:00000000" as PublicGameEvent["stateHashAfter"],
    publicPayload: {
      actor: "runner",
      actionType: "access_card",
      serverId,
      cardDefinitionId: 521,
      title: "Accessed card",
      aiDecisionDebug: { plan: "private" },
      aiExplanation: "private reasoning",
      aiReasonCode: "private strategy",
      aiConfidence: 0.9,
      aiFallbackUsed: true,
      aiTimeoutUsed: true,
    },
  });

  it("does not name a card that only the Runner saw in R&D", () => {
    expect(spectatorEvent(access("rd")).publicPayload).toEqual({
      actor: "runner",
      actionType: "access_card",
      serverId: "rd",
      redactedKind: "accessed_card",
    });
  });

  it("keeps public effects and drops those of one side", () => {
    const event = access("r1");
    const effect = (
      effectId: number,
      visibility: "public" | "private_to_side",
    ) =>
      ({
        effectId,
        kind: "draw_cards",
        side: "corp",
        amount: 1,
        reason: "test",
        visibility,
      }) as const;
    const { publicPayload } = spectatorEvent({
      ...event,
      publicPayload: {
        ...event.publicPayload,
        resolvedEffects: [effect(0, "public"), effect(1, "private_to_side")],
      },
    });
    expect(publicPayload.resolvedEffects).toEqual([effect(0, "public")]);
  });

  it("names a card both players saw, without the reasoning of an AI", () => {
    expect(spectatorEvent(access("r1")).publicPayload).toEqual({
      actor: "runner",
      actionType: "access_card",
      serverId: "r1",
      cardDefinitionId: 521,
      title: "Accessed card",
    });
  });
});
