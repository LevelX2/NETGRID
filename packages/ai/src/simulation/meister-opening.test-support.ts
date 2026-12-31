import { buildEngineDeck } from "@netgrid/decks";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect } from "vitest";
import { moveCorpCardToArchivesFaceup } from "../../../engine/src/game/state/zone-mutation";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { play, read } from "./corp-fort.test-support";
import { corp, runner } from "./meister-money-clicks.test-support";

// Synthetic second turn. Only the decision from this position has a replay.
// No opening history or prior plan memory from a played match is imported.
export function meisterOpening(
  rd: 45 | 46,
  credits = 9,
  matchId = "meister-D-dec8",
  seed = "meister-synthetic-second",
): GameState {
  let state = createGameAfterSetup({
    matchId,
    seed,
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(corp),
    runnerDeck: buildEngineDeck(runner),
  });
  state.traceRulesProfile = "modern_open";
  state = play(state, read(state, "corp", "mandatory_draw"));
  for (let i = 0; i < 3; i++)
    state = play(state, read(state, "corp", "gain_credit"));
  RealEngineFixtureBuilder.forState(state).withCorpHqSize(4);
  state = play(state, read(state, "corp", "end_turn"));
  state = play(state, read(state, "runner", "end_turn"));
  state = play(state, read(state, "corp", "mandatory_draw"));

  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits)
    .withCorpRemoteRoot("rd", 578)
    .withRunnerCredits(9)
    .withCorpIceOnServer("rd", 451);
  for (const id of [529, 477, 450]) board.withCorpCardInHq(id);
  // The builder selects the first copy, already installed at R&D.
  const second = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 451,
  )!;
  state.corp.rd = state.corp.rd.filter((id) => id !== second);
  state.corp.hq.push(second);
  state.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
  if (rd === 45) {
    const spent = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === 493,
    )!;
    moveCorpCardToArchivesFaceup(state, spent);
    board.withRunnerResourceInstalled(390, { bit: 10 });
  }
  expect(state.corp.rd).toHaveLength(rd);
  expect(state.corp.clicks).toBe(3);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return state;
}
