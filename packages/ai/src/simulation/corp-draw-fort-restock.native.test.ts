import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

import { planningCardFactsByDefinitionId as facts } from "@netgrid/cards/planning";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { buildCorpIceDensityProfile } from "../runtime/corp-economy/corp-ice-density";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import { spareIce } from "./corp-ice-supply";
import { assertAiInputIsSideSafe } from "./side-safe-input";

const cheap = 473;
const expensive = 468;
const breakable = 449;
const dwarf = 233;
const firstIce = 450;
const installed = 491;
const hqPrize = 401;

function offers(
  s: GameState,
  type: LegalAction["type"],
  source?: string,
  fort?: string,
  side: Side = "corp",
) {
  return getLegalActions(s, side).filter(
    (a) =>
      a.type === type &&
      (source === undefined || a.source === source) &&
      (fort === undefined || a.payload?.serverId === fort),
  );
}

function play(
  s: GameState,
  type: LegalAction["type"],
  source?: string,
  fort?: string,
  side: Side = "corp",
) {
  const available = offers(s, type, source, fort, side);
  expect(available, `${side} ${type} at ${s.timingPoint}`).toHaveLength(1);
  const a = available[0]!;
  expect(a.expiresAtStateVersion).toBe(s.stateVersion);
  const result = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.stateVersion).toBe(s.stateVersion + 1);
  expect(validateGameState(result.state).errors).toEqual([]);
  expect(result.state.eventLog.at(-1)?.stateHashAfter).toBe(
    hashState(result.state),
  );
  return result.state;
}

function replay(start: GameState, end: GameState) {
  const result = replayEvents(
    start,
    end.eventLog.filter((e) => e.stateVersionAfter > start.stateVersion),
  );
  expect(result.errors).toEqual([]);
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(end));
}

