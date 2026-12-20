import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(697),
    title: "Made-to-Measure Blueprint",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you score this agenda, choose: Draw 2 cards or install 1 non-agenda card from HQ. Pay the normal installation costs; the installation costs no additional action.",
    localizations: {
      fr: {
        title: "Plan sur mesure",
        rulesText:
          "Lorsque vous marquez cet Agenda, choisissez : piochez 2 cartes, ou installez depuis le HQ 1 carte qui n’est pas un Agenda. Payez les coûts d’installation normaux ; cette installation ne coûte pas d’action supplémentaire.",
      },
      de: {
        title: "Bauplan nach Maß",
        rulesText:
          "Wenn du diese Agenda wertest, wähle: Ziehe 2 Karten oder installiere 1 Nicht-Agenda aus HQ. Bezahle die normalen Installationskosten; die Installation kostet keine zusätzliche Aktion.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "card:mw-c38" },
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-0d690edb-edca-471f-9bce-9e65beecfe47:168def6d7193b91d311054b88d10ed005f1b3413656fc9c3c0cf382e36adc2ea",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["research"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 4,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey("scored_agenda_draw_or_install_hq"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "score_draw_or_install_hq_non_agenda",
      drawCount: 2,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "build_scoring_remote" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c38",
      setId: "maintenance-window",
      collectorNumber: "MW-C38",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
