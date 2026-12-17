import { expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  apply,
  assertReplay,
  breaks,
  choose,
  finishTrace,
  offer,
  spikeFixture,
} from "../../../../tests/chrysalid-matrix/selective-power-spike/fixture";

it.each([10, 9] as const)(
  "CM-R003 and CM-C037: reprices only the prevented break, without protecting Corp ICE (%i credits)",
  (startBudget) => {
    // Crystal Wall's 3, -2 Infinity Jest => trace limit 2.
    // Dwarf 1 + Jest 2 = 3. Retry 1 + 2 + 4 = 7.
    const f = spikeFixture(startBudget, 444, 233, 0, true);
    const first = breaks(f.encountered, f.breaker)[0]!;
    expect(first.costs).toEqual([{ credits: 3 }]);
    const paid = apply(f.encountered, first);
    expect(paid.runner.credits).toBe(startBudget - 3);
    const trace = choose(paid, f.source);
    expect(trace.trace?.traceLimit).toBe(2);
    const retry = finishTrace(trace, 1, 0);
    expect(retry.runner.credits).toBe(startBudget - 3);
    expect(retry.run?.brokenSubroutineIndexes).not.toContain(0);

    const remainder = breaks(retry, f.breaker);
    if (startBudget === 10)
      expect(remainder[0]?.costs).toEqual([{ credits: 7 }]);
    else expect(remainder).toHaveLength(0);
    const input = buildAiDecisionInput(retry, "runner", {
      difficulty: "hard",
      decisionId: `cm-group1-spike-jest-${startBudget}`,
      ownDeckSnapshot: {
        side: "runner",
        deckSnapshotId: "cm-group1-spike-runner",
        cards: [
          { cardId: 1040, quantity: 1 },
          { cardId: 233, quantity: 1 },
        ],
      },
    });
    expect(
      input.playerView.run?.encounteredIce?.effectiveRunQuote?.subroutines,
    ).toEqual([
      expect.objectContaining({ type: "end_the_run", additionalBreakCost: 4 }),
    ]);
    const ai = chooseAiAction(input);
    expect(ai.fallbackUsed).toBe(false);
    const native = offer(retry, "runner", (a) => a.actionId === ai.actionId);
    const after = apply(retry, native, ai.selectedChoices);
    if (startBudget === 10) {
      expect(native.type).toBe("break_subroutine");
      expect(after.run?.brokenSubroutineIndexes).toContain(0);
      expect(after.runner.credits).toBe(0);
    } else {
      expect(native.type).not.toBe("break_subroutine");
      expect(after.runner.credits).toBe(6);
    }
    const exited =
      after.run?.encounteredIceId === f.ice
        ? apply(
            after,
            offer(after, "runner", (a) => a.type === "continue_run"),
          )
        : after;
    expect(exited.corp.archives).toContain(f.ice);
    expect(exited.corpActionDebt?.forgoActionsPending).toBe(1);
    assertReplay(f.initial, exited);
  },
);
