import { describe, expect, it } from "vitest";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  installRunnerProgramForTest,
  keepOnlyCorpHqCards,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addEncounterIceStrengthBonus,
  validateEncounterIceStrengthAction,
} from "../../ability-engine/encounter-ice-strength";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { temporaryEncounterOptionFacts } from "../../game/run/temporary-encounter-option-facts";

const VALVE = 624;
const BOREAS = 622;
const WALL = 491;
const JACKHAMMER = 248;
const DUMPSTER = 13;

function prepare(
  seed: string,
  options: {
    sourceFort?: "hq" | "rd";
    rezSource?: boolean;
    credits?: number;
    innerIce?: boolean;
    iceDefinitionId?: number;
    archivesIce?: "rezzed" | "unrezzed";
    hqQuoteIce?: boolean;
  } = {},
) {
  let state = createGameAfterSetup({
    seed,
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        { id: VALVE, quantity: 2 },
        { id: options.iceDefinitionId ?? BOREAS, quantity: 1 },
        { id: WALL, quantity: 1 },
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (entry) => ![WALL, BOREAS].includes(entry.id),
        ),
      ],
    },
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        { id: JACKHAMMER, quantity: 1 },
        ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
          (entry) => entry.id !== JACKHAMMER,
        ),
      ],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = options.credits ?? 30;
  state.runner.credits = 30;
  const valve = moveCorpCardToHq(state, VALVE);
  const inner = options.innerIce
    ? putCorpIceOnServer(state, "hq", WALL)
    : undefined;
  if (inner) {
    state.cardInstances[inner]!.rezzed = true;
    state.cardInstances[inner]!.faceup = true;
  }
  const ice = putCorpIceOnServer(
    state,
    "hq",
    options.iceDefinitionId ?? BOREAS,
  );
  const archivesIce = options.archivesIce
    ? putCorpIceOnServer(state, "archives", WALL)
    : undefined;
  if (archivesIce && options.archivesIce === "rezzed") {
    state.cardInstances[archivesIce]!.rezzed = true;
    state.cardInstances[archivesIce]!.faceup = true;
  }
  const quoteIce = options.hqQuoteIce
    ? moveCorpCardToHq(state, WALL)
    : undefined;
  if (quoteIce) keepOnlyCorpHqCards(state, [valve, quoteIce]);
  const breaker = installRunnerProgramForTest(state, JACKHAMMER);
  const initial = structuredClone(state);
  state = apply(
    state,
    "corp",
    (action) =>
      action.type === "install_card" &&
      action.payload?.cardId === valve &&
      action.payload.serverId === (options.sourceFort ?? "hq"),
  );
  expect(valveAction(state, valve)).toBeUndefined();
  if (options.rezSource !== false) {
    const before = state.corp.credits;
    state = apply(
      state,
      "corp",
      (action) => action.type === "rez_card" && action.source === valve,
    );
    expect(state.corp.credits).toBe(before - 1);
  }
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "hq",
  );
  expect(valveAction(state, valve)).toBeUndefined();
  state = apply(
    state,
    "corp",
    (action) => action.type === "rez_ice" && action.source === ice,
  );
  if (state.timingPoint === "run.approach_ice")
    state = apply(state, "corp", (action) => action.type === "decline_rez");
  expect(state.timingPoint).toBe("run.encounter_ice");
  return { state, initial, valve, ice, inner, breaker, archivesIce, quoteIce };
}

function valveAction(state: GameState, valve: CardInstanceId) {
  return getLegalActions(state, "corp").find(
    (action) =>
      action.type === "activated_card_ability" && action.source === valve,
  );
}
function visibleIce(
  state: GameState,
  id: CardInstanceId,
  side: Side = "runner",
) {
  const card = getPlayerView(state, side)
    .servers.flatMap((server) => server.ice)
    .find((ice) => ice.instanceId === id);
  if (!card) throw new Error("Visible test ICE missing");
  return card;
}
function replayMatches(initial: GameState, state: GameState) {
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
}
function useValve(state: GameState, valve: CardInstanceId) {
  return apply(
    state,
    "corp",
    (action) =>
      action.type === "activated_card_ability" && action.source === valve,
  );
}
function pump(state: GameState, breaker: CardInstanceId) {
  return apply(
    state,
    "runner",
    (action) =>
      action.type === "pump_breaker" && action.payload?.breakerId === breaker,
  );
}

