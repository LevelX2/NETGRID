import { engineCards } from "@netgrid/cards/engine";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { type CardDefinitionId } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import type { CardAccessEffectImplementation } from "../../ability-engine/definition-types";
import {
  CARD_IMPLEMENTATIONS,
  cardImplementationForDefinitionId,
} from "../../card-implementations/registry";

const DEFAULT_REZ_NODE_IDS = [
  527, 535, 552, 557, 558, 115, 126,
] as const satisfies readonly CardDefinitionId[];

const ANY_REZ_STATE_NODE_IDS = [
  723,
] as const satisfies readonly CardDefinitionId[];

const NON_INSTALLED_NODE_IDS = [
  112, 133,
] as const satisfies readonly CardDefinitionId[];

const VIRUS_TEST_SITE_ID = 560 as const satisfies CardDefinitionId;

// These cards pin the established rez-state cases, not the size of the
// growing access inventory. Every current authored asset is checked below.
const REGRESSION_NODE_ACCESS_IDS = [
  ...DEFAULT_REZ_NODE_IDS,
  ...ANY_REZ_STATE_NODE_IDS,
  VIRUS_TEST_SITE_ID,
  ...NON_INSTALLED_NODE_IDS,
];

const authoredNodeAccessCards = engineCards().filter(
  (card) =>
    card.side === "corp" &&
    card.cardType === "asset" &&
    (card.engine.accessEffects?.length ?? 0) > 0,
);

function accessEffects(
  definitionId: CardDefinitionId,
): readonly CardAccessEffectImplementation[] {
  return cardImplementationForDefinitionId(definitionId)?.accessEffects ?? [];
}

describe("node access rez contract", () => {
  it("keeps the regression assets and covers the complete current authored access inventory", () => {
    const actual = CARD_IMPLEMENTATIONS.filter((implementation) => {
      const definition =
        CARD_DEFINITIONS_BY_ID[implementation.cardDefinitionId];
      return (
        definition?.side === "corp" &&
        definition.type === "asset" &&
        (implementation.accessEffects?.length ?? 0) > 0
      );
    })
      .map((implementation) => implementation.cardDefinitionId)
      .sort((left, right) => left - right);

    expect(new Set(actual).size).toBe(actual.length);
    expect(actual).toEqual(expect.arrayContaining(REGRESSION_NODE_ACCESS_IDS));
    expect(actual).toEqual(
      authoredNodeAccessCards
        .map((card) => card.cardDefinitionId)
        .sort((left, right) => left - right),
    );
  });

  it.each(authoredNodeAccessCards)(
    "preserves the authored access contract of current asset $cardDefinitionId",
    (card) => {
      const authoredEffects = card.engine.accessEffects!;
      const effects = accessEffects(card.cardDefinitionId);
      expect(effects).toHaveLength(authoredEffects.length);

      authoredEffects.forEach((authored, index) => {
        const effect = effects[index]!;
        expect(effect.kind).toBe("on_access");
        expect(effect.visibility).toBe("hidden_info_barrier");
        expect(effect.sourceZones).toEqual(authored.sourceZones);
        expect(effect.sourceZones.length).toBeGreaterThan(0);
        expect(new Set(effect.sourceZones).size).toBe(
          effect.sourceZones.length,
        );
        expect(effect.installedSourceActivation ?? "requires_rezzed").toBe(
          authored.installedSourceActivation ?? "requires_rezzed",
        );
        expect(["requires_rezzed", "unrezzed_only", "any_rez_state"]).toContain(
          effect.installedSourceActivation ?? "requires_rezzed",
        );
        expect(effect.ignoreIfAccessedFrom).toEqual(
          authored.ignoreIfAccessedFrom,
        );
        expect(effect.revealIfAccessedFrom).toEqual(
          authored.revealIfAccessedFrom,
        );
        expect(effect.condition).toEqual(authored.condition);
        expect(effect.cost).toEqual(authored.cost);
        expect(effect.optional).toBe(authored.optional);
        expect(effect.effects).toEqual(authored.effects);
        expect(effect.effects.length).toBeGreaterThan(0);
      });
    },
  );

  it.each(DEFAULT_REZ_NODE_IDS)(
    "requires every installed access effect on %s to use the rezzed default",
    (definitionId) => {
      const installedEffects = accessEffects(definitionId).filter((effect) =>
        effect.sourceZones.includes("installed"),
      );

      expect(installedEffects.length).toBeGreaterThan(0);
      expect(
        installedEffects.every(
          (effect) =>
            (effect.installedSourceActivation ?? "requires_rezzed") ===
            "requires_rezzed",
        ),
      ).toBe(true);
    },
  );

  it.each(ANY_REZ_STATE_NODE_IDS)(
    "allows every installed access effect on %s in either rez state",
    (definitionId) => {
      const installedEffects = accessEffects(definitionId).filter((effect) =>
        effect.sourceZones.includes("installed"),
      );

      expect(installedEffects.length).toBeGreaterThan(0);
      expect(
        installedEffects.every(
          (effect) => effect.installedSourceActivation === "any_rez_state",
        ),
      ).toBe(true);
    },
  );

  it("models Virus Test Site as separate unrezzed, rezzed and hidden-zone effects", () => {
    const effects = accessEffects(VIRUS_TEST_SITE_ID);
    const unrezzed = effects.find(
      (effect) =>
        effect.sourceZones.includes("installed") &&
        effect.installedSourceActivation === "unrezzed_only",
    );
    const rezzed = effects.find(
      (effect) =>
        effect.sourceZones.includes("installed") &&
        (effect.installedSourceActivation ?? "requires_rezzed") ===
          "requires_rezzed",
    );
    const hiddenZones = effects.find(
      (effect) =>
        effect.sourceZones.includes("hq") && effect.sourceZones.includes("rd"),
    );

    expect(unrezzed?.effects).toEqual([
      expect.objectContaining({ kind: "damage", damageType: "net", amount: 1 }),
    ]);
    expect(rezzed?.effects).toEqual([
      expect.objectContaining({
        kind: "damage_from_source_advancement_counters",
        damageType: "net",
        amountPerCounter: 2,
        minimumAmount: 1,
      }),
    ]);
    expect(hiddenZones).toMatchObject({
      sourceZones: ["hq", "rd", "archives"],
      ignoreIfAccessedFrom: ["archives"],
      revealIfAccessedFrom: ["rd"],
    });
  });

  it.each(NON_INSTALLED_NODE_IDS)(
    "keeps %s outside the installed access path",
    (definitionId) => {
      expect(
        accessEffects(definitionId).some((effect) =>
          effect.sourceZones.includes("installed"),
        ),
      ).toBe(false);
    },
  );
});
