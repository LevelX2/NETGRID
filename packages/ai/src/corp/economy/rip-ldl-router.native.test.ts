import { addCorpCardToHqForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type {
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  ldlFixture,
  ldlRouter,
} from "../../../../../tests/cards/ldl-router/fixture";
import { finishQuotaTurn } from "../../../../../tests/cards/net-psychosis/fixture";
import {
  apply as applyUsing,
  applyChoice,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

function choose(s: GameState, side: Side) {
  const input = buildAiDecisionInput(s, side, {
    difficulty: "hard",
    decisionId: `${s.matchId}:${s.stateVersion}:ldl`,
    ownDeckSnapshot: {
      deckSnapshotId: `ldl-${side}`,
      side,
      cards: [{ cardId: side === "corp" ? ldlRouter : 259, quantity: 1 }],
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  return { choice: decision.selectedChoices, input, action };
}

function execute(
  state: GameState,
  a: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `ldl:${state.stateVersion}:${a.actionId}:${JSON.stringify(selectedChoices?.selectedOptionIds ?? [])}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}

it("natively pays one starting rez credit, counts even the ended run, and later restores the liquid credit", () => {
  const f = ldlFixture();
  for (const id of f.state.corp.hq.slice()) {
    removeFromAllZones(f.state, id);
    f.state.corp.archives.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      faceup: false,
      zone: { side: "corp", zone: "archives" },
    });
  }
  const normalDraw = addCorpCardToHqForTest(f.state, 556, "ldl-draw-target");
  removeFromAllZones(f.state, normalDraw);
  f.state.corp.rd.unshift(normalDraw);
  Object.assign(f.state.cardInstances[normalDraw]!, {
    faceup: false,
    zone: { side: "corp", zone: "rd" },
  });
  const start = applyUsing(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  const corp = choose(start, "corp");
  expect(corp.choice?.selectedOptionIds).toEqual(["rez"]);
  const paid = execute(start, corp.action, corp.choice);
  expect(paid.corp.credits).toBe(0);
  expect(paid.cardInstances[f.ids[0]!]!.counters?.ldl).toBe(1);
  const passed = execute(start, corp.action, {
    choiceId: start.pendingChoice!.choiceId,
    selectedOptionIds: ["pass"],
  });
  expect(passed.corp.credits).toBe(1);
  expect(passed.cardInstances[f.ids[0]!]!.rezzed).toBe(false);

  const runner = choose(paid, "runner");
  expect(runner.choice?.selectedOptionIds).toEqual(["end"]);
  const ended = execute(paid, runner.action, runner.choice);
  expect(ended.cardInstances[f.ids[0]!]!.counters?.ldl).toBe(1);
  expect(ended.corp.credits).toBe(0);
  expect(ended.run).toBeUndefined();
  const endPass = applyChoice(passed, "runner", "end");
  expect(endPass.cardInstances[f.ids[0]!]!.counters?.ldl).toBeUndefined();

  const beforeDraw = finishQuotaTurn(ended, "runner");
  expect(beforeDraw.corp.credits).toBe(0);
  expect(beforeDraw.cardInstances[f.ids[0]!]!.counters?.ldl).toBe(1);
  const corpTurn = applyUsing(
    beforeDraw,
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  expect(corpTurn.corp.hq).toContain(normalDraw);
  expect(corpTurn.corp.rd).not.toContain(normalDraw);
  expect(corpTurn.corp.credits).toBe(0);
  expect(corpTurn.cardInstances[f.ids[0]!]!.counters?.ldl).toBe(1);
  const cashout = choose(corpTurn, "corp");
  expect(cashout.action).toMatchObject({
    type: "activated_card_ability",
    source: f.ids[0],
    costs: [],
  });
  const final = execute(corpTurn, cashout.action, cashout.choice);
  expect(final.corp.credits).toBe(1);
  expect(final.corp.clicks).toBe(corpTurn.corp.clicks);
  expect(final.cardInstances[f.ids[0]!]!.counters?.ldl ?? 0).toBe(0);
  for (const result of [final, endPass]) {
    expect(
      replayEvents(f.state, result.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(result));
  }
});

it("keeps its last liquid credit when gain forfeiture would absorb the opening marker", () => {
  const f = ldlFixture();
  f.state.matchId += "_debt";
  f.state.actionEconomy = { corpCreditForfeitDebt: { remaining: 1 } };
  const start = applyUsing(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  const native = choose(start, "corp");
  expect(native.choice?.selectedOptionIds).toEqual(["pass"]);
  const declined = execute(start, native.action, native.choice);
  expect(declined.corp.credits).toBe(1);
  const paid = execute(start, native.action, {
    choiceId: start.pendingChoice!.choiceId,
    selectedOptionIds: ["rez"],
  });
  const runnerEnd = applyChoice(paid, "runner", "end");
  const corp = applyUsing(
    finishQuotaTurn(runnerEnd, "runner"),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const cashed = applyUsing(
    corp,
    "corp",
    (a) => a.payload?.cardImplementationSourceCounterType === "ldl",
  );
  expect(cashed.corp.credits).toBe(0);
  expect(cashed.actionEconomy?.corpCreditForfeitDebt).toBeUndefined();
  for (const end of [declined, cashed])
    expect(
      replayEvents(f.state, end.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(end));
});
