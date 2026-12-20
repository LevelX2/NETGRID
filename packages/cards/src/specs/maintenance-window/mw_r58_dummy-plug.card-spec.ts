import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1220),
    title: "Dummy Plug",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "2 credits + trash this card: Break 1 unbroken subroutine of the ice you are encountering, ignoring its strength.",
    flavorText: "The ice knew the voice on the line.\nIt was its own.",
    localizations: {
      fr: {
        title: "Fiche leurre",
        rulesText:
          "2 crédits + effacer cette carte : neutralisez 1 routine non neutralisée de la glace que vous rencontrez, en ignorant sa force.",
        flavorText: "La glace connaissait la voix sur la ligne.\nC’était la sienne.",
      },
      de: {
        title: "Blindstecker",
        rulesText:
          "2 Credits + trashe diese Karte: Brich 1 ungebrochene Subroutine des ICE, dem du gerade begegnest, unabhängig von dessen Stärke.",
        flavorText: "Das ICE kannte die Stimme am Draht.\nEs war seine eigene.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-d3d07dbf-8d56-415c-b6a9-d968372f140c:ad15a7ce2167843b79f3e3b3f1c129826577d46e384d4907ba688780b45503b8",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["icebreaker"],
      numeric: {
        installCost: 0,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 0 },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 2 },
        additionalCost: { kind: "trash_source", amount: 1 },
        matches: { kind: "any" },
        strengthRequirement: "ignore",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "safe_probe_run" },
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r58",
      setId: "maintenance-window",
      collectorNumber: "MW-R58",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
