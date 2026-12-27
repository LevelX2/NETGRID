import { describe, expect, it } from "vitest";
import { cardSupportAiSupportedData } from "@netgrid/runtime-data/card-support";

import { buildActionCardSemanticProfilesByDefinitionId } from "./actions/action-card-semantic-profiles";
import { AI_HINTS_BY_CARD, createAiHintsByCard } from "./ai-hints";

const hints = [...AI_HINTS_BY_CARD.values()];
const hintById = new Map(hints.map((hint) => [hint.cardId, hint]));

describe("static AI hint semantics", () => {
  it("keeps private fixture edits out of the canonical hint catalog", () => {
    const cardId = 341;
    const copy = createAiHintsByCard();

    expect(copy.delete(cardId)).toBe(true);
    expect(AI_HINTS_BY_CARD.has(cardId)).toBe(true);
    expect(Reflect.get(AI_HINTS_BY_CARD, "delete")).toBeUndefined();
  });

  it("keeps one unique static record per active card", () => {
    const active = cardSupportAiSupportedData.scenarios.find(
      ({ id }) => id === "active_card_support_ai_supported",
    );
    expect(active).toBeDefined();
    expect(hints.map((hint) => hint.cardId).sort((a, b) => a - b)).toEqual(
      [...active!.coversCards].sort((a, b) => a - b),
    );
    expect(hintById.size).toBe(hints.length);
  });

  it("stores tactic signals and strategy anchors directly on the card", () => {
    const hqInterface = hintById.get(341);
    const rex = hintById.get(476);

    expect(hqInterface?.functionSignals).toContain("access.hq_multiaccess");
    expect(hqInterface?.strategyAnchors).toContain("runner.hq_pressure");
    expect(rex?.functionSignals).toContain("corp_ice.trace_source");
    expect(rex?.strategySupportPairs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ strategyId: "corp.ice_tax_glacier" }),
      ]),
    );
  });

  it("feeds action semantics from the same static fields", () => {
    const profiles = buildActionCardSemanticProfilesByDefinitionId();
    const hqInterface = profiles[341];

    expect(hqInterface?.tacticSignals).toEqual(
      hintById.get(341)?.actionTacticSignals,
    );
    expect(hqInterface?.strategySupport).toEqual([]);
  });

  it("keeps the ETR compatibility and effect semantics of the audited ICE", () => {
    for (const cardId of [
      444,
      464,
      473,
    ]) {
      const hint = hintById.get(cardId);
      expect(hint?.tacticSignals).toContain("corp_ice.end_run");
      expect(hint?.functionSignals).toEqual(
        expect.arrayContaining(["corp_ice.end_run", "ice.etr"]),
      );
      expect(hint?.actionTacticSignals).toEqual(
        expect.arrayContaining([
          "corp.remote_protection",
          "effect:etr",
          "effect_scope:run_path",
          "effect_timing:encounter_resolution",
        ]),
      );
    }
  });

  it("keeps every stored semantic array duplicate-free", () => {
    for (const hint of hints) {
      expect(new Set(hint.tacticSignals ?? []).size, String(hint.cardId)).toBe(
        hint.tacticSignals?.length ?? 0,
      );
      expect(new Set(hint.functionSignals ?? []).size, String(hint.cardId)).toBe(
        hint.functionSignals?.length ?? 0,
      );
      expect(new Set(hint.strategyAnchors ?? []).size, String(hint.cardId)).toBe(
        hint.strategyAnchors?.length ?? 0,
      );
    }
  });
});
