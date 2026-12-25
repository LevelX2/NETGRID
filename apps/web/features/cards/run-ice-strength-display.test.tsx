import { renderToStaticMarkup } from "react-dom/server";
import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  CARD_DEFINITIONS_BY_ID,
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import messages from "../../messages/de.json";
import { CardView } from "./CardView";
import {
  enrichVisibleCard,
  iceStrengthBadgeValue,
  strengthModifierBadgeValue,
} from "./card-view-model";

const COYOTE = 74;
const WALL = 589;

function act(state: GameState, matches: (action: LegalAction) => boolean) {
  const action = getLegalActions(state, state.activeSide).find(matches);
  if (!action) throw new Error("Missing test action");
  const result = applyAction(state, {
    matchId: state.matchId,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    side: action.side,
    idempotencyKey: `strength-display-${state.stateVersion}-${action.actionId}`,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.state;
}

function enterEncounter(state: GameState, iceId: CardInstanceId) {
  for (let step = 0; step < 5; step++) {
    if (state.run?.encounteredIceId === iceId) return state;
    state = act(state, (action) => action.type === "continue_run");
  }
  throw new Error("Test did not enter the expected encounter");
}

function fixture() {
  let state = createGameAfterSetup({
    seed: "two-coyote-strength-display",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: COYOTE, quantity: 2 }],
    },
  });
  const install = (
    definitionId: number,
    serverId: "rd" | "hq",
    rezzed = true,
  ) => {
    const server = state.corp.servers.find(
      (candidate) => candidate.id === serverId,
    )!;
    const instance = Object.values(state.cardInstances).find(
      (card) =>
        card.definitionId === definitionId && card.zone.zone !== "serverIce",
    )!;
    const id = instance.instanceId;
    state.corp.hq = state.corp.hq.filter((cardId) => cardId !== id);
    state.corp.rd = state.corp.rd.filter((cardId) => cardId !== id);
    state.corp.archives = state.corp.archives.filter((cardId) => cardId !== id);
    server.ice.push(id);
    instance.zone = { side: "corp", zone: "serverIce", serverId };
    instance.rezzed = rezzed;
    instance.faceup = rezzed;
    return id;
  };
  const hidden = install(590, "rd", false);
  const wall = install(WALL, "rd");
  const innerCoyote = install(COYOTE, "rd");
  const outerCoyote = install(COYOTE, "rd");
  const otherServer = install(WALL, "hq");
  state.runner.credits = 20;
  state = act(state, (action) => action.type === "mandatory_draw");
  state = act(state, (action) => action.type === "end_turn");
  state = act(
    state,
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "rd",
  );
  state = enterEncounter(state, outerCoyote);
  return { state, hidden, wall, innerCoyote, outerCoyote, otherServer };
}

function detailsFor(
  card: VisibleCard,
  printedStrength: number | null | undefined = CARD_DEFINITIONS_BY_ID[
    card.definitionId!
  ]!.strength,
) {
  return {
    [card.definitionId!]: {
      catalogCardId: card.definitionId!,
      title: card.title!,
      side: "corp" as const,
      type: "ice",
      subtypes: card.subtypes ?? [],
      text: card.rulesText ?? "",
      setId: "test",
      setName: "Test",
      collectorNumber: "1",
      numeric: { strength: printedStrength ?? null },
    },
  };
}

function display(
  state: GameState,
  id: CardInstanceId,
  side: "runner" | "corp" = "runner",
) {
  const view = getPlayerView(state, side);
  const card = visibleInstalledIce(state, view, id, side);
  return enrichVisibleCard(card, card.known ? detailsFor(card) : {}, view);
}

function visibleInstalledIce(
  state: GameState,
  view: ReturnType<typeof getPlayerView>,
  id: CardInstanceId,
  side: "runner" | "corp",
) {
  const ref = side === "corp" ? id : publicInstallationOf(state, id);
  const card = view.servers
    .flatMap((server) => server.ice)
    .find((ice) => ice.instanceId === ref)!;
  expect(card).toMatchObject({ known: true, definitionId: state.cardInstances[id]!.definitionId });
  if (side === "runner") expect(ref).not.toBe(id);
  return card;
}

function passCoyote(state: GameState, decision: "pay" | "continue") {
  state = act(state, (action) => action.type === "continue_run");
  return act(
    state,
    (action) =>
      action.payload?.postPassFutureStrengthAbility ===
        "cancel_future_ice_strength_bonus" &&
      action.payload.decision === decision,
  );
}

