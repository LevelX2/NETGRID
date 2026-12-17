import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  breaks,
  finishTrace,
  offer,
  spikeDefinitionId,
  spikeFixture,
} from "./fixture";
import type { GameState } from "../../../packages/shared/src/index";

function nativeCorp(state: GameState, label: string) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    decisionId: label,
    ownDeckSnapshot: {
      deckSnapshotId: "spike-corp",
      side: "corp",
      cards: [{ cardId: spikeDefinitionId, quantity: 2 }],
    },
  });
  const ai = chooseAiAction(input);
  const a = input.legalActions.find((l) => l.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(a?.type).toBe("resolve_choice");
  return {
    ai,
    selected: Array.isArray(ai.selectedChoices?.selectedOptionIds)
      ? ai.selectedChoices.selectedOptionIds[0]
      : undefined,
    state: apply(state, a!, ai.selectedChoices),
  };
}

export function installSelectivePowerSpikeNativeRegressions() {
  it("Corp Defense chooses a funded paid-break countertrace and buys only the bound bid", () => {
    const f = spikeFixture(2);
    const paid = apply(f.encountered, breaks(f.encountered, f.breaker)[0]!);
    const played = nativeCorp(paid, "cm-c037-corp-use");
    expect(played.selected).toBe(f.source);
    expect(played.state.trace?.sourceCardInstanceId).toBe(f.source);
    const bid = nativeCorp(played.state, "cm-c037-corp-trace");
    expect(bid.state.trace?.corpBid).toBe(1);
    const result = finishTrace(bid.state, 1, 0);
    expect(result.run?.brokenSubroutineIndexes).toEqual([]);
    expect(breaks(result, f.breaker)).toHaveLength(0);
    const exited = apply(
      result,
      offer(result, "runner", (a) => a.type === "continue_run"),
    );
    expect(exited.corp.archives).toContain(f.ice);
    expect(exited.corpActionDebt?.forgoActionsPending).toBe(1);
    assertReplay(f.initial, exited);
  });

  it("Corp Defense declines when a large public Runner pool can beat every funded bid", () => {
    const f = spikeFixture(25);
    const paid = apply(f.encountered, breaks(f.encountered, f.breaker)[0]!);
    const declined = nativeCorp(paid, "cm-c037-corp-pass");
    expect(declined.selected).toBe("decline");
    expect(declined.state.corp.hq).toContain(f.source);
    expect(declined.state.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(declined.state.trace).toBeUndefined();
    assertReplay(f.initial, declined.state);
  });
}
