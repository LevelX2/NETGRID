import { expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  camouflage,
  camouflageEncounter,
  camoBoost,
  camoPass,
} from "../../../../../tests/cards/camouflage/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

const corpDeck = ONR_V1_CORP_DECK.cards.map(({ id, quantity }) => ({
  cardId: id,
  quantity,
}));
const runnerDeck = [
  ...ONR_V1_RUNNER_DECK.cards,
  { id: camouflage, quantity: 1 },
  { id: 223, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));

it.each([5, 4])(
  "spends only to complete the route with %i stealth bits",
  (bits) => {
    const f = camouflageEncounter(bits);
    const decide = (s: GameState, side: Side, branch: string) => {
      const input = buildAiDecisionInput(s, side, {
        difficulty: "hard",
        profileId: `camo-native-${bits}-${side}-${branch}`,
        ownDeckSnapshot: {
          deckSnapshotId: `camo-${side}`,
          side,
          cards: side === "corp" ? corpDeck : runnerDeck,
        },
      });
      const d = chooseAiAction(input);
      expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      const action = input.legalActions.find((a) => a.actionId === d.actionId);
      if (!action) throw Error("missing native Camouflage offer");
      return { action, choices: d.selectedChoices, input };
    };
    const play = (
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
        idempotencyKey: `camo:${s.stateVersion}:${actionId}`,
        ...(selectedChoices ? { selectedChoices } : {}),
      });
      if (!r.ok) throw Error(r.error.message);
      return r.state;
    };
    const first = decide(f.encounter, "runner", "selected");
    const decline = first.input.legalActions.find(
      (a) => a.type === "continue_run",
    )!;
    const paid = first.input.legalActions.find(
      (a) => a.payload?.runnerAbility === camoBoost,
    )!;
    if (bits === 5) expect(first.action.actionId).toBe(paid.actionId);
    else expect(first.action.actionId).toBe(decline.actionId);
    const alternatives = [first.action, bits === 5 ? decline : paid];
    const outcomes = alternatives.map((action, index) => {
      const picked = [action.payload?.runnerAbility];
      let s = play(
        f.encounter,
        "runner",
        action.actionId,
        index === 0 ? first.choices : undefined,
      );
      for (let i = 0; i < 14 && s.run && !s.winner; i++) {
        const next = decide(s, s.activeSide, "branch-" + index);
        picked.push(next.action.payload?.runnerAbility);
        s = play(s, s.activeSide, next.action.actionId, next.choices);
      }
      expect(
        replayEvents(f.encounter, s.eventLog.slice(f.encounter.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(s));
      return { s, picked };
    });
    const [best, alt] = outcomes;
    expect(best!.s.winner).toBe(bits === 5 ? "runner" : null);
    expect(alt!.s.winner).toBeNull();
    if (bits === 5)
      expect(
        best!.picked.filter((x) => x === camoBoost || x === camoPass),
      ).toEqual([camoBoost, camoBoost, camoPass]);
    else
      expect(best!.s.cardInstances[f.stealthSources[0]!]?.counters?.bit).toBe(
        4,
      );
    expect(best!.s.runner.credits).toBe(11);
  },
);