describe("Maintenance Window pilot: Pressure Valve", () => {
  it("pays one credit and self-trash atomically, keeps +2 after trash, updates breaks and expires on encounter exit", () => {
    const fixture = prepare("mw-pressure-paid");
    let { state } = fixture;
    const { valve, ice, breaker, initial } = fixture;
    expect(visibleIce(state, ice).strength).toBe(3);
    const action = valveAction(state, valve)!;
    expect(action.payload).toMatchObject({
      targetCardId: ice,
      encounterStrengthRunId: state.run!.runId,
      encounterStrengthStateVersion: state.stateVersion,
      encounterStrengthSourceServerId: "hq",
    });
    const credits = state.corp.credits;
    state = useValve(state, valve);
    expect(state.corp.credits).toBe(credits - 1);
    expect(state.corp.archives).toContain(valve);
    expect(state.cardInstances[valve]!.zone.zone).toBe("archives");
    expect(valveAction(state, valve)).toBeUndefined();
    expect(state.run!.encounterIceStrengthBonuses).toEqual([
      expect.objectContaining({
        sourceCardInstanceId: valve,
        sourceDefinitionId: VALVE,
        targetIceId: ice,
        runId: state.run!.runId,
        amount: 2,
        expires: "encounter_end",
      }),
    ]);
    expect(visibleIce(state, ice).strength).toBe(5);
    expect(visibleIce(state, ice, "corp").strength).toBe(5);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      iceStrengthBonusApplied: 2,
      iceStrengthBonusExpires: "encounter_end",
    });
    const canBreak = () =>
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "break_subroutine" &&
          action.payload?.breakerId === breaker &&
          action.payload.iceId === ice,
      );
    for (let count = 0; count < 3; count++) state = pump(state, breaker);
    expect(canBreak()).toBe(false);
    state = pump(pump(state, breaker), breaker);
    expect(canBreak()).toBe(true);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        action.payload?.breakerId === breaker &&
        action.payload.iceId === ice,
    );
    state = apply(state, "runner", (action) => action.type === "continue_run");
    expect(state.run?.encounterIceStrengthBonuses).toBeUndefined();
    expect(visibleIce(state, ice).strength).toBe(3);
    replayMatches(initial, state);
  });

  it("does not create an action for another fort or an unrezzed hidden source", () => {
    for (const options of [
      { sourceFort: "rd" as const },
      { rezSource: false },
    ]) {
      const { state, valve, ice } = prepare(
        "mw-pressure-ineligible-" + JSON.stringify(options),
        options,
      );
      expect(valveAction(state, valve)).toBeUndefined();
      expect(visibleIce(state, ice).strength).toBe(3);
      expect(state.run?.encounterIceStrengthBonuses).toBeUndefined();
      if (options.rezSource === false) {
        const hiddenRoot = getPlayerView(state, "runner").servers.find(
          (server) => server.id === "hq",
        )!.root;
        expect(hiddenRoot).toHaveLength(1);
        const hidden = hiddenRoot[0]!;
        expect(hidden.known).toBe(false);
        expect(hidden.definitionId).toBeUndefined();
        expect(hidden.instanceId).not.toBe(valve);
        expect(JSON.stringify(hidden)).not.toContain("Pressure Valve");
      }
    }
  });

  it("cannot spend or trash when the one activation credit is missing", () => {
    const { state, valve, ice, initial } = prepare("mw-pressure-poor", {
      credits: 4,
    });
    expect(state.corp.credits).toBe(0);
    expect(valveAction(state, valve)).toBeUndefined();
    expect(
      state.corp.servers.find((server) => server.id === "hq")!.root,
    ).toContain(valve);
    expect(visibleIce(state, ice).strength).toBe(3);
    const rich = prepare("mw-pressure-credit-revalidation");
    const offered = valveAction(rich.state, rich.valve)!;
    const poor = structuredClone(rich.state);
    poor.corp.credits = 0;
    const before = hashState(poor);
    const result = applyAction(poor, {
      matchId: poor.matchId,
      side: "corp",
      actionId: offered.actionId,
      clientKnownStateVersion: poor.stateVersion,
    });
    expect(result.ok).toBe(false);
    expect(hashState(result.state)).toBe(before);
    expect(
      result.state.corp.servers.find((server) => server.id === "hq")!.root,
    ).toContain(rich.valve);
    expect(result.state.corp.archives).not.toContain(rich.valve);
    replayMatches(initial, state);
  });

  it("respects the paid priority pass and rejects stale or wrong-side submissions without costs", () => {
    const fixture = prepare("mw-pressure-priority");
    let { state } = fixture;
    const { valve, breaker, initial } = fixture;
    const offered = valveAction(state, valve)!;
    const before = hashState(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: offered.actionId,
        clientKnownStateVersion: state.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(before);
    const version = state.stateVersion;
    state = apply(state, "corp", (action) => action.type === "continue_run");
    expect(valveAction(state, valve)).toBeUndefined();
    const afterPass = hashState(state);
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: offered.actionId,
      clientKnownStateVersion: version,
    });
    expect(stale.ok).toBe(false);
    expect(hashState(stale.state)).toBe(afterPass);
    state = pump(state, breaker);
    expect(valveAction(state, valve)).toBeDefined();
    state = useValve(state, valve);
    replayMatches(initial, state);
  });

  it("removes the bonus when an unbroken ETR ends the run", () => {
    const fixture = prepare("mw-pressure-run-end");
    let { state } = fixture;
    state = useValve(state, fixture.valve);
    expect(visibleIce(state, fixture.ice).strength).toBe(5);
    state = apply(state, "runner", (action) => action.type === "continue_run");
    expect(state.run).toBeUndefined();
    expect(visibleIce(state, fixture.ice).strength).toBe(3);
    replayMatches(fixture.initial, state);
  });

  it("does not carry the bonus into a later encounter with the same ICE", () => {
    const fixture = prepare("mw-pressure-repeat");
    let state = useValve(fixture.state, fixture.valve);
    for (let count = 0; count < 5; count++)
      state = pump(state, fixture.breaker);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        action.payload?.breakerId === fixture.breaker,
    );
    state = apply(state, "runner", (action) => action.type === "continue_run");
    state = apply(state, "runner", (action) => action.type === "jack_out");
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    if (state.timingPoint === "run.approach_ice")
      state = apply(state, "corp", (action) => action.type === "decline_rez");
    expect(state.run!.encounteredIceId).toBe(fixture.ice);
    expect(state.run!.encounterIceStrengthBonuses).toBeUndefined();
    expect(visibleIce(state, fixture.ice).strength).toBe(3);
    replayMatches(fixture.initial, state);
  });

  it("expires before the next ICE on the same run and leaves other ICE unchanged", () => {
    const fixture = prepare("mw-pressure-next-ice", { innerIce: true });
    let state = useValve(fixture.state, fixture.valve);
    expect(visibleIce(state, fixture.inner!).strength).toBe(2);
    for (let count = 0; count < 5; count++)
      state = pump(state, fixture.breaker);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        action.payload?.breakerId === fixture.breaker,
    );
    state = apply(state, "runner", (action) => action.type === "continue_run");
    expect(state.run!.encounterIceStrengthBonuses).toBeUndefined();
    expect(visibleIce(state, fixture.ice).strength).toBe(3);
    state = apply(state, "runner", (action) => action.type === "continue_run");
    if (state.timingPoint === "run.approach_ice")
      state = apply(state, "corp", (action) => action.type === "decline_rez");
    expect(state.run!.encounteredIceId).toBe(fixture.inner);
    expect(visibleIce(state, fixture.inner!).strength).toBe(2);
    expect(state.run!.encounterIceStrengthBonuses).toBeUndefined();
    replayMatches(fixture.initial, state);
  });

  it("binds target/fort/run/version before costs and rechecks the physical encounter after costs", () => {
    const { state, valve, ice } = prepare("mw-pressure-binding");
    const action = valveAction(state, valve)!;
    const original = hashState(state);
    for (const payload of [
      { targetCardId: valve },
      { encounterStrengthRunId: state.run!.runId + 1 },
      { encounterStrengthStateVersion: state.stateVersion + 1 },
      { encounterStrengthSourceServerId: "rd" },
    ]) {
      const changed = {
        ...action,
        payload: { ...action.payload, ...payload },
      } as LegalAction;
      expect(() =>
        validateEncounterIceStrengthAction(state, changed, valve),
      ).toThrow(/bindung/i);
    }
    const binding = validateEncounterIceStrengthAction(state, action, valve);
    const changed = structuredClone(state);
    changed.run!.position = { kind: "server", serverId: "hq" };
    expect(() =>
      addEncounterIceStrengthBonus(
        changed,
        binding,
        valve,
        state.cardInstances[valve]!.definitionId,
        2,
      ),
    ).toThrow("während der Kostenbezahlung");
    expect(changed.run!.encounterIceStrengthBonuses).toBeUndefined();
    expect(hashState(state)).toBe(original);
    expect(binding.targetIceId).toBe(ice);
  });

  it.each(["empty", "unrezzed"] as const)(
    "clears the bonus when Dumpster redirects to Archives with %s ICE",
    (target) => {
      const fixture = prepare(`mw-pressure-redirect-${target}`, {
        iceDefinitionId: DUMPSTER,
        ...(target === "unrezzed" ? { archivesIce: "unrezzed" as const } : {}),
      });
      let state = useValve(fixture.state, fixture.valve);
      expect(visibleIce(state, fixture.ice).strength).toBe(7);
      state = apply(
        state,
        "runner",
        (action) => action.type === "continue_run",
      );
      expect(state.run).toMatchObject({
        attackedServerId: "archives",
        phase: "movement",
        position: { kind: "server", serverId: "archives" },
      });
      expect(state.run!.encounteredIceId).toBeUndefined();
      expect(state.run!.encounterIceStrengthBonuses).toBeUndefined();
      expect(visibleIce(state, fixture.ice).strength).toBe(5);
      if (fixture.archivesIce) {
        const unknown = getPlayerView(state, "runner").servers.find(
          (server) => server.id === "archives",
        )!.ice[0]!;
        expect(unknown.known).toBe(false);
        expect(unknown.definitionId).toBeUndefined();
      }
      replayMatches(fixture.initial, state);
    },
  );

  it("does not transfer the bonus to a redirected encounter or a later re-entry of Dumpster", () => {
    const fixture = prepare("mw-pressure-redirect-reentry", {
      iceDefinitionId: DUMPSTER,
      archivesIce: "rezzed",
    });
    let state = useValve(fixture.state, fixture.valve);
    const runId = state.run!.runId;
    state = apply(state, "runner", (action) => action.type === "continue_run");
    expect(state.run).toMatchObject({
      runId,
      attackedServerId: "archives",
      phase: "encounter_ice",
      encounteredIceId: fixture.archivesIce,
    });
    expect(state.run!.encounterIceStrengthBonuses).toBeUndefined();
    expect(visibleIce(state, fixture.archivesIce!).strength).toBe(2);
    expect(visibleIce(state, fixture.ice).strength).toBe(5);
    for (let count = 0; count < 2; count++)
      state = pump(state, fixture.breaker);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        action.payload?.breakerId === fixture.breaker,
    );
    state = apply(state, "runner", (action) => action.type === "continue_run");
    state = apply(state, "runner", (action) => action.type === "jack_out");
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    if (state.timingPoint === "run.approach_ice")
      state = apply(state, "corp", (action) => action.type === "decline_rez");
    expect(state.run!.encounteredIceId).toBe(fixture.ice);
    expect(state.run!.encounterIceStrengthBonuses).toBeUndefined();
    expect(visibleIce(state, fixture.ice).strength).toBe(5);
    replayMatches(fixture.initial, state);
  });

  it("does not carry a paid bonus into a quoted temporary encounter or mutate its live source", () => {
    const fixture = prepare("mw-pressure-temporary-quote", {
      iceDefinitionId: DUMPSTER,
      hqQuoteIce: true,
    });
    const state = useValve(fixture.state, fixture.valve);
    const before = hashState(state);
    const facts = temporaryEncounterOptionFacts(
      state,
      fixture.quoteIce!,
      CARD_DEFINITIONS_BY_ID[WALL]!,
    );
    expect(JSON.parse(facts.temporaryEncounterBreakQuoteJson)).toMatchObject({
      status: "breakable",
      requiredCredits: 2,
      cardId: fixture.quoteIce,
    });
    expect(hashState(state)).toBe(before);
    expect(visibleIce(state, fixture.ice).strength).toBe(7);
    expect(state.run!.encounterIceStrengthBonuses).toHaveLength(1);
    replayMatches(fixture.initial, state);
    const pending = structuredClone(state);
    pending.run!.nextEncounterNoBreakSubroutines = true;
    const pendingBefore = hashState(pending);
    const locked = temporaryEncounterOptionFacts(
      pending,
      fixture.quoteIce!,
      CARD_DEFINITIONS_BY_ID[WALL]!,
    );
    expect(JSON.parse(locked.temporaryEncounterBreakQuoteJson)).toMatchObject({
      status: "no_visible_breaker",
    });
    expect(hashState(pending)).toBe(pendingBefore);
  });
});
