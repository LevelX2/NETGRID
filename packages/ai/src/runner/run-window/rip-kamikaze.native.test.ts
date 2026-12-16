import { expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  kamikaze,
  kamikazeEncounter,
  layeredWall,
} from "../../../../../tests/cards/kamikaze/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

const decks = {
  corp: [...ONR_V1_CORP_DECK.cards, { id: layeredWall, quantity: 1 }],
  runner: [
    ...ONR_V1_RUNNER_DECK.cards,
    { id: kamikaze, quantity: 1 },
    { id: 223, quantity: 1 },
  ],
};

it.each([4, 3])(
  "only commits the full break with %i normal credits",
  (credits) => {
    const f = kamikazeEncounter({ credits });
    const decide = (state: GameState, side: Side, branch: string) => {
      const input = buildAiDecisionInput(state, side, {
        difficulty: "hard",
        profileId: `kamikaze-${credits}-${side}-${branch}`,
        ownDeckSnapshot: {
          deckSnapshotId: `kamikaze-${side}`,
          side,
          cards: decks[side].map(({ id, quantity }) => ({
            cardId: id,
            quantity,
          })),
        },
      });
      const picked = chooseAiAction(input);
      expect(picked).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      const action = input.legalActions.find(
        (a) => a.actionId === picked.actionId,
      );
      if (!action) throw Error("missing live Kamikaze action");
      return { input, action, choices: picked.selectedChoices };
    };
    const play = (
      s: GameState,
      actionId: string,
      selectedChoices?: ReturnType<typeof decide>["choices"],
    ) => {
      const r = applyAction(s, {
        matchId: s.matchId,
        side: s.activeSide,
        actionId,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: `kamikaze:${s.stateVersion}:${actionId}`,
        ...(selectedChoices ? { selectedChoices } : {}),
      });
      if (!r.ok) throw Error(r.error.message);
      return r.state;
    };
    const first = decide(f.encounter, "runner", "first");
    const pump = first.input.legalActions.find(
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    )!;
    const no = first.input.legalActions.find((a) => a.type === "continue_run")!;
    expect(first.action.actionId).toBe((credits === 4 ? pump : no).actionId);
    const simulate = (
      head: string,
      choices: ReturnType<typeof decide>["choices"] | undefined,
      branch: string,
    ) => {
      const actions = [head];
      let s = play(f.encounter, head, choices);
      for (let i = 0; i < 14 && s.run && !s.winner; i++) {
        const decision = decide(s, s.activeSide, branch);
        actions.push(decision.action.actionId);
        s = play(s, decision.action.actionId, decision.choices);
      }
      expect(
        replayEvents(f.encounter, s.eventLog.slice(f.encounter.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(s));
      return { s, actions };
    };
    const best = simulate(first.action.actionId, first.choices, "best");
    const alt = simulate(
      (credits === 4 ? no : pump).actionId,
      undefined,
      "alternative",
    );
    expect(best.s.winner).toBe(credits === 4 ? "runner" : null);
    expect(alt.s.winner).toBeNull();
    expect(best.s.runner.heap.includes(f.breaker)).toBe(credits === 4);
    expect(best.s.runner.credits).toBe(credits === 4 ? 0 : credits);
    expect(alt.s.runner.credits).toBe(credits === 4 ? credits : credits - 2);
    expect(
      f.stealthSources.map(
        (id) => best.s.cardInstances[id]!.counters?.bit ?? 0,
      ),
    ).toEqual(credits === 4 ? [0, 0] : [2, 4]);
  },
);
