import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  hashGameState,
  replayEvents,
  validateGameState,
  type CorpTurnStep,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const existingFort = "r1";

function command(state: GameState, action: LegalAction) {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  return {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  };
}

function play(state: GameState, action: LegalAction) {
  const outcome = applyAction(state, command(state, action));
  if (!outcome.ok)
    throw new Error(`${outcome.error.code}: ${outcome.error.message}`);
  expect(outcome.state.stateVersion).toBe(state.stateVersion + 1);
  expect(validateGameState(outcome.state)).toEqual({ ok: true, errors: [] });
  return outcome.state;
}

function fixture() {
  let state = createGameAfterSetup({
    seed: "native-corp-two-agenda-copies",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id: 65, quantity: 2 },
        { id: 450, quantity: 1 },
        { id: 491, quantity: 1 },
        { id: 411, quantity: 4 },
        { id: 510, quantity: 6 },
      ],
    },
  });
  state = play(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(65)
    .withCorpCardInHq(450)
    .withRezzedCorpIceOnServer(existingFort, 491)
    .withCorpCredits(6);
  state.corp.clicks = 2;
  const [agenda, ice] = state.corp.hq;
  if (!agenda || !ice) throw new Error("Missing first agenda or ICE");
  const secondIndex = state.corp.rd.findIndex(
    (id) => id !== agenda && state.cardInstances[id]?.definitionId === 65,
  );
  expect(secondIndex).toBeGreaterThanOrEqual(0);
  const [second] = state.corp.rd.splice(secondIndex, 1);
  if (!second) throw new Error("Missing second agenda copy");
  state.corp.hq.push(second);
  Object.assign(state.cardInstances[second]!, {
    zone: { side: "corp", zone: "hq" },
    faceup: false,
    rezzed: false,
  });
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  expect(
    state.corp.hq.map((id) => state.cardInstances[id]!.definitionId),
  ).toEqual([65, 450, 65]);
  expect(
    state.corp.rd.filter((id) => state.cardInstances[id]?.definitionId === 411),
  ).toHaveLength(4);
  expect(state.corp.servers.find((s) => s.id === existingFort)).toMatchObject({
    root: [],
    ice: [expect.any(String)],
  });
  return { state, ice, copies: [agenda, second] as const };
}

function install(source: string, placement: "ice" | "root", server: string) {
  return (a: LegalAction) =>
    a.type === "install_card" &&
    a.source === source &&
    a.payload?.placement === placement &&
    a.payload.serverId === server;
}

function known(step: CorpTurnStep) {
  if (!step.known) throw new Error(step.reason);
  return step;
}

function expectProjection(
  projected: ReturnType<typeof known>,
  state: GameState,
) {
  const { playerView: actual } = nativeInput(state, "corp");
  expect(projected.view).toMatchObject({
    stateVersion: state.stateVersion,
    activeSide: actual.activeSide,
    timingPoint: actual.timingPoint,
    own: {
      credits: actual.own.credits,
      clicks: actual.own.clicks,
      gripOrHq: actual.own.gripOrHq,
    },
    // The rich live AI input additionally requests Corp placement and Rez
    // planning quotes. This checks the board itself, not optional quotes.
    servers: actual.servers.map(({ id, label, root, ice }) => ({
      id,
      label,
      root,
      ice,
    })),
  });
}

function expectReplay(start: GameState, end: GameState) {
  const replay = replayEvents(start, end.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashGameState(replay.state)).toBe(hashGameState(end));
}

