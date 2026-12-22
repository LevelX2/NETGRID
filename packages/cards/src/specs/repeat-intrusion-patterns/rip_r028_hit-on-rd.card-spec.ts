import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1205),
    title: "Hit on R&D",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run on R&D. Access 1 additional card for each Tech Cyberpunk Resource you have in play.\nYou may trash 1 accessed card at no cost for each Solo Cyberpunk Resource you have in play, even if that card could not normally be trashed.",
    localizations: {
      de: {
        title: "Schlag gegen F&E",
        rulesText:
          "Führe einen Run auf F&E durch. Greife für jede deiner Cyberpunk-Ressourcen mit dem Untertyp Tech im Spiel auf eine zusätzliche Karte zu.\nFür jede deiner Cyberpunk-Ressourcen mit dem Untertyp Solo im Spiel darfst du 1 Karte, auf die du zugreifst, kostenlos trashen, selbst wenn sie normalerweise nicht getrasht werden kann.",
      },
      fr: {
        title: "Raid sur la R&D",
        rulesText:
          "Effectuez un piratage contre la R&D. Accédez à une carte supplémentaire par ressource Cyberpunk Tech que vous avez en jeu.\nVous pouvez effacer gratuitement 1 carte à laquelle vous accédez par ressource Cyberpunk Solo que vous avez en jeu, même si cette carte ne peut normalement pas être effacée.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r028--schlag-gegen-fe--hit-on-rd",
        note: "RIP-R028, PDF S. 4. Beim Beginn des tatsächlichen F&E-Zugriffs zählen offene, installierte und kontrollierte Tech-Cyberpunk-Ressourcen. Ein Solo erlaubt einen tatsächlichen Gratis-Trash im selben Zugriff.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "make_rd_run_with_tech_access_and_solo_trash",
        ),
        addressability: ["action", "plan", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "central_server", server: "rd" },
            cyberpunkBreach: { accessSubtype: "tech" },
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r028",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R028",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