function fixture(gate: number, cash: number, next: number) {
  const { corp, runner } = ORIGINALSET_DEFAULT_DECKS;
  const deck = {
    ...corp,
    cards: [
      ...corp.cards.filter(
        ({ id }) => facts(id)?.type !== "ice" && id !== hqPrize,
      ),
      { id: gate, quantity: 2 },
      { id: breakable, quantity: 2 },
      ...[firstIce, installed, hqPrize].map((id) => ({ id, quantity: 1 })),
    ],
  };
  const s = play(
    createGameAfterSetup({
      seed: "corp-hq-ice-restock",
      corpDeck: deck,
      runnerDeck: {
        ...runner,
        cards: [
          ...runner.cards.filter(({ id }) => id !== dwarf),
          { id: dwarf, quantity: 1 },
        ],
      },
    }),
    "mandatory_draw",
  );
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(firstIce)
    .withCorpCardInHq(hqPrize)
    .withRezzedCorpIceOnServer("r1", installed)
    .withCorpCredits(cash + 1)
    .withRunnerCredits(9)
    .withRunnerProgramInstalled(dwarf);
  const drawAt = s.corp.rd.findIndex(
    (id) => s.cardInstances[id]?.definitionId === next,
  );
  expect(drawAt).toBeGreaterThanOrEqual(0);
  const [selected] = s.corp.rd.splice(drawAt, 1);
  s.corp.rd.unshift(selected!); // Controlled continuation only; never exposed in the input.
  expect(validateGameState(s).errors).toEqual([]);
  return {
    s,
    selected: selected!,
    snapshot: {
      deckSnapshotId: deck.id,
      side: "corp" as const,
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  };
}

function attack(s: GameState) {
  let state = play(s, "start_run", undefined, "hq", "runner");
  let access = 0;
  let payment = 0;
  for (let i = 0; state.run && i < 12; i++) {
    const next = (
      [
        "rez_ice",
        "decline_rez",
        "break_subroutine",
        "access_card",
        "steal_agenda",
        "continue_run",
      ] as const
    ).find(
      (kind) =>
        offers(state, kind, undefined, undefined, state.activeSide).length > 0,
    );
    if (!next)
      throw Error(`No prescribed continuation at ${state.timingPoint}`);
    const before = state;
    state = play(state, next, undefined, undefined, state.activeSide);
    if (next === "access_card") access++;
    if (next === "break_subroutine")
      payment += before.runner.credits - state.runner.credits;
  }
  expect(state.run).toBeUndefined();
  return {
    state,
    access,
    payment,
    points: getPlayerView(state, "runner").own.agendaPoints,
  };
}

it.each([
  [cheap, 1, cheap, 2, false, 0],
  [cheap, 2, cheap, 2, true, 0],
  [expensive, 2, expensive, 5, false, 0],
  [expensive, 4, expensive, 5, false, 0],
  [expensive, 5, expensive, 5, true, 0],
  [cheap, 2, breakable, 1, false, 1],
] as const)(
  "checks gate %i with %i available, after drawing %i",
  (gate, cash, drawn, rezCost, stops, breakCost) => {
    const { s, selected, snapshot } = fixture(gate, cash, drawn);
    const input = (state: GameState) =>
      buildAiDecisionInput(state, "corp", { ownDeckSnapshot: snapshot });
    expect(buildCorpIceDensityProfile(input(s))).toMatchObject({
      confidence: "deck_snapshot",
      initialIceCount: 6,
      remainingIceCount: 4,
      iceInHq: 1,
      installedIce: 1,
    });
    const first = s.corp.hq[0]!;
    let line = play(s, "install_card", first, "r1");
    expect(line.corp).toMatchObject({ clicks: 2, credits: cash });
    const visible = input(line);
    expect(assertAiInputIsSideSafe(visible)).toBe(true);
    const reverse = structuredClone(line);
    reverse.corp.rd.reverse();
    expect(input(reverse).playerView).toEqual(visible.playerView);
    const remaining = buildCorpIceDensityProfile(visible);
    expect(remaining).toMatchObject({
      remainingIceCount: 4,
      iceInHq: 0,
      installedIce: 2,
      remainingDeckCount: 19,
    });
    // The price screen is a prospective estimate. Check its boundary
    // against the real installation, activation and encounter below.
    const inventory = knownCorpRdDefinitionCounts(visible);
    expect(inventory).toBeDefined();
    const available = spareIce(visible, inventory!, cash);
    expect(available).toEqual({
      inHand: 0,
      effectiveCopies: 2,
      inDeck: cash >= (gate === cheap ? 2 : 5) ? 2 : 0,
    });
    expect(
      spareIce(
        input(reverse),
        knownCorpRdDefinitionCounts(input(reverse))!,
        cash,
      ),
    ).toEqual(available);
    expect(offers(line, "install_card", undefined, "hq")).toEqual([]);
    line = play(line, "draw_card");
    expect(line.corp).toMatchObject({ clicks: 1, credits: cash });
    expect(line.corp.hq).toContain(selected);
    const [install] = offers(line, "install_card", selected, "hq");
    expect(install?.costs).toEqual([{ clicks: 1 }]);
    expect(install?.payload).toMatchObject({
      postInstallRezQuoteComplete: true,
      postInstallRezQuoteFinalCredits: rezCost,
      postInstallRezQuoteExpiresAtStateVersion: line.stateVersion,
    });
    line = play(line, "install_card", selected, "hq");
    expect(line.corp).toMatchObject({ clicks: 0, credits: cash });
    const runner = play(line, "end_turn");
    const actual = attack(runner);
    expect(actual).toMatchObject({
      access: stops ? 0 : 1,
      payment: breakCost,
      points: stops ? 0 : 1,
    });
    expect(actual.state.cardInstances[selected]?.rezzed).toBe(cash >= rezCost);
    expect(actual.state.corp.credits).toBe(
      cash >= rezCost ? cash - rezCost : cash,
    );
    replay(s, actual.state);
  },
);