it.each([0, 1] as const)(
  "binds agenda copy %i to the newly created fort only",
  (index) => {
    const { state, ice, copies } = fixture();
    const chosen = copies[index];
    const other = copies[index === 0 ? 1 : 0];
    expect(chosen).not.toBe(other);
    const oldOffer = offered(
      state,
      "corp",
      install(chosen, "root", existingFort),
    );
    const first = offered(state, "corp", install(ice, "ice", "new_remote"));
    const forecast = createCorpTurnForecast(state);
    expect(forecast.version).toBe(state.stateVersion);
    const projected = known(forecast.start(first.actionId));
    const midway = play(state, first);
    expectProjection(projected, midway);
    const previousForts = new Set(state.corp.servers.map((s) => s.id));
    const created = midway.corp.servers.filter((s) => !previousForts.has(s.id));
    expect(created).toHaveLength(1);
    const newFort = created[0]!;
    expect(newFort).toMatchObject({ kind: "remote", ice: [ice], root: [] });

    const matchingOptions = projected.continuations.filter(
      (option) =>
        option.type === "install_card" &&
        option.source === chosen &&
        option.server === newFort.id,
    );
    expect(matchingOptions).toHaveLength(1);
    const option = matchingOptions[0]!;
    const actual = offered(midway, "corp", install(chosen, "root", newFort.id));
    expect(option.matches(actual)).toBe(true);
    for (const [source, fort] of [
      [other, newFort.id],
      [chosen, existingFort],
      [chosen, "new_remote"],
    ] as const) {
      // All are fresh legal alternatives, but not the bound continuation.
      const wrong = offered(midway, "corp", install(source, "root", fort));
      expect(wrong.expiresAtStateVersion).toBe(midway.stateVersion);
      expect(option.matches(wrong)).toBe(false);
    }
    expect(
      option.matches({ ...actual, expiresAtStateVersion: state.stateVersion }),
    ).toBe(false);

    const hashBefore = hashGameState(midway);
    expect(
      offered(midway, "corp", install(chosen, "root", existingFort)).actionId,
    ).toBe(oldOffer.actionId);
    expect(applyAction(midway, command(state, oldOffer))).toMatchObject({
      ok: false,
      error: { code: "ERR_STALE_STATE" },
    });
    expect(hashGameState(midway)).toBe(hashBefore);

    const predicted = known(option.project());
    const end = play(midway, actual);
    expectProjection(predicted, end);
    expect(end.corp).toMatchObject({ clicks: 0, credits: 6, hq: [other] });
    expect(end.corp.servers.find((s) => s.id === newFort.id)).toMatchObject({
      ice: [ice],
      root: [chosen],
    });
    expect(end.corp.servers.find((s) => s.id === existingFort)?.root).toEqual(
      [],
    );
    expectReplay(state, end);
  },
);

it("does not create an outer fort by installing the same ICE at HQ", () => {
  const { state, ice, copies } = fixture();
  const head = offered(state, "corp", install(ice, "ice", "hq"));
  const projected = known(createCorpTurnForecast(state).start(head.actionId));
  const after = play(state, head);
  expectProjection(projected, after);
  expect(after.corp.servers.map((s) => s.id)).toEqual(
    state.corp.servers.map((s) => s.id),
  );
  expect(after.corp.servers.find((s) => s.id === "hq")?.ice).toEqual([ice]);
  expect(after.corp.servers.find((s) => s.id === existingFort)?.root).toEqual(
    [],
  );
  for (const agenda of copies) {
    expect(
      projected.continuations
        .filter(
          (option) =>
            option.type === "install_card" && option.source === agenda,
        )
        .map((option) => option.server)
        .sort(),
    ).toEqual(["new_remote", existingFort]);
  }
  // The other real branch creates the missing target at the same version:
  // a command fresh for that branch still cannot address it after HQ.
  const otherBranch = play(
    state,
    offered(state, "corp", install(ice, "ice", "new_remote")),
  );
  const newFort = otherBranch.corp.servers.find(
    (server) => !after.corp.servers.some((current) => current.id === server.id),
  )!;
  expect(newFort).toBeDefined();
  const foreignTarget = offered(
    otherBranch,
    "corp",
    install(copies[0], "root", newFort.id),
  );
  expect(otherBranch.stateVersion).toBe(after.stateVersion);
  expect(
    projected.continuations.some((option) => option.matches(foreignTarget)),
  ).toBe(false);
  const hashBefore = hashGameState(after);
  expect(applyAction(after, command(otherBranch, foreignTarget))).toMatchObject(
    {
      ok: false,
      error: { code: "ERR_UNKNOWN_ACTION" },
    },
  );
  expect(hashGameState(after)).toBe(hashBefore);
  expectReplay(state, otherBranch);
  expectReplay(state, after);
});
