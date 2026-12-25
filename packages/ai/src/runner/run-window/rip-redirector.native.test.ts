import { expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  redirector,
  redirectorCases,
  redirectorEncounter,
} from "../../../../../tests/cards/redirector/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([
  ["gate", true],
  ["wall", true],
  ["wall", false],
  ["sentry", true],
  ["sentry", false],
] as const)(
  "%s commits only when the exact route is funded: %s",
  (family, funded) => {
    const c = redirectorCases[family];
    const bits = c.strength + c.breakPrice - (funded ? 0 : 1);
    const f = redirectorEncounter(family, bits);
    const decide = (s: GameState, side: Side, branch: string) => {
      const deck =
        side === "corp"
          ? [...ONR_V1_CORP_DECK.cards, { id: c.definitionId, quantity: 1 }]
          : [
              ...ONR_V1_RUNNER_DECK.cards,
              { id: redirector, quantity: 1 },
              { id: 223, quantity: 1 },
              { id: 247, quantity: 1 },
            ];
      const input = buildAiDecisionInput(s, side, {
        difficulty: "hard",
        profileId: `redirector-${family}-${bits}-${side}-${branch}`,
        ownDeckSnapshot: {
          deckSnapshotId: `redirector-${side}`,
          side,
          cards: deck.map(({ id, quantity }) => ({ cardId: id, quantity })),
        },
      });
      const choice = chooseAiAction(input);
      expect(choice).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      const action = input.legalActions.find(
        (a) => a.actionId === choice.actionId,
      )!;
      expect(action).toBeDefined();
      return { input, action, choices: choice.selectedChoices };
    };
    const play = (
      s: GameState,
      id: string,
      selectedChoices?: ReturnType<typeof decide>["choices"],
    ) => {
      const r = applyAction(s, {
        matchId: s.matchId,
        side: s.activeSide,
        actionId: id,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: `redirector:${s.stateVersion}:${id}`,
        ...(selectedChoices ? { selectedChoices } : {}),
      });
      if (!r.ok) throw Error(r.error.message);
      return r.state;
    };
    const first = decide(f.encounter, "runner", "root");
    const pay = first.input.legalActions.find(
      (a) =>
        a.source === f.breaker &&
        a.type === (c.strength === 0 ? "break_subroutine" : "pump_breaker"),
    )!;
    const no = first.input.legalActions.find((a) => a.type === "continue_run")!;
    expect(first.action.actionId).toBe((funded ? pay : no).actionId);
    function finish(
      head: string,
      branch: string,
      choices?: ReturnType<typeof decide>["choices"],
    ) {
      let next = play(f.encounter, head, choices);
      const chosen = [first.input.legalActions.find((a) => a.actionId === head)!];
      for (let i = 0; i < 15 && next.run && !next.winner; i++) {
        const d = decide(next, next.activeSide, branch);
        chosen.push(d.action);
        next = play(next, d.action.actionId, d.choices);
      }
      expect(
        replayEvents(
          f.encounter,
          next.eventLog.slice(f.encounter.eventLog.length),
        ).actualFinalStateHash,
      ).toBe(hashState(next));
      return { next, chosen };
    }
    const yes = finish(first.action.actionId, "best", first.choices);
    const other = finish((funded ? no : pay).actionId, "alternative");
    expect(yes.next.winner).toBe(funded ? "runner" : null);
    expect(other.next.winner).toBeNull();
    expect(yes.next.runner.credits).toBe(12);
    const remaining = (s: GameState) =>
      f.stealthSources.reduce(
        (sum, id) => sum + (s.cardInstances[id]!.counters?.bit ?? 0),
        0,
      );
    expect(remaining(yes.next)).toBe(funded ? 0 : bits);
    expect(remaining(other.next)).toBe(funded ? bits : bits - 1);
    if (funded) {
      const paid = (type: "pump_breaker" | "break_subroutine") =>
        yes.chosen.filter((action) => action.type === type && action.source === f.breaker)
          .reduce((sum, action) => sum + action.costs.reduce((total, cost) => total + (cost.credits ?? 0), 0), 0);
      expect(paid("pump_breaker")).toBe(c.strength);
      expect(paid("break_subroutine")).toBe(c.breakPrice);
    }
  },
);
