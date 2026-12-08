import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import type { CardDefinitionId } from "@netgrid/shared";
import { expect, it } from "vitest";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
import { AI_HINTS_BY_CARD } from "./ai-hints";

function mechanicalEntry(id: CardDefinitionId) {
  const found = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === id,
  );
  if (!found) throw Error(`Missing material exchange fixture: ${id}`);
  const { planningAnnotations: _annotations, ...planning } = structuredClone(
    found.planning,
  );
  return { ...found, planning };
}

it.each([
  [312, "economy.installed_card_sacrifice_credits"],
  [315, "economy.grip_sacrifice_credits"],
] as const)(
  "keeps the actual material-dependent credit function of %s in card and capability hints",
  (id, target) => {
    const entry = mechanicalEntry(id);
    const hint = deriveCardSpecAiHint(entry);
    const effect = {
      kind: "economy",
      scope: "runner",
      timing: "action",
      resource: "credits",
      target,
      amountKind: "dynamic",
      finite: true,
    };
    expect(hint.effects).toContainEqual(effect);
    expect(hint.actionCapabilitySemantics).toContainEqual(
      expect.objectContaining({
        capabilityKey: entry.planning.engine.abilities![0]!.capabilityKey,
        effects: expect.arrayContaining([effect]),
      }),
    );
    expect(AI_HINTS_BY_CARD.get(id)!.effects).toContainEqual(effect);
    expect(hint.functionSignals).toEqual(
      expect.arrayContaining(["economy.burst_credit", "economy.generic"]),
    );
    expect(hint.riskTags).toEqual(
      expect.arrayContaining([
        id === 312 ? "board_tradeoff" : "grip_trash",
        "high_opportunity_cost",
      ]),
    );
    // The printed conversion rate alone certifies no currently available credits.
    expect(
      hint.effects?.find((candidate) => candidate.target === target),
    ).not.toHaveProperty("amount");
  },
);

it.each([312, 315] as const)(
  "does not manufacture material income for a zero rate or a removed function on %s",
  (id) => {
    const entry = mechanicalEntry(id);
    const ability = entry.planning.engine.abilities![0]!;
    const effect = ability.effects![0]!;
    Object.assign(effect, { gainPerTrashed: 0 });
    expect(
      deriveCardSpecAiHint(entry).effects?.some(
        (candidate) => candidate.kind === "economy",
      ),
    ).not.toBe(true);
    Object.assign(ability, { effects: [] });
    expect(deriveCardSpecAiHint(entry).effects).toBeUndefined();
  },
);

it.each([312, 315] as const)(
  "keeps a different conversion rate conditional on actual material for %s",
  (id) => {
    const entry = mechanicalEntry(id);
    Object.assign(entry.planning.engine.abilities![0]!.effects![0]!, {
      gainPerTrashed: 7,
    });
    const hint = deriveCardSpecAiHint(entry);
    const economy = hint.effects?.filter(
      (candidate) => candidate.kind === "economy",
    );
    expect(economy).toHaveLength(1);
    expect(economy![0]).toMatchObject({
      amountKind: "dynamic",
      resource: "credits",
    });
    expect(economy![0]).not.toHaveProperty("amount");
  },
);
