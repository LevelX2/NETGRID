import { expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "../../../packages/shared/src/index";
import {
  ACADEMY,
  apply,
  finishRun,
  mainPosition,
  PROGRAMME,
  resource,
  assertReplay,
  programmeOffer,
  upkeepPosition,
} from "./fixture";

function decide(state: GameState, id: string) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: id,
    ownDeckSnapshot: {
      deckSnapshotId: "headmaster-native",
      side: "runner",
      cards: [{ cardId: ACADEMY, quantity: 1 }],
    },
  });
  const ai = chooseAiAction(input);
  const a = input.legalActions.find(
    (action) => action.actionId === ai.actionId,
  )!;
  expect(ai.fallbackUsed).toBe(false);
  expect(a).toBeDefined();
  return {
    a,
    selected: ai.selectedChoices,
    next: () => apply(state, a, ai.selectedChoices),
  };
}
export function installHeadmasterNativeRegressions() {
  it.each([false, true])(
    "native Runner buys the programme only with three productive safe routes (blocked=%s)",
    (blocked) => {
      const f = mainPosition(`native-${blocked}`);
      f.state.corp.credits = 0;
      f.state.runner.clicks = 2;
      if (blocked)
        addRezzedCorpIceForTest(f.state, 491, "rd", "native_blocked_rd");
      expect(programmeOffer(f.state)).toBeDefined();
      const d = decide(f.state, `programme-${blocked}`);
      expect(d.a.payload?.runnerAbility === PROGRAMME).toBe(!blocked);
      let next = d.next();
      if (blocked) {
        expect(next.runnerTurnFlags?.distinctFortRunSequence).toBeUndefined();
        return;
      }
      const forts = new Set<string>();
      for (let i = 0; i < 3; i++) {
        const current = decide(next, `programme-continue-${i}`);
        expect(current.a.payload?.distinctFortRunSequenceRun).toBe(true);
        const fort = String(current.a.payload?.serverId);
        expect(forts.has(fort)).toBe(false);
        forts.add(fort);
        next = finishRun(current.next());
      }
      expect(forts.size).toBe(3);
      expect(next.runner.clicks).toBe(0);
    },
  );
  it("orders immediate receipts before opening the same exact native Connection upkeep", () => {
    const f = upkeepPosition();
    f.state.corp.credits = 10;
    const kelp = resource(f.state, 1055, "academy-kelp");
    const mateo = resource(f.state, 1064, "academy-mateo");
    const first = toRunnerTurn(f.state);
    expect(first.pendingChoice?.source).toBe(
      `runner_start.order:${first.stateVersion}`,
    );
    const cash = decide(first, "academy-orders-cash");
    expect(cash.selected?.selectedOptionIds).toEqual([`source_${mateo}`]);
    const second = cash.next();
    const deposit = decide(second, "academy-orders-deposit");
    expect(deposit.selected?.selectedOptionIds).toEqual([`source_${kelp}`]);
    const pending = deposit.next();
    expect(pending.runner.credits - first.runner.credits).toBe(1);
    expect(pending.cardInstances[kelp]?.counters?.bit).toBe(1);
    expect(pending.pendingChoice?.source).toBe(
      "runner_start.connection_upkeep",
    );
    const pay = decide(pending, "academy-ordered-upkeep");
    const options = pay.selected?.selectedOptionIds;
    const paid = Array.isArray(options) ? options[0] : undefined;
    expect(paid).toMatch(/^trash:/);
    if (typeof paid !== "string")
      throw Error("missing exact native upkeep payment");
    const after = pay.next();
    expect(after.runner.tags).toBe(0);
    const paymentId = paid.slice("trash:".length);
    expect(after.runner.rig.resources).toEqual(
      pending.runner.rig.resources.filter(
        (id) => id !== paymentId && id !== kelp,
      ),
    );
    expect(after.runner.heap).toEqual(
      expect.arrayContaining([paymentId, kelp]),
    );
    assertReplay(first, after);
  });
  it("natively selects a known Connection when Corp can punish a new tag", () => {
    const f = upkeepPosition();
    f.state.corp.credits = 10;
    const pending = toRunnerTurn(f.state);
    const d = decide(pending, "native-upkeep");
    const selectedIds = d.selected?.selectedOptionIds;
    const paymentId = f.connectionIds.find(
      (id) => Array.isArray(selectedIds) && selectedIds[0] === `trash:${id}`,
    );
    expect(paymentId).toBeDefined();
    const after = d.next();
    expect(after.runner.tags).toBe(0);
    expect(
      after.runner.rig.resources.filter((id) => f.connectionIds.includes(id)).sort(),
    ).toEqual(f.connectionIds.filter((id) => id !== paymentId).sort());
  });
}
