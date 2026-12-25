import type {
  CardInstanceId,
  DeckDefinition,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGame, getPlayerView, hashState, replayEvents } from "../../index";
import { assertNoConcealedCardReference } from "../../test-fixtures/concealed-reference-guard.test-support";
import { uninstallCorpInstalledCardToHq } from "../../game/state/zone-mutation";
import {
  hiddenTwin,
  playerOutput,
} from "../../test-fixtures/hidden-information-twin";
import {
  apply,
  applyChoices,
  mustAction,
  removeEverywhere,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const HOSTILE_TAKEOVER = 415;
const BBS_WHISPERING_CAMPAIGN = 521;
const VAPOR_OPS = 559;
const DATA_WALL = 449;
const QUANDARY = 473;
const FILTER = 456;
const NEW_BLOOD = 506;
const SEEYA = 270;
const SMARTEYE = 277;
const FORGED_ACTIVATION_ORDERS = 298;
const CHIBA_BANK_ACCOUNT = 191;
const EXPENDABLE_FAMILY_MEMBER = 198;

const deck = (side: Side, identity: number, ids: number[]): DeckDefinition => ({
  id: `boundary-${side}`,
  name: `Boundary ${side}`,
  side,
  identity,
  cards: ids.map((id) => ({ id, quantity: 4 })),
});

function game(hq: number[], grip: number[] = []): GameState {
  const state = createGame({
    seed: "hidden-information-boundary",
    setupMode: "completed",
    corpDeck: deck("corp", 3, [
      HOSTILE_TAKEOVER,
      BBS_WHISPERING_CAMPAIGN,
      VAPOR_OPS,
      DATA_WALL,
      QUANDARY,
      FILTER,
      NEW_BLOOD,
    ]),
    runnerDeck: deck("runner", 587, [
      SEEYA,
      SMARTEYE,
      FORGED_ACTIVATION_ORDERS,
      CHIBA_BANK_ACCOUNT,
      EXPENDABLE_FAMILY_MEMBER,
    ]),
  });
  state.corp.credits = 30;
  state.runner.credits = 30;
  arrangeHand(state, "corp", hq);
  arrangeHand(state, "runner", grip);
  return apply(state, "corp", (action) => action.type === "mandatory_draw");
}

/** The hand holds exactly these cards in this order; the rest is the deck. */
function arrangeHand(state: GameState, side: Side, definitions: number[]) {
  const identity = state[side].identity;
  const own = Object.values(state.cardInstances).filter(
    (card) => card.owner === side && card.instanceId !== identity,
  );
  const hand: CardInstanceId[] = [];
  for (const definitionId of definitions)
    hand.push(
      own.find(
        (card) =>
          card.definitionId === definitionId && !hand.includes(card.instanceId),
      )!.instanceId,
    );
  const rest = own
    .map((card) => card.instanceId)
    .filter((id) => !hand.includes(id));
  for (const id of [...hand, ...rest]) removeEverywhere(state, id);
  const place = (ids: CardInstanceId[], zone: string) => {
    for (const id of ids)
      state.cardInstances[id]!.zone = { side, zone } as never;
  };
  if (side === "corp") {
    state.corp.hq = hand;
    state.corp.rd = rest;
    place(hand, "hq");
    place(rest, "rd");
  } else {
    state.runner.grip = hand;
    state.runner.stack = rest;
    place(hand, "grip");
    place(rest, "stack");
  }
}

const inRd = (state: GameState, definitionId: number) =>
  [...state.corp.rd]
    .reverse()
    .find((id) => state.cardInstances[id]!.definitionId === definitionId)!;
const inStack = (state: GameState, definitionId: number) =>
  [...state.runner.stack]
    .reverse()
    .find((id) => state.cardInstances[id]!.definitionId === definitionId)!;

function install(state: GameState, cardId: CardInstanceId, serverId: string) {
  return apply(
    state,
    "corp",
    (action) =>
      action.type === "install_card" &&
      action.payload?.cardId === cardId &&
      action.payload?.serverId === serverId,
  );
}

const byType = (type: LegalAction["type"]) => (action: LegalAction) =>
  action.type === type;
const credit = (state: GameState, side: Side) =>
  apply(state, side, byType("gain_credit"));

function toRunner(state: GameState): GameState {
  while (state.corp.clicks > 0) state = credit(state, "corp");
  state = apply(state, "corp", byType("end_turn"));
  return state;
}

const lastEvent = (state: GameState) => state.eventLog.at(-1)!.publicPayload;
const reference = (state: GameState, id: CardInstanceId) =>
  state.cardInstances[id]!.publicInstallation;
const slot = (state: GameState, side: Side, serverId: string) =>
  playerOutput(state, side).view.servers.find(({ id }) => id === serverId)!;

/** Applies one step to both positions and compares the opponent's output. */
function step(
  pair: [GameState, GameState],
  viewer: Side,
  perform: (state: GameState, index: 0 | 1) => GameState,
): [GameState, GameState] {
  const next: [GameState, GameState] = [
    perform(pair[0], 0),
    perform(pair[1], 1),
  ];
  for (const state of next)
    assertNoConcealedCardReference(state, state.eventLog.at(-1)!);
  expect(playerOutput(next[1], viewer)).toEqual(playerOutput(next[0], viewer));
  return next;
}

describe("installed Corp cards the Runner cannot tell apart", () => {
  it.each([
    [
      "agenda and asset",
      HOSTILE_TAKEOVER,
      BBS_WHISPERING_CAMPAIGN,
      "new_remote",
    ],
    ["two assets", BBS_WHISPERING_CAMPAIGN, VAPOR_OPS, "new_remote"],
    ["two ICE", DATA_WALL, QUANDARY, "hq"],
  ])(
    "gives the Runner the same output for %s until the Runner turn",
    (_name, first, second, serverId) => {
      const state = game([first]);
      const left = state.corp.hq[0]!;
      const right = inRd(state, second);
      const twin = hiddenTwin(state, left, right);
      let pair = step([state, twin], "runner", (position, index) =>
        install(position, index ? right : left, serverId),
      );
      expect(lastEvent(pair[0]).installedPositionKey).toBeDefined();
      // Control: the owner does see the difference.
      expect(playerOutput(pair[1], "corp")).not.toEqual(
        playerOutput(pair[0], "corp"),
      );
      expect(hashState(pair[1])).not.toBe(hashState(pair[0]));
      pair = step(pair, "runner", toRunner);
      const text = JSON.stringify(playerOutput(pair[0], "runner"));
      expect(text).not.toContain(`"${left}"`);
      expect(text).not.toContain("stateHashAfter");
    },
  );

  it("separates several cards and copies in one fort without naming them", () => {
    const state = game([DATA_WALL, DATA_WALL, QUANDARY]);
    const [first, copy, other] = state.corp.hq as [string, string, string];
    // The twin exchanges a copy with a different card inside the same hand.
    const twin = hiddenTwin(state, copy, other);
    let pair: [GameState, GameState] = [state, twin];
    const keys: unknown[] = [];
    for (const [left, right] of [
      [first, first],
      [copy, other],
      [other, copy],
    ]) {
      pair = step(pair, "runner", (position, index) =>
        install(position, index ? right! : left!, "rd"),
      );
      keys.push(lastEvent(pair[0]).installedPositionKey);
    }
    expect(new Set(keys).size).toBe(3);
  });
});

describe("life cycle of a public installation", () => {
  it("keeps the reference while the Runner can follow the card", () => {
    let state = game([DATA_WALL, QUANDARY], [SEEYA]);
    const [wall, gate] = state.corp.hq as [string, string];
    state = install(state, wall, "rd");
    const installed = lastEvent(state).installedPositionKey;
    state = install(state, gate, "rd");
    state = toRunner(state);
    state = apply(state, "runner", byType("install_card"));
    state = apply(
      state,
      "runner",
      ({ type, source }) =>
        type === "activated_card_ability" &&
        state.cardInstances[source]?.definitionId === SEEYA,
    );
    const offered = playerOutput(state, "runner");
    expect(JSON.stringify(offered)).not.toContain(wall);
    expect(JSON.stringify(offered)).not.toContain(gate);
    const target = state.pendingChoice!.options.find(
      ({ value }) => value === wall,
    )!;
    state = applyChoices(state, "runner", [target.id]);
    // Lawfully gained knowledge: the review names the card and its slot. The
    // chronicle keeps it; the board covers the card again after the review.
    const observation = {
      cardDefinitionId: DATA_WALL,
      exposedServerId: "rd",
      exposedArea: "ice",
      exposedIndex: 0,
    };
    expect(lastEvent(state)).toMatchObject(observation);
    expect(slot(state, "runner", "rd").ice).toMatchObject([
      { known: true, definitionId: DATA_WALL, rezzed: false },
      { known: false },
    ]);
    if (state.pendingChoice) state = applyChoices(state, "runner", ["done"]);
    expect(playerOutput(state, "runner").view.publicEvents).toContainEqual(
      expect.objectContaining({
        publicPayload: expect.objectContaining(observation),
      }),
    );
    expect(reference(state, wall)).toBe(installed);

    state = apply(
      state,
      "runner",
      ({ type, payload }) => type === "start_run" && payload?.serverId === "rd",
    );
    state = apply(state, "corp", byType("rez_ice"));
    expect(lastEvent(state).installedPositionKey).toBe(reference(state, gate));
    expect(reference(state, gate)).not.toBe(installed);
  });

  it("ends the reference and the knowledge when the card returns to HQ", () => {
    let state = game([BBS_WHISPERING_CAMPAIGN]);
    const card = state.corp.hq[0]!;
    state = install(state, card, "new_remote");
    const first = lastEvent(state).installedPositionKey;
    state = apply(state, "corp", byType("rez_card"));
    const server = state.corp.servers.at(-1)!.id;
    expect(slot(state, "runner", server).root[0]).toMatchObject({ known: true, instanceId: first });
    expect(slot(state, "corp", server).root[0]?.instanceId).toBe(card);
    expect(JSON.stringify(playerOutput(state, "runner"))).not.toContain(card);
    uninstallCorpInstalledCardToHq(state, card);
    expect(reference(state, card)).toBeUndefined();
    state = credit(state, "corp");
    // The returned card is again indistinguishable from the rest of the deck.
    const other = inRd(state, VAPOR_OPS);
    const pair = step(
      [state, hiddenTwin(state, card, other)],
      "runner",
      (position, index) =>
        install(position, index ? other : card, "new_remote"),
    );
    expect(lastEvent(pair[0]).installedPositionKey).not.toBe(first);
    const again = apply(pair[0], "corp", byType("rez_card"));
    expect(slot(again, "runner", again.corp.servers.at(-1)!.id).root[0]?.instanceId)
      .toBe(reference(again, card));
    expect(JSON.stringify(playerOutput(again, "runner"))).not.toContain(card);
  });

  it.each(["hq", "rd"])("keeps the physical copy out of %s access and its offers", (serverId) => {
    let state = toRunner(game([HOSTILE_TAKEOVER]));
    arrangeHand(state, "corp", [HOSTILE_TAKEOVER]);
    state = apply(state, "runner", a => a.type === "start_run" && a.payload?.serverId === serverId);
    while (!state.run?.accessedCardId)
      state = apply(state, state.activeSide, a => ["continue_run", "decline_rez", "access_card"].includes(a.type));
    const id = state.run.accessedCardId;
    if (serverId === "hq") {
      expect(getPlayerView(state, "corp").run?.accessedCard?.instanceId).toBe(id);
      expect(getPlayerView(state, "corp", { publicTable: true }).run?.accessedCard?.instanceId)
        .toBe("current-access");
    }
    const output = playerOutput(state, "runner");
    expect(output.view.run?.accessedCard).toMatchObject({
      known: true, definitionId: state.cardInstances[id]!.definitionId, instanceId: "current-access",
    });
    expect(JSON.stringify(output)).not.toContain(id);
    const steal = output.view.legalActions.find(a => a.type === "steal_agenda")!;
    expect(steal.source).toBe("current-access");
    const scored = apply(state, "runner", a => a.actionId === steal.actionId);
    expect(scored.runner.scoreArea).toContain(id);
    expect(JSON.stringify(playerOutput(scored, "runner"))).not.toContain(id);
    expect(playerOutput(scored, "runner").view.own.scoreArea[0]?.instanceId).toBe("runner-score-1");
  });

  it("does not hand an accessed identity to a replacement", () => {
    let state = game([VAPOR_OPS, BBS_WHISPERING_CAMPAIGN]);
    const [seen, replacement] = state.corp.hq as [string, string];
    state = install(state, seen, "new_remote");
    const serverId = state.corp.servers.at(-1)!.id;
    const installed = reference(state, seen);
    state = toRunner(state);
    state = apply(
      state,
      "runner",
      ({ type, payload }) =>
        type === "start_run" && payload?.serverId === serverId,
    );
    while (state.run) {
      const side: Side = state.activeSide;
      const passive = mustAction(state, side, ({ type }) =>
        [
          "access_card",
          "decline_trash",
          "decline_rez",
          "continue_run",
        ].includes(type),
      );
      state = apply(
        state,
        side,
        ({ actionId }) => actionId === passive.actionId,
      );
    }
    // Accessed and covered again: still known, still the same installation.
    expect(state.cardInstances[seen]).toMatchObject({ faceup: false });
    expect(slot(state, "runner", serverId).root[0]).toMatchObject({
      known: true,
      definitionId: VAPOR_OPS,
    });
    expect(reference(state, seen)).toBe(installed);

    while (state.runner.clicks > 0) state = credit(state, "runner");
    state = apply(state, "runner", byType("end_turn"));
    state = apply(state, "corp", byType("mandatory_draw"));
    const hidden = inRd(state, HOSTILE_TAKEOVER);
    const [left, right] = step(
      [state, hiddenTwin(state, replacement, hidden)],
      "runner",
      (position, index) =>
        install(position, index ? hidden : replacement, serverId),
    );
    expect(slot(left, "runner", serverId).root).toMatchObject([
      { known: false },
    ]);
    expect(reference(left, replacement)).not.toBe(installed);
    expect(right.corp.archives).toEqual([seen]);
  });

  it("forgets every order that the Corp chose while the Runner looked away", () => {
    let state = game([DATA_WALL, QUANDARY, FILTER, NEW_BLOOD]);
    const [a, b, c, operation] = state.corp.hq as string[];
    state.corp.clicks = 5;
    state = install(state, a!, "hq");
    state = install(state, b!, "hq");
    state = install(state, c!, "rd");
    const before = [a!, b!, c!].map((id) => reference(state, id));
    state = apply(state, "corp", ({ source }) => source === operation);
    const option = (id: string) =>
      state.pendingChoice!.options.find(({ value }) => value === id)!.id;
    const pair = step([state, state], "runner", (position, index) =>
      applyChoices(
        position,
        "corp",
        (index ? [b!, c!, a!] : [a!, b!, c!]).map(option),
      ),
    );
    for (const position of pair)
      for (const id of [a!, b!, c!])
        expect(before).not.toContain(reference(position, id));
    // Control: a later rez names its new installation again.
    const [left] = pair;
    expect(new Set([a!, b!, c!].map((id) => reference(left, id))).size).toBe(3);
  });
});

describe("offers that point at concealed cards", () => {
  it("lets the Runner look at an approached ICE without naming it first", () => {
    const state = game([DATA_WALL], [SMARTEYE]);
    const left = state.corp.hq[0]!;
    const right = inRd(state, QUANDARY);
    let pair = step(
      [state, hiddenTwin(state, left, right)],
      "runner",
      (position, index) => install(position, index ? right : left, "rd"),
    );
    pair = step(pair, "runner", toRunner);
    pair = step(pair, "runner", (position) =>
      apply(position, "runner", byType("install_card")),
    );
    pair = step(pair, "runner", (position) =>
      apply(
        position,
        "runner",
        ({ type, payload }) =>
          type === "start_run" && payload?.serverId === "rd",
      ),
    );
    expect(
      playerOutput(pair[0], "runner").view.legalActions.map(
        ({ payload }) => payload?.approachIceExposeDecision,
      ),
    ).toEqual(["expose", "decline"]);
    // Control: the look itself reveals the identity.
    const looked = pair.map((position) =>
      apply(
        position,
        "runner",
        ({ payload }) => payload?.approachIceExposeDecision === "expose",
      ),
    );
    expect(playerOutput(looked[1]!, "runner")).not.toEqual(
      playerOutput(looked[0]!, "runner"),
    );
  });

  it("offers concealed ICE targets by position", () => {
    const state = game([DATA_WALL, FILTER], [FORGED_ACTIVATION_ORDERS]);
    const [left, other] = state.corp.hq as [string, string];
    const right = inRd(state, QUANDARY);
    let pair = step(
      [state, hiddenTwin(state, left, right)],
      "runner",
      (position, index) => install(position, index ? right : left, "rd"),
    );
    pair = step(pair, "runner", (position) => install(position, other, "hq"));
    pair = step(pair, "runner", toRunner);
    pair = step(pair, "runner", (position) =>
      apply(position, "runner", byType("play_event")),
    );
    expect(pair[0].pendingChoice?.options).toHaveLength(2);
  });
});

describe("Runner cards seen by the Corp", () => {
  it("uses installation references for open programs and positions for the heap", () => {
    let state = toRunner(game([FILTER], [SEEYA, SEEYA]));
    const [first, second] = state.runner.grip;
    state = apply(state, "runner", byType("install_card"));
    const installed = state.runner.rig.programs[0]!;
    const discarded = installed === first ? second! : first!;
    removeEverywhere(state, discarded);
    state.runner.heap.push(discarded);
    state.cardInstances[discarded]!.zone = { side: "runner", zone: "heap" };
    const corp = playerOutput(state, "corp");
    expect(corp.view.opponent.rig?.[0]?.instanceId).toBe(reference(state, installed));
    expect(corp.view.opponent.discardCards?.[0]?.instanceId).toBe("heap-1");
    expect(playerOutput(state, "runner").view.own.rig?.[0]?.instanceId).toBe(installed);
    for (const id of [installed, discarded, state.runner.identity])
      expect(JSON.stringify(corp)).not.toContain(id);
  });

  it("gives the Corp the same output for two different resources", () => {
    const state = toRunner(game([FILTER], [CHIBA_BANK_ACCOUNT]));
    const left = state.runner.grip[0]!;
    const right = inStack(state, EXPENDABLE_FAMILY_MEMBER);
    const pair = step(
      [state, hiddenTwin(state, left, right)],
      "corp",
      (position, index) =>
        apply(
          position,
          "runner",
          ({ type, source }) =>
            type === "install_card" && source === (index ? right : left),
        ),
    );
    expect(lastEvent(pair[0]).redactedKind).toBeDefined();
    expect(JSON.stringify(playerOutput(pair[0], "corp"))).not.toContain(left);
    expect(playerOutput(pair[1], "runner")).not.toEqual(
      playerOutput(pair[0], "runner"),
    );
  });
});

it("repeats references, outputs and hash for the same actions", () => {
  const play = () => {
    const initial = game([
      DATA_WALL,
      HOSTILE_TAKEOVER,
      BBS_WHISPERING_CAMPAIGN,
    ]);
    let state = initial;
    const [ice, agenda, asset] = initial.corp.hq as [string, string, string];
    state = install(state, ice, "rd");
    state = install(state, agenda, "new_remote");
    state = install(state, asset, "new_remote");
    return { initial, state: apply(state, "corp", byType("end_turn")) };
  };
  const first = play();
  const second = play();
  expect(hashState(second.state)).toBe(hashState(first.state));
  const replay = replayEvents(
    first.initial,
    first.state.eventLog.slice(first.initial.eventLog.length),
  );
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(first.state));
  for (const side of ["corp", "runner"] as const)
    expect(playerOutput(second.state, side)).toEqual(
      playerOutput(first.state, side),
    );
});