describe("run ICE strength display", () => {
  it("shows two allowed Coyote bonuses on remaining ICE, clears them at run end and replays exactly", () => {
    const setup = fixture();
    let { state } = setup;
    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = passCoyote(state, "continue");
    expect(strengthModifierBadgeValue(display(state, setup.wall))).toBe(1);
    expect(strengthModifierBadgeValue(display(state, setup.innerCoyote))).toBe(
      1,
    );
    expect(
      strengthModifierBadgeValue(display(state, setup.outerCoyote)),
    ).toBeNull();
    state = enterEncounter(state, setup.innerCoyote);
    state = passCoyote(state, "continue");

    for (const side of ["runner", "corp"] as const) {
      const before = hashState(state);
      const view = getPlayerView(state, side);
      const serialized = JSON.stringify(view);
      const card = visibleInstalledIce(state, view, setup.wall, side);
      const enriched = enrichVisibleCard(card, detailsFor(card), view);
      expect(enriched.strength).toBe(
        CARD_DEFINITIONS_BY_ID[WALL]!.strength! + 2,
      );
      expect(strengthModifierBadgeValue(enriched)).toBe(2);
      expect(card.strength).toBe(CARD_DEFINITIONS_BY_ID[WALL]!.strength);
      expect(JSON.stringify(view)).toBe(serialized);
      expect(hashState(state)).toBe(before);
      expect(
        strengthModifierBadgeValue(display(state, setup.otherServer, side)),
      ).toBeNull();
      expect(
        strengthModifierBadgeValue(display(state, setup.innerCoyote, side)),
      ).toBeNull();
    }

    const boostedCard = display(state, setup.wall);
    const markup = renderToStaticMarkup(
      <IntlProvider locale="de" messages={messages} timeZone="UTC">
        <CardView card={boostedCard} displayMode="placeholder" />
      </IntlProvider>,
    );
    expect(markup).toContain('data-testid="strength-modifier-badge"');
    expect(markup).toContain("+2 Stärke");
    const runnerHidden = getPlayerView(state, "runner").servers.find(
      (server) => server.id === "rd",
    )!.ice[0]!;
    expect(runnerHidden.known).toBe(false);
    expect(
      enrichVisibleCard(runnerHidden, {}, getPlayerView(state, "runner")),
    ).not.toHaveProperty("strength");
    expect(
      strengthModifierBadgeValue(display(state, setup.hidden, "corp")),
    ).toBeNull();

    state = enterEncounter(state, setup.wall);
    expect(strengthModifierBadgeValue(display(state, setup.wall))).toBe(2);
    state = act(state, (action) => action.type === "continue_run");
    expect(state.run).toBeUndefined();
    const endedView = getPlayerView(state, "runner");
    expect(
      strengthModifierBadgeValue(
        enrichVisibleCard(boostedCard, detailsFor(boostedCard), endedView),
      ),
    ).toBeNull();
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it.each([
    ["pay", "pay", null],
    ["pay", "continue", 1],
    ["continue", "pay", 1],
  ] as const)(
    "updates the badge after %s then %s without cancelling earlier bonuses",
    (first, second, expected) => {
      const setup = fixture();
      let state = passCoyote(setup.state, first);
      state = enterEncounter(state, setup.innerCoyote);
      state = passCoyote(state, second);
      expect(strengthModifierBadgeValue(display(state, setup.wall))).toBe(
        expected,
      );
    },
  );

  it("uses the engine's net strength for negative, zero and variable-strength badges", () => {
    const setup = fixture();
    const state = passCoyote(setup.state, "continue");
    state.cardInstances[setup.wall]!.strengthModifier = -1;
    expect(strengthModifierBadgeValue(display(state, setup.wall))).toBeNull();
    state.cardInstances[setup.wall]!.strengthModifier = -2;
    expect(strengthModifierBadgeValue(display(state, setup.wall))).toBe(-1);
    const view = getPlayerView(state, "runner");
    const card = visibleInstalledIce(state, view, setup.wall, "runner");
    const enriched = enrichVisibleCard(card, detailsFor(card, null), view);
    expect(iceStrengthBadgeValue(enriched)).toBe(
      card.effectiveRunQuote!.encounterStrength,
    );
  });

  it.each(["runner", "corp"] as const)(
    "shows signed encounter strength below zero to %s",
    (side) => {
      const { state, wall } = fixture();
      const view = getPlayerView(state, side);
      const ice = visibleInstalledIce(state, view, wall, side);
      ice.strength = 2;
      ice.effectiveRunQuote!.encounterStrength = -3;
      const enriched = enrichVisibleCard(ice, detailsFor(ice, 2), view);
      expect(enriched.strength).toBe(-3);
      expect(strengthModifierBadgeValue(enriched)).toBe(-5);
      expect(
        iceStrengthBadgeValue(
          enrichVisibleCard(ice, detailsFor(ice, null), view),
        ),
      ).toBe(-3);
      expect(ice.strength).toBe(2);
      delete ice.strength;
      expect(enrichVisibleCard(ice, detailsFor(ice, 2), view).strength).toBe(
        -3,
      );
    },
  );

  it("rejects missing or mismatched encounter quotes instead of showing an unboosted value", () => {
    const setup = fixture();
    const state = passCoyote(setup.state, "continue");
    for (const invalid of [
      "missing",
      "instance",
      "definition",
      "strength",
      "fraction",
    ] as const) {
      const view = getPlayerView(state, "runner");
      const card = visibleInstalledIce(state, view, setup.wall, "runner");
      if (invalid === "missing") delete card.effectiveRunQuote;
      if (invalid === "instance")
        card.effectiveRunQuote!.iceInstanceId = "foreign-ice";
      if (invalid === "definition")
        card.effectiveRunQuote!.iceDefinitionId = COYOTE;
      if (invalid === "strength")
        delete card.effectiveRunQuote!.encounterStrength;
      if (invalid === "fraction")
        card.effectiveRunQuote!.encounterStrength = -1.5;
      expect(() => enrichVisibleCard(card, detailsFor(card), view)).toThrow(
        "ice_display_encounter_strength_quote_invalid",
      );
    }
  });
});
