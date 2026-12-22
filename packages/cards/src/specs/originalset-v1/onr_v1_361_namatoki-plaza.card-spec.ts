import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(573),
    title: "Namatoki Plaza",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Rez Namatoki Plaza when installed; install it only if you can pay to rez it and only inside a subsidiary data fort.\n\nThat fort may have an additional agenda or node installed inside. If Namatoki Plaza leaves play and the fort then has too many agendas and nodes, trash one of them.",
    localizations: {
      fr: {
        title: "Place Namatoki",
        rulesText:
          "Rezzez Place Namatoki à l’installation. N’installez cette carte que si vous pouvez payer son coût de rez et uniquement dans un fort de données secondaire.\n\nCe fort peut accueillir un Agenda ou un nœud supplémentaire. Si Place Namatoki quitte le jeu et que le fort contient alors trop d’Agendas et de nœuds, effacez-en un.",
      },
      de: {
        title: "Namatoki Plaza",
        rulesText:
          "Nur in Neben-Datenforts installierbar. Rezze die Karte beim Installieren; du musst ihren Rez bezahlen können.\n\nHier darf 1 Agenda oder 1 Node mehr installiert sein. Verlässt sie installiert das Spiel und ist das Fort dadurch überbelegt, trashe hier 1 Agenda oder 1 Node.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_361_namatoki-plaza",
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
        rezCost: 3,
        trashCost: 1,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    installCapabilities: [
      {
        kind: "rez_on_install",
        installOnlyIfRezAffordable: true,
        visibility: "public",
      },
      {
        kind: "install_only_inside_subsidiary_data_fort",
        visibility: "public",
      },
    ],
    fortCapacityModifiers: [
      {
        kind: "additional_agenda_or_node_slot_inside_fort",
        amount: 1,
        activeWhile: "installed",
        visibility: "public",
      },
    ],
    leavePlayCleanup: [
      {
        kind: "trash_agenda_or_node_if_fort_over_capacity",
        target: "agenda_or_node_inside_same_fort",
        selection: "corp_choice",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "remote_upgrade_support",
      },
      {
        kind: "plan_role",
        role: "build_scoring_remote",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.remote_scoring",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.remote_scoring",
        role: "support_tool",
        roleDetail: "remote_capacity_expansion",
        confidence: "medium",
        rationale:
          "Additional agenda/node capacity supports remote construction, but it is not itself protection.",
      },
      {
        kind: "remote_role",
        role: "remote_capacity",
        threatLevel: "medium",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_361_namatoki-plaza",
      setId: "originalset-v1",
      collectorNumber: "361",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
