import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { describe, expect, it } from "vitest";
import { AI_HINTS_BY_CARD } from "./ai-hints";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";

const byId = new Map(
  listPlanningCardsWithFacts()
    .filter(({ facts }) => facts.id >= 1286 && facts.id <= 1315)
    .map((entry) => [entry.facts.id, entry]),
);

function derived(id: number) {
  const entry = byId.get(id);
  if (!entry) throw Error(`missing_rip_test_card:${id}`);
  return deriveCardSpecAiHint(entry);
}

describe("RIP conditional hints from CardSpecs", () => {
  it.each(Array.from({ length: 30 }, (_, index) => 1286 + index))(
    "keeps the derived and runtime hint aligned for %d",
    (id) => {
      const expected = derived(id);
      expect(AI_HINTS_BY_CARD.get(id)?.cardId).toBe(id);
      expect(AI_HINTS_BY_CARD.get(id)?.functionSignals ?? []).toEqual(
        expected.functionSignals ?? [],
      );
      expect(AI_HINTS_BY_CARD.get(id)?.effects ?? []).toEqual(
        expected.effects ?? [],
      );
      expect(AI_HINTS_BY_CARD.get(id)?.conditions ?? []).toEqual(
        expected.conditions ?? [],
      );
    },
  );

  it.each([1286, 1287, 1288, 1289, 1290, 1291])(
    "does not turn conditional negotiation %d into guaranteed credit gain",
    (id) => {
      const hint = derived(id);
      expect(hint.functionSignals).toContain(
        "negotiation.requires_counterparty_acceptance",
      );
      expect(hint.functionSignals).not.toContain("economy.generic");
      for (const effect of hint.effects ?? []) {
        if (effect.kind !== "economy" || effect.resource !== "credits")
          continue;
        expect(effect.target).toMatch(/^accepted_offer\./);
        expect(effect.amountKind).toBe("dynamic");
        expect(effect.amount).toBeUndefined();
      }
    },
  );

  it.each([
    [1306, "rnd", "shunt_access_to_hq"],
    [1307, "hq", "shunt_access_to_rnd"],
  ] as const)(
    "distinguishes attack target and accessed pile for %d",
    (id, scope, target) => {
      const hint = derived(id);
      expect(hint.effects).toContainEqual({
        kind: "access_replacement",
        timing: "after_successful_run",
        scope,
        target,
      });
      expect(
        hint.effects?.some((effect) => effect.kind === "multiaccess"),
      ).toBeFalsy();
    },
  );

  it("does not promise credits or advancement from a die roll", () => {
    expect(derived(1304).effects).toContainEqual(
      expect.objectContaining({
        kind: "economy",
        target: "random_credit_on_runner_draw",
        amountKind: "dynamic",
      }),
    );
    expect(derived(1304).effects).toContainEqual(
      expect.objectContaining({
        kind: "discard",
        target: "random_discard_on_runner_draw_if_tagged",
      }),
    );
    expect(derived(1305).effects).toContainEqual(
      expect.objectContaining({
        kind: "advance",
        target: "random_optional_advance_eligible_installed_card",
        amountKind: "dynamic",
      }),
    );
    expect(derived(1305).functionSignals).toContain(
      "risk.random_source_trash_after_install",
    );
  });

  it("distinguishes ICE replacement, copying, a random bypass, and subroutine prevention", () => {
    const arena = derived(1311);
    expect(arena.effects).toContainEqual(
      expect.objectContaining({ target: "reveal_rd_top_and_replace_if_ice" }),
    );
    const mirror = derived(1312);
    expect(mirror.conditions).toContainEqual({ kind: "requires_rezzed_ice" });
    expect(mirror.effects?.some((effect) => effect.kind === "etr")).toBeFalsy();
    const rifle = derived(1313);
    expect(rifle.effects).toContainEqual(
      expect.objectContaining({
        kind: "damage",
        target: "failed_strength_bound_die_bypass",
        amount: 1,
      }),
    );
    expect(rifle.functionSignals).not.toContain("run.bypass_chosen_ice");
    const inside = derived(1314);
    expect(inside.effects).toContainEqual(
      expect.objectContaining({
        kind: "prevention_replacement",
        resource: "subroutines",
        amount: 1,
        finite: true,
      }),
    );
    expect(
      inside.effects?.some((effect) => effect.kind === "breaker"),
    ).toBeFalsy();
  });

  it("does not mistake protection, licensing, or trace restrictions for a guaranteed gain", () => {
    expect(derived(1293).effects).toContainEqual(
      expect.objectContaining({
        target: "prevent_just_scored_corp_bonus_only",
        timing: "when_scored",
      }),
    );
    expect(derived(1292).functionSignals).toContain(
      "risk.blocks_runner_agenda_win",
    );
    expect(derived(1296).effects).toContainEqual(
      expect.objectContaining({ kind: "hardware_trash_prevention" }),
    );
    expect(derived(1297).effects).toContainEqual(
      expect.objectContaining({
        kind: "resource_trash_prevention",
        target: "prevent_corp_trashing_other_installed_resources",
      }),
    );
    expect(derived(1299).functionSignals).toContain(
      "defense.leaves_first_damage_point_each_turn",
    );
    expect(derived(1315).effects).toContainEqual(
      expect.objectContaining({ kind: "link_penalty", amount: -2 }),
    );
    expect(derived(1315).effects).toContainEqual(
      expect.objectContaining({ target: "cannot_break_trace_subroutines" }),
    );
  });
});
