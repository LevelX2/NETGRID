import { expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import { ONR_V1_CORP_DECK } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { labyrinthDeck } from "../../../../../tests/cards/labyrinth/fixture";
import {
  thorns,
  thornsRoute,
} from "../../../../../tests/cards/maze-of-thorns/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
const corpDeck = [
  ...ONR_V1_CORP_DECK.cards,
  { id: thorns, quantity: 1 },
  { id: 1125, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));

it("spends exactly enough to suppress both lethal Thorns packets and accesses the winning agenda", () => {
  const f = thornsRoute({ emptyGrip: true, credits: 6 });
  const decide = (s: GameState, side: Side) => {
    const input = buildAiDecisionInput(s, side, {
      difficulty: "hard",
      profileId: `thorn-scope-${side}`,
      ownDeckSnapshot: {
        deckSnapshotId: `thorn-deck-${side}`,
        side,
        cards: side === "corp" ? corpDeck : labyrinthDeck,
      },
    });
    const d = chooseAiAction(input);
    expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const a = input.legalActions.find((x) => x.actionId === d.actionId);
    if (!a) throw Error("missing native Thorns action");
    return { input, a, choices: d.selectedChoices };
  };
  const go = (
    s: GameState,
    side: Side,
    actionId: string,
    selectedChoices?: ReturnType<typeof decide>["choices"],
  ) => {
    const r = applyAction(s, {
      matchId: s.matchId,
      side,
      actionId,
      clientKnownStateVersion: s.stateVersion,
      idempotencyKey: `thorns:${s.stateVersion}:${actionId}`,
      ...(selectedChoices ? { selectedChoices } : {}),
    });
    if (!r.ok) throw Error(r.error.message);
    return r.state;
  };
  const first = decide(f.inner, "runner");
  const stop = first.input.legalActions.find((a) => a.type === "continue_run")!;
  expect(stop.payload?.encounterFullBreakDamage).toBe(2);
  const unbroken = go(f.inner, "runner", stop.actionId);
  expect(unbroken.winner).toBe("corp");
  expect(first.a.type).toBe("pump_breaker");
  let s = go(f.inner, "runner", first.a.actionId, first.choices);
  let breaks = 0;
  for (let i = 0; i < 16 && s.run && !s.winner; i++) {
    const choice = decide(s, s.activeSide);
    if (choice.a.type === "break_subroutine") breaks++;
    s = go(s, s.activeSide, choice.a.actionId, choice.choices);
  }
  expect(breaks).toBe(2);
  expect(s.winner).toBe("runner");
  expect(s.runner.credits).toBe(0);
  for (const outcome of [s, unbroken])
    expect(
      replayEvents(f.inner, outcome.eventLog.slice(f.inner.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(outcome));
});
