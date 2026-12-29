import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import type { GameState } from "../../../packages/shared/src/index";
import {
  apply,
  attempt,
  protectionPosition,
  recoveryPosition,
  PROTECTOR,
} from "./fixture";

function decide(state: GameState, id: string) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    decisionId: id,
    ownDeckSnapshot: {
      deckSnapshotId: "golden-master-defense",
      side: "corp",
      cards: [
        { cardId: PROTECTOR, quantity: 1 },
        { cardId: 491, quantity: 1 },
      ],
    },
  });
  const ai = chooseAiAction(input);
  const a = input.legalActions.find((l) => l.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(a).toBeDefined();
  const options = ai.selectedChoices?.selectedOptionIds;
  return {
    action: a!,
    chosen: Array.isArray(options) ? options[0] : undefined,
    state: apply(state, a!, ai.selectedChoices),
  };
}

export function installGoldenMasterNativeRegressions() {
  it("natively rezzes and then pays to protect the threatened central's last ICE", () => {
    const f = protectionPosition();
    const opened = attempt(f);
    const rezzed = decide(opened, "golden-rez");
    expect(rezzed.chosen).toBe(`rez:${f.source}`);
    const protectedIce = decide(rezzed.state, "golden-protect");
    expect(protectedIce.chosen).toBe(`prevent:${f.source}`);
    expect(protectedIce.state.corp.credits).toBe(0);
    expect(protectedIce.state.corp.archives).not.toContain(f.target);
  });
  it("natively declines a legal free reveal when the full follow-up cannot pay", () => {
    const f = protectionPosition(2);
    const decision = decide(attempt(f), "golden-no-funds");
    expect(decision.chosen).toBe("decline");
    expect(decision.state.corp.credits).toBe(2);
    expect(decision.state.cardInstances[f.source]?.rezzed).toBe(false);
    expect(decision.state.corp.archives).toContain(f.target);
  });
  it("uses the paid recovery action and actual Archives choice for exposed HQ", () => {
    const f = recoveryPosition(6);
    // Compare protection rather than leaving a known useful ICE already available in HQ.
    for (const id of f.state.corp.hq.slice()) {
      f.state.corp.hq = f.state.corp.hq.filter((x) => x !== id);
      f.state.corp.rd.push(id);
      f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    const opened = decide(f.state, "golden-recovery");
    expect(opened.action.payload?.installedArchivesRecovery).toBe(true);
    expect(opened.action.source).toBe(f.source);
    expect(opened.state.corp.credits).toBe(5);
    const recovered = decide(opened.state, "golden-recovery-selection");
    expect(recovered.state.corp.hq).toContain(f.ice);
    expect(recovered.state.corp.archives).not.toContain(f.ice);
  });
}
