import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { corpArchiveServiceRemovalUnpriced } from "../../../packages/ai/src/corp/economy/archive-service-removal";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  assertReplay,
  corpFromRunner,
  makeServiceRun,
  removeOffer,
  servicePosition,
  SERVICE,
} from "./fixture";

export function installArchiveServiceNativeAiRegressions() {
  it("native Corp classifies the legal Archive Service removal without inventing a future payout", () => {
    const f = servicePosition(false, "corp-ai");
    const marked = makeServiceRun(f.state, f.source);
    expect(marked.archiveService?.markers).toBe(1);
    const corp = corpFromRunner(marked);
    corp.corp.credits = 8;
    const removal = removeOffer(corp)!;
    expect(removal.costs).toEqual([{ clicks: 1, credits: 1 }]);
    const input = buildAiDecisionInput(corp, "corp", {
      difficulty: "hard",
      decisionId: "archive-service-corp",
      ownDeckSnapshot: {
        deckSnapshotId: "archive-service-corp",
        side: "corp",
        cards: [{ cardId: 491, quantity: 1 }],
      },
    });
    const ai = chooseAiAction(input);
    expect(ai.fallbackUsed).toBe(false);
    expect(input.legalActions.some((a) => a.actionId === ai.actionId)).toBe(
      true,
    );
    expect(ai.actionId).not.toBe(removal.actionId);
    const coverage =
      ai.decisionDebug?.planFirstDecision?.turnPlanning?.coverage;
    expect(coverage?.status).toBe("pass");
    expect(coverage?.coveragePercent).toBe(100);
    expect(coverage?.missingActionCount).toBe(0);
    const candidate = buildActionSemanticCandidates({
      legalActions: [removal],
      observerSide: "corp",
      stateVersion: corp.stateVersion,
    })[0]!;
    expect(corpArchiveServiceRemovalUnpriced(input, candidate)).toBe(true);
    // Deliberately damaged copies of the native quote: no generic game-rule owner.
    for (const damaged of [
      { ...removal, expiresAtStateVersion: corp.stateVersion - 1 },
      {
        ...removal,
        payload: { ...removal.payload, corpAbility: "remove_spy_counter" },
      },
      { ...removal, payload: { ...removal.payload, sourceDefinitionId: 491 } },
      {
        ...removal,
        payload: { ...removal.payload, archiveServiceMarkersBefore: 2 },
      },
      { ...removal, costs: [{ clicks: 1, credits: 2 }] },
    ]) {
      expect(
        corpArchiveServiceRemovalUnpriced(
          {
            ...input,
            legalActions: [damaged],
          },
          candidate,
        ),
      ).toBe(false);
    }
    expect(
      corpArchiveServiceRemovalUnpriced(
        { ...input, legalActions: [] },
        candidate,
      ),
    ).toBe(false);
    // Independent forced legal execution, not the free bot decision.
    const next = apply(corp, removal);
    expect(next.archiveService?.markers ?? 0).toBe(0);
    expect(next.corp.clicks).toBe(corp.corp.clicks - 1);
    expect(next.corp.credits).toBe(corp.corp.credits - 1);
    assertReplay(corp, next);
  });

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
