import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const bypass = capabilityKey("roll_to_pass_ice_or_take_core_damage");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1313),
    title: "Rifle",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[2]: If Rifle has at least the strength of the encountered ice, roll: 1–4 pass it; 5–6 suffer 1 brain damage. Lose all credits on Stealth cards when using this ability.\n[3]: +1 strength.",
    capabilityText: [{ capabilityKey: bypass, actionLabel: "Roll to pass the ice, or boost strength" }],
    localizations: {
      de: {
        title: "Gewehr",
        rulesText:
          "[2]: Würfle, falls Gewehr mindestens die Stärke des ICE hat, dem du begegnest. Bei 1 bis 4 passierst du das ICE. Bei 5 oder 6 erleidest du 1 Hirnschaden. In beiden Fällen verlierst du alle Credits auf Karten mit Tarnung.\n[3]: +1 Stärke.",
        capabilityText: [{ capabilityKey: bypass, actionLabel: "Zum Passieren würfeln oder Stärke erhöhen" }],
      },
      fr: {
        title: "Fusil",
        rulesText:
          "[2] : Si la force de Fusil est au moins égale à celle de la glace rencontrée, lancez un dé : sur 1 à 4, franchissez-la ; sur 5 ou 6, subissez 1 dégât cérébral. Lorsque vous utilisez cette capacité, perdez tous les crédits sur les cartes Furtivité.\n[3] : +1 en force.",
        capabilityText: [
          {
            capabilityKey: bypass,
            actionLabel:
              "Lancer le dé pour franchir la glace ou augmenter la force",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r016--gewehr--rifle",
        note: "RIP-R016; kuratierter Spoiler, Runner-PDF S. 2, Zeile 2, Spalte 4. Programm ohne Icebreaker-Untertyp; Passage ist kein Bruch, und nur der Würfelpfad leert Tarnquellen.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["random", "noisy"],
      numeric: {
        installCost: 3,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 3 },
    },
    runnerUtilityLongtail: {
      capabilityKey: bypass,
      addressability: ["plan", "action", "quote", "debug"],
      kind: "strength_bound_die_bypass",
      passCost: 2,
      strengthCost: 3,
      passOnOrBelow: 4,
      failureCoreDamage: 1,
      strengthGain: 1,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r016",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R016",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
