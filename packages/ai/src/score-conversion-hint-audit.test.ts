import { describe, expect, it } from "vitest";
import type { CardDefinitionId } from "@netgrid/shared";
import generatedArtifact from "../../../data/ai/card-spec-ai-hints-generated.json";

type ActiveHint = (typeof generatedArtifact.cards)[number]["hint"];

const hintsByCard = new Map(
  generatedArtifact.cards.map((record) => [record.cardId, record.hint]),
);

const DIRECT_PLACEMENT_CARDS = [
  504,
  512,
  516,
  517,
  524,
] as const;

const TRANSFER_CARDS = [
  503,
  559,
] as const;

const IMMEDIATE_ACTION_CAPACITY_CARDS = [
  [509, { class: "immediate_gain", timing: "immediate", amount: 2, sourceResource: "source_card", bankable: false }],
  [546, { class: "finite_bank", timing: "immediate", amount: 1, sourceResource: "advancement_counter", bankable: true }],
  [404, { class: "finite_bank", timing: "scored_activated", amount: 1, sourceResource: "counter", bankable: true }],
] as const;

const FUTURE_ACTION_CAPACITY_CARDS = [
  [430, "action.corp_recurring_extra_action"],
  [543, "action.corp_repeatable_extra_action"],
  [547, "action.corp_repeatable_extra_action"],
] as const;

const OVERADVANCE_TARGETS = [
  426,
  65,
  66,
] as const;

describe("Corp score-conversion hint audit", () => {
  it.each(DIRECT_PLACEMENT_CARDS)(
    "%s exposes placement and score-window strategy signals",
    (cardId) => {
      const hint = requiredHint(cardId);
      expect(hint.requiredMechanics).toContain(
        "distribute_advancement_counters",
      );
      expect(strategyIds(hint)).toContain("corp.fast_advance");
    },
  );

  it.each(TRANSFER_CARDS)(
    "%s exposes transfer and score-window strategy signals",
    (cardId) => {
      const hint = requiredHint(cardId);
      expect(hint.requiredMechanics).toContain("move_advancement_counters");
      expect(strategyIds(hint)).toContain("corp.fast_advance");
    },
  );

  it.each(IMMEDIATE_ACTION_CAPACITY_CARDS)(
    "%s exposes immediate action-capacity semantics",
    (cardId, expected) => {
      const hint = requiredHint(cardId);
      expect(hint.actionCapacityProfiles).toContainEqual(
        expect.objectContaining({ recipient: "corp", ...expected }),
      );
      if (cardId === 509) {
        expect(hint.planRoles).not.toContain("recover_economy");
        expect(strategyIds(hint)).toContain("corp.fast_advance");
      }
    },
  );

  it.each(FUTURE_ACTION_CAPACITY_CARDS)(
    "%s keeps future action capacity distinct from immediate score conversion",
    (cardId) => {
      const hint = requiredHint(cardId);
      expect(hint.actionCapacityProfiles).toContainEqual(
        expect.objectContaining({
          class: "recurring_gain",
          timing: "start_of_turn",
          repeatable: true,
        }),
      );
    },
  );

  it.each(OVERADVANCE_TARGETS)(
    "%s exposes a concrete overadvance payoff",
    (cardId) => {
      expect(strategyIds(requiredHint(cardId))).toContain(
        "corp.overadvance_value",
      );
    },
  );

  it("keeps Vapor Ops both economy- and agenda-support visible", () => {
    const hint = requiredHint(559);
    expect(hint.planRoles).toEqual(
      expect.arrayContaining([
        "remote_asset_economy",
        "remote_asset_agenda_support",
      ]),
    );
    expect(hint.requiredMechanics).toContain("move_advancement_counters");
  });

  it("binds Team Restructuring to distributed advancement evidence", () => {
    const hint = requiredHint(517);
    expect(hint.strategySupportPairs).toContainEqual(
      expect.objectContaining({
        strategyId: "corp.fast_advance",
        roleDetail: "distributed_advance_counter_support",
        evidence: [
          "advance.counter_manipulation",
          "score.fast_advance_support",
        ],
      }),
    );
  });

  it("classifies Chicago Branch as score acceleration, never asset economy", () => {
    const hint = requiredHint(524);
    expect(hint.remoteRole?.kind).toBe("score_acceleration");
    expect(hint.remoteRole?.kind).not.toBe("asset_economy");
    expect(hint.strategySupportPairs).toContainEqual(
      expect.objectContaining({
        strategyId: "corp.fast_advance",
        roleDetail: "advancement_enabler",
      }),
    );
  });
});

function requiredHint(cardId: CardDefinitionId): ActiveHint {
  const hint = hintsByCard.get(cardId);
  expect(hint, `missing active AI hint for ${cardId}`).toBeDefined();
  return hint!;
}

function strategyIds(hint: ActiveHint): string[] {
  return (hint.strategySupportPairs ?? []).map((pair) => pair.strategyId);
}
