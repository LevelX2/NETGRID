import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1311),
    title: "Arena",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ End the run.\nWhen Runner encounters Arena, reveal the top card of R&D. If it is ice, trash Arena and replace it with that ice, already rezzed at no cost. Otherwise, leave the card face up on top of R&D.",
    localizations: {
      de: {
        title: "Arena",
        rulesText:
          "→ Beende den Run.\nDecke bei der Begegnung die oberste Karte von F&E auf. Ist es ein ICE, trashe Arena, ersetze sie durch dieses ICE und rezze es kostenlos. Andernfalls bleibt die Karte offen oben auf F&E.",
      },
      fr: {
        title: "Arène",
        rulesText:
          "→ Mettez fin au piratage.\nLorsque le Runner rencontre Arène, révélez la première carte de la R&D. Si c’est une glace, effacez Arène et remplacez-la par cette glace, rezzée gratuitement. Sinon, laissez la carte face visible au sommet de la R&D.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c012--arena",
        note: "RIP-C012, kuratierter Spoiler; Original-PDF S. 2, Zeile 1, Spalte 4. Ersatz am selben belegten ICE-Platz ohne Installation- oder Rez-Credits.",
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
        rezCost: 4,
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
    corpEncounterRdExchange: { kind: "reveal_top_and_replace_installed_source_with_rezzed_ice" },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c012",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C012",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
