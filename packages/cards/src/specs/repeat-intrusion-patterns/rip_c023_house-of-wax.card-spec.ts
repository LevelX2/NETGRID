import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1123),
    title: "House of Wax",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ End the run.\n\nWhen Runner encounters House of Wax, you may select a piece of rezzed ice and pay [2]. For the remainder of the encounter, House of Wax has the strength of the selected piece of ice instead of its own.",
    localizations: {
      de: {
        title: "Wachsfigurenkabinett",
        rulesText:
          "→ Beende den Run.\n\nWenn der Runner diesem ICE begegnet, darfst du ein gerezztes ICE wählen und [2] zahlen. Für den Rest der Begegnung hat das Wachsfigurenkabinett die Stärke des gewählten ICE anstelle seiner eigenen.",
      },
      fr: {
        title: "Musée de cire",
        rulesText:
          "→ Mettez fin au piratage.\n\nLorsque le Runner rencontre Musée de cire, vous pouvez choisir une glace rezzée et payer [2]. Jusqu’à la fin de la rencontre, Musée de cire a la force de la glace choisie au lieu de sa propre force.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c023--wachsfigurenkabinett--house-of-wax",
        note: "RIP-C023; Original-PDF S. 3. Der aktuelle, öffentlich bekannte Stärkewert des ausgewählten gerezzten ICE ersetzt den aktuellen Wert des Wachsfigurenkabinetts. Der übernommene Wert wird nicht laufend vom Ziel neu gelesen.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 0 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
    iceEncounter: {
      capabilityKey: capabilityKey(
        "encounter_pay_to_copy_rezzed_ice_current_strength",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "copy_current_rezzed_ice_strength",
      credits: 2,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c023",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C023",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
