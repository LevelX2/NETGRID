import { afterEach, expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { gladiatorEncounter } from "../../../../../tests/cards/gladiator-2-0/fixture";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import {
  apply,
  setCardCounterForTest,
  ONR_V1_RUNNER_DECK,
  ONR_V1_CORP_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { labyrinthDeck } from "../../../../../tests/cards/labyrinth/fixture";
import {
  thorns,
  thornsRoute,
} from "../../../../../tests/cards/maze-of-thorns/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
afterEach(resetResidentPlanPortfolioMemory);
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
  const broken = new Set<number>();
  for (let i = 0; i < 16 && s.run && !s.winner; i++) {
    const choice = decide(s, s.activeSide);
    s = go(s, s.activeSide, choice.a.actionId, choice.choices);
    if (choice.a.type === "break_subroutine")
      for (const index of s.run?.brokenSubroutineIndexes ?? []) broken.add(index);
  }
  expect([...broken].sort()).toEqual([0, 1]);
  expect(s.winner).toBe("runner");
  expect(s.runner.credits).toBe(0);
  for (const outcome of [s, unbroken])
    expect(
      replayEvents(f.inner, outcome.eventLog.slice(f.inner.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(outcome));
});

it.each([
  { breaker: 1184, marked: false, hand: 0, credits: 1 },
  { breaker: 1184, marked: true, hand: 0, credits: 2 },
  { breaker: 1184, marked: true, hand: 2, credits: 3 },
  { breaker: 1178, marked: false, hand: 1, credits: 5 },
])(
  "survives one unpaid packet with $breaker, $credits credits and $hand cards",
  ({ breaker, marked, hand, credits }) => {
    resetResidentPlanPortfolioMemory();
    const f = gladiatorEncounter({
      contest: true,
      definitionId: 1125,
      rezCost: 8,
      breakerDefinitionId: breaker,
      outer: { definitionId: thorns, rezCost: 4 },
      credits,
      caseId: "thorn-" + hand + "-" + breaker + "-" + marked,
      configure(s, _, br) {
        if (marked) setCardCounterForTest(s, br, "rip", 1);
        for (const id of s.runner.grip.slice(hand)) {
          removeFromAllZones(s, id);
          s.runner.heap.push(id);
          Object.assign(s.cardInstances[id]!, {
            zone: { side: "runner", zone: "heap" },
            faceup: true,
          });
        }
      },
    });
    const pass = apply(f.encounter, "runner", (a) => a.type === "continue_run");
    const approach = apply(pass, "runner", (a) => a.type === "continue_run");
    const inner = apply(
      approach,
      "corp",
      (a) => a.type === "rez_ice" && a.source === f.ice,
    );
    const unbroken = apply(inner, "runner", (a) => a.type === "continue_run");
    expect(unbroken.winner).toBe(hand < 2 ? "corp" : null);
    expect(unbroken.run).toBeFalsy();
    let s = inner;
    const broken = new Set<number>();
    for (let i = 0; i < 16 && !s.winner && s.run; i++) {
      const side = s.pendingChoice?.side ?? s.activeSide;
      const input = buildAiDecisionInput(s, side, {
        difficulty: "hard",
        ownDeckSnapshot: {
          side,
          deckSnapshotId: "thorns-" + side,
          cards:
            side === "corp"
              ? corpDeck
              : [
                  ...ONR_V1_RUNNER_DECK.cards,
                  ...[breaker, 248, 276].map((id) => ({ id, quantity: 1 })),
                ].map(({ id, quantity }) => ({ cardId: id, quantity })),
        },
      });
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action.expiresAtStateVersion).toBe(s.stateVersion);
      if (input.legalActions.length === 1 && action.type === "continue_run") {
        expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
          lane: "engine_window",
          stateVersion: s.stateVersion,
          executionOrigin: {
            stateVersion: s.stateVersion,
            timingPoint: s.timingPoint,
          },
        });
      } else {
        expectCurrentPlanBinding(input, decision, {
          root: "runner.convert_run_window",
          executor: "runner.convert_run_window",
        });
      }
      if (action.type === "break_subroutine" && breaker === 1184) {
        expect(action.runnerRunActionQuote).toMatchObject({
          complete: true,
          encounterAfter: { gripSizeAfterBreak: hand + 1 },
        });
      }
      const r = applyAction(s, {
        matchId: s.matchId,
        side,
        actionId: action.actionId,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: "thorns-partial-" + s.stateVersion,
        ...(decision.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
      });
      if (!r.ok) throw Error(r.error.message);
      s = r.state;
      if (action.type === "break_subroutine") {
        for (const index of s.run?.brokenSubroutineIndexes ?? []) broken.add(index);
        expect(s.runner.grip.length).toBe(hand + Number(breaker === 1184));
      }
    }
    expect(s.winner).toBe("runner");
    expect(broken.size).toBe(1);
    expect(s.runner.scoreArea).toContain(f.agenda);
    for (const t of [s, unbroken])
      expect(
        replayEvents(f.before, t.eventLog.slice(f.before.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(t) });
  },
);
