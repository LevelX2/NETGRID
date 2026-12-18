import { afterEach, expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import {
  prepareSecurityZone,
  accessSecurityZoneTarget,
} from "../../../engine/src/test-fixtures/security-zone-fixture";
import { apply } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  [1, "decline"],
  [3, "pay_damage"],
] as const)(
  "owns the actual optional response with a pool of %i credits",
  (credits, expected) => {
    const f = prepareSecurityZone(`security-zone-ai-${credits}`);
    const access = accessSecurityZoneTarget(f.state, f.target);
    access.corp.credits = credits;
    const state = apply(
      access,
      "runner",
      (a) => a.type === "trash_accessed_card",
    );
    expect(state.pendingChoice?.source).toBe("corp.fort_trash_damage");
    const counts = new Map<number, number>();
    for (const card of Object.values(state.cardInstances))
      if (card.owner === "corp" && card.instanceId !== state.corp.identity)
        counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "security-zone-ai",
        side: "corp",
        cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
      },
    });
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([expected]);
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.find(
        (p) => p.executionState === "executor",
      )?.moduleId,
    ).toBe("corp.punish_campaign");
    if (!decision.actionId || !decision.selectedChoices)
      throw Error("security_zone_ai_choice_missing");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.corp.credits).toBe(
      credits - (expected === "pay_damage" ? 1 : 0),
    );
    expect(result.state.runner.grip.length).toBe(
      state.runner.grip.length - (expected === "pay_damage" ? 1 : 0),
    );
  },
);
