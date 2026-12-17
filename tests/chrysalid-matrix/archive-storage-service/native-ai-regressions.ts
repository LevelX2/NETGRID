import { expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, servicePosition, SERVICE } from "./fixture";

export function installArchiveServiceNativeAiRegressions() {
  it.each([false, true])(
    "native Runner uses the paid effect only when the Archives reward is available (occupied=%s)",
    (occupied) => {
      const f = servicePosition(occupied, "native-ai");
      f.state.runner.clicks = 2;
      f.state.runner.credits = 12;
      f.state.corp.credits = 0;
      for (const id of f.state.corp.hq.slice()) {
        f.state.corp.hq = f.state.corp.hq.filter((card) => card !== id);
        f.state.corp.rd.push(id);
        f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
      addRezzedCorpIceForTest(f.state, 491, "rd", "service_ai_rd_wall");
      const input = buildAiDecisionInput(f.state, "runner", {
        difficulty: "hard",
        decisionId: `archive-service-${occupied}`,
        ownDeckSnapshot: {
          deckSnapshotId: "archive-service-native",
          side: "runner",
          cards: [{ cardId: SERVICE, quantity: 1 }],
        },
      });
      const ai = chooseAiAction(input);
      const chosen = input.legalActions.find(
        (action) => action.actionId === ai.actionId,
      )!;
      expect(ai.fallbackUsed).toBe(false);
      expect(chosen).toBeDefined();
      expect(
        input.legalActions.some(
          (a) => a.source === f.source && a.type === "activated_card_ability",
        ),
      ).toBe(true);
      expect(
        chosen.source === f.source && chosen.type === "activated_card_ability",
      ).toBe(!occupied);
      const next = apply(f.state, chosen, ai.selectedChoices);
      if (!occupied) {
        expect(next.archiveService?.markers).toBe(1);
        expect(next.runner.tags).toBe(f.state.runner.tags + 1);
      } else {
        expect(next.archiveService).toBeUndefined();
        expect(next.runner.tags).toBe(f.state.runner.tags);
      }
    },
  );
}
