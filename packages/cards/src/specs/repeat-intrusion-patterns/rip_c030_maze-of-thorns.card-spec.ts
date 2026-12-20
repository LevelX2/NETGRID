import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1130),
    title: "Maze of Thorns",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ For the remainder of the run, Runner takes 1 Net damage for each subroutine encountered that isn't broken.",
    localizations: {
      de: {
        title: "Dornenlabyrinth",
        rulesText:
          "→ Für den Rest des Runs erleidet der Runner für jede Subroutine, der er begegnet und die nicht gebrochen wird, 1 Netzwerkschaden.",
      },
      fr: {
        title: "Dédale d’épines",
        rulesText:
          "→ Jusqu’à la fin du piratage, le Runner subit 1 dégât réseau pour chaque routine rencontrée qu’il ne neutralise pas.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c030--dornenlabyrinth--maze-of-thorns",
        note: "RIP-C030; Original-PDF S. 4. Die ausgelöste Subroutine selbst zählt erst für bereits aktive frühere Exemplare. Jede spätere aufzulösende ungebrochene Subroutine erzeugt ein eigenes verhinderbares Paket.",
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
      strength: { kind: "fixed", value: 2 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_run_unbroken_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "run_duration_damage_per_unbroken_subroutine",
        amount: 1,
        damageType: "net",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c030",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C030",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
