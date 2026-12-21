import { cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1312),
    title: "House of Mirrors",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "On encounter, you may choose rezzed ice and pay half its rez cost, rounded down. This ice copies its keywords, subroutines, and strength for the encounter, but no other abilities.",
    localizations: {
      de: {
        title: "Spiegelkabinett",
        rulesText:
          "Bei der Begegnung darfst du ein gerezztes ICE wählen und die Hälfte seiner Rezkosten zahlen. Runde ab. Das Spiegelkabinett übernimmt für diese Begegnung nur dessen Schlüsselwörter, Subroutinen und Stärke.",
      },
      fr: {
        title: "Palais des glaces",
        rulesText:
          "Lors de la rencontre, vous pouvez choisir une glace rezzée et payer la moitié de son coût de rez, arrondie à l’inférieur. Pour cette rencontre, Palais des glaces copie uniquement les mots-clés, les routines et la force de la glace choisie.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c022--spiegelkabinett--house-of-mirrors",
        note: "RIP-C022; kuratierter Spoiler, PDF S. 3, Zeile 2, Spalte 2. Ein öffentliches ICE-Profil je Wahl, keine sonstigen Fähigkeiten des gewählten ICE.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["wall"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 0 },
    },
    corpEncounterProfileCopy: { kind: "copy_current_rezzed_ice_profile_for_half_rez" },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c022",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C022",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
