import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { corpServerAgendaExposure } from "../corp/defense/corp-server-protection-reserve";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const agendaDefinition = 588;
const neutralDefinition = 493;
const scenarios = [
  { title: "Night Shift", definition: 507, gross: 2, extraDraws: 1 },
  { title: "Day Shift", definition: 500, gross: 1, extraDraws: 2 },
];

function play(state: GameState, action: LegalAction): GameState {
  expect(action.side).toBe(state.activeSide);
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const bound = offered(
    state,
    action.side,
    (a) => a.actionId === action.actionId,
  );
  expect([bound.side, bound.type, bound.source, bound.costs]).toEqual([
    action.side,
    action.type,
    action.source,
    action.costs,
  ]);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  expect(validateGameState(result.state).ok).toBe(true);
  expect(result.event.stateHashAfter).toBe(hashState(result.state));
  return result.state;
}

function position(definition: number) {
  let state = createGameAfterSetup({
    seed: "native-corp-income-extra-draw",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (c) =>
            c.id !== agendaDefinition &&
            c.id !== definition &&
            c.id !== neutralDefinition,
        ),
        { id: agendaDefinition, quantity: 2 },
        { id: definition, quantity: 2 },
        { id: neutralDefinition, quantity: 2 },
      ],
    },
  });
  state = play(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(5)
    .withCorpHqSize(0)
    .withCorpCardInHq(agendaDefinition);
  state.corp.clicks = 3;
  const [agenda] = state.corp.hq;
  const [operation, spareCopy] = state.corp.rd.filter(
    (id) => state.cardInstances[id]?.definitionId === definition,
  );
  const extraAgenda = state.corp.rd.find(
    (id) => state.cardInstances[id]?.definitionId === agendaDefinition,
  );
  const [neutral, secondNeutral] = state.corp.rd.filter(
    (id) => state.cardInstances[id]?.definitionId === neutralDefinition,
  );
  if (
    !agenda ||
    !operation ||
    !spareCopy ||
    !extraAgenda ||
    !neutral ||
    !secondNeutral
  )
    throw Error("Incomplete synthetic draw stock.");
  function reorder(top: string[]) {
    const s = structuredClone(state);
    s.corp.rd = [...top, ...s.corp.rd.filter((id) => !top.includes(id))];
    // Start the journals from two explicit, independent synthetic checkpoints.
    s.eventLog = [];
    expect(validateGameState(s).ok).toBe(true);
    return s;
  }
  return {
    agenda,
    extraAgenda,
    operation,
    spareCopy,
    agendaNext: reorder([operation, extraAgenda, neutral, secondNeutral]),
    neutralNext: reorder([operation, secondNeutral, neutral, extraAgenda]),
  };
}

function draw(initial: GameState, operation: string, agenda: string) {
  const action = offered(initial, "corp", (a) => a.type === "draw_card");
  expect(createCorpTurnForecast(initial, true).start(action.actionId)).toEqual({
    known: false,
    reason: "information_boundary",
  });
  const after = play(initial, action);
  expect(after.corp.hq).toEqual([agenda, operation]);
  const input = nativeInput(after, "corp");
  const offer = offered(
    after,
    "corp",
    (a) => a.type === "play_operation" && a.source === operation,
  );
  expect(
    input.legalActions.some(
      (a) => a.actionId === offer.actionId && a.source === operation,
    ),
  ).toBe(true);
  const forecast = createCorpTurnForecast(after, true);
  expect(forecast.version).toBe(after.stateVersion);
  const projection = forecast.start(offer.actionId);
  return { after, snapshot: input.playerView, offer, projection };
}

function complete(initial: GameState, current: GameState) {
  const clicksBeforeEnd = current.corp.clicks;
  const final = play(
    current,
    offered(current, "corp", (a) => a.type === "end_turn"),
  );
  expect(final.activeSide).toBe("runner");
  const replay = replayEvents(initial, final.eventLog);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(final));
  return {
    final,
    clicksBeforeEnd,
    exposure: corpServerAgendaExposure(nativeInput(final, "corp"), "hq"),
  };
}

it.each(scenarios)(
  "preserves the draw information boundary for $title",
  ({ definition, gross, extraDraws }) => {
    const f = position(definition);
    expect(hashState(f.agendaNext)).not.toBe(hashState(f.neutralNext));
    const openA = draw(f.agendaNext, f.operation, f.agenda);
    const openB = draw(f.neutralNext, f.operation, f.agenda);
    // Full-state audit hashes intentionally bind the distinct hidden orders.
    // The projected Corp information and visible event payloads must agree.
    const information = (v: typeof openA.snapshot) => ({
      ...v,
      publicEvents: v.publicEvents.map(
        ({ stateHashAfter: _auditHash, ...event }) => event,
      ),
    });
    expect(information(openA.snapshot)).toEqual(information(openB.snapshot));
    expect(openA.offer).toEqual(openB.offer);
    expect(
      openA.offer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
    ).toBe(0);
    expect(openA.offer.payload).toMatchObject({
      gainCreditsAmount: gross,
      drawCardsAmount: extraDraws,
    });
    expect(openA.projection).toEqual({
      known: false,
      reason: "information_boundary",
    });
    expect(openB.projection).toEqual(openA.projection);
    const controlA = complete(f.agendaNext, openA.after);
    const controlB = complete(f.neutralNext, openB.after);
    for (const control of [controlA, controlB]) {
      expect(control.final.corp.credits).toBe(5);
      expect(control.clicksBeforeEnd).toBe(2);
      expect(control.final.corp.hq).toEqual([f.agenda, f.operation]);
      expect(control.final.corp.rd.length).toBe(
        f.agendaNext.corp.rd.length - 1,
      );
      expect(control.exposure).toEqual({ expectedPoints: 1, maximumPoints: 2 });
    }
    for (const [initial, open, seesAgenda] of [
      [f.agendaNext, openA, true],
      [f.neutralNext, openB, false],
    ] as const) {
      const after = play(open.after, open.offer);
      expect(after.eventLog.at(-1)?.publicPayload).toMatchObject({
        cardDefinitionId: definition,
        gainedCredits: gross,
        drawnCards: extraDraws,
      });
      expect(after.corp.archives).toContain(f.operation);
      expect(after.corp.rd).toContain(f.spareCopy);
      expect(after.corp.hq.includes(f.extraAgenda)).toBe(seesAgenda);
      const result = complete(initial, after);
      expect(result.clicksBeforeEnd).toBe(1);
      expect(result.final.corp.credits).toBe(5 + gross);
      expect(result.final.corp.hq.length).toBe(1 + extraDraws);
      expect(result.final.corp.rd.length).toBe(
        initial.corp.rd.length - 1 - extraDraws,
      );
      expect(result.exposure?.maximumPoints).toBe(2);
      expect(result.exposure?.expectedPoints).toBeCloseTo(
        (seesAgenda ? 4 : 2) / (1 + extraDraws),
      );
    }
  },
);
