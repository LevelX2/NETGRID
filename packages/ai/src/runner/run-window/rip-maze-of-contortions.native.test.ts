import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import { ONR_V1_CORP_DECK } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { labyrinthDeck } from "../../../../../tests/cards/labyrinth/fixture";
import {
  contortionsNativeRoute,
  contortions,
} from "../../../../../tests/cards/maze-of-contortions/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

const corpDeck = [
  ...ONR_V1_CORP_DECK.cards,
  { id: contortions, quantity: 1 },
  { id: 1125, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));

it("preserves enough credits for a contested two-ICE run, comparing the outer break", () => {
  const f = contortionsNativeRoute(10);
  const decide = (s: GameState, side: Side, branch = "selected") => {
    const input = buildAiDecisionInput(s, side, {
      difficulty: "hard",
      profileId: `rip-maze-contortions-${side}-${branch}`,
      ownDeckSnapshot: {
        deckSnapshotId: "maze-native-" + side,
        side,
        cards: side === "corp" ? corpDeck : labyrinthDeck,
      },
    });
    const d = chooseAiAction(input);
    expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const a = input.legalActions.find((a) => a.actionId === d.actionId);
    if (!a) throw Error("missing native Maze action");
    return { a, choices: d.selectedChoices };
  };
  const perform = (
    s: GameState,
    side: Side,
    actionId: string,
    selectedChoices?: ReturnType<typeof decide>["choices"],
  ) => {
    const result = applyAction(s, {
      matchId: s.matchId,
      side,
      actionId,
      clientKnownStateVersion: s.stateVersion,
      idempotencyKey: `maze:${s.stateVersion}:${actionId}`,
      ...(selectedChoices ? { selectedChoices } : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    return result.state;
  };
  const start = decide(f.encounter, "runner");
  const follow = (initial: GameState, branch = "selected") => {
    let s = initial;
    for (let i = 0; i < 26 && s.run; i++) {
      const choice = decide(s, s.activeSide, branch);
      s = perform(s, s.activeSide, choice.a.actionId, choice.choices);
    }
    expect(s.run).toBeUndefined();
    expect(
      replayEvents(f.encounter, s.eventLog.slice(f.encounter.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
    return s;
  };
  const chosen = follow(
    perform(f.encounter, "runner", start.a.actionId, start.choices),
  );
  expect(start.a.type).toBe("continue_run");
  expect(chosen.winner).toBe("runner");

  // The real competing plan is to commit to cutting the outer subroutine,
  // with affordable pumps and the actual paid break before AI resumes.
  let alternative = f.encounter;
  for (const type of ["pump_breaker", "pump_breaker", "break_subroutine"]) {
    const a = getLegalActions(alternative, "runner").find(
      (a) => a.type === type && a.source === f.breaker,
    )!;
    alternative = perform(alternative, "runner", a.actionId);
  }
  expect(alternative.runner.credits).toBe(7);
  expect(follow(alternative, "outer-break").winner).toBeNull();
});
