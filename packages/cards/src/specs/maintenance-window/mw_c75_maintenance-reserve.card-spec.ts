import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1252),
    title: "Maintenance Reserve",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Advanceable before and after rez.\nWhen paying for normal maintenance, you may spend 1 advancement counter here (1 total across all copies per action). If you do, pay 2 credits less (minimum 0 credits) and you may draw 1 card after maintenance.",
    localizations: {
      fr: {
        title: "Réserve de maintenance",
        rulesText:
          "Peut être avancée avant et après le rez.\nLorsque vous payez une Maintenance normale, vous pouvez dépenser 1 pion Avancement de cette carte (1 au total par action, tous exemplaires confondus). Si vous le faites, payez 2 crédits de moins (minimum 0) et vous pouvez piocher 1 carte après la Maintenance.",
      },
      de: {
        title: "Wartungsrücklage",
        rulesText:
          "Vor und nach dem Rezzen entwickelbar.\nBei normaler Wartung darfst du hier 1 Entwicklungsmarker ausgeben (insgesamt 1 pro Wartung über alle Kopien). Dann zahlst du 2 Credits weniger (Minimum 0) und darfst nach der Wartung 1 Karte ziehen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "mw_c75_maintenance_reserve" },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    advanceable: { while: "installed_before_and_after_rez" },
    corpMaintenance: {
      capabilityKey: capabilityKey("spend_advancement_for_normal_maintenance"),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      kind: "spend_advancement_for_normal_maintenance",
      discount: 2,
      draw: 1,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "strategic_role", role: "defensive_tool" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c75",
      setId: "maintenance-window",
      collectorNumber: "MW-C75",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
