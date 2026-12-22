import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(127),
    title: "Pavit Bharat",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install Pavit Bharat only in a subsidiary data fort. Rez it only when the Runner has passed the last piece of ice on this fort.\n\nWhen you rez Pavit Bharat, return all cards installed in this fort to HQ. Install the same number of cards from HQ in this fort.",
    localizations: {
      fr: {
        title: "Pavit Bharat",
        rulesText:
          "N’installez Pavit Bharat que dans un fort de données secondaire.\n\nLorsque vous rezzez Pavit Bharat, désinstallez toutes les cartes installées dans ce fort et placez-les dans le HQ. Installez dans ce fort un nombre égal de cartes du HQ.\n\nNe rezzez Pavit Bharat que lorsque le Runner a passé la dernière glace de ce fort.",
      },
      de: {
        title: "Pavit Bharat",
        rulesText:
          "Installiere Pavit Bharat nur in einem Neben-Datenfort. Rezze ihn nur, wenn der Runner das letzte ICE an diesem Datenfort passiert.\n\nWenn du Pavit Bharat rezzst, nimm alle in diesem Datenfort installierten Karten ins HQ. Installiere gleich viele Karten aus dem HQ in diesem Datenfort.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_069_pavit-bharat",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["sysop"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 0,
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
        kind: "install_only_inside_subsidiary_data_fort",
        visibility: "public",
      },
    ],
    lifecycle: {
      on_rez: [
        {
          kind: "replace_source_fort_cards_from_hq",
          include: "root",
          installCost: "free",
          rezTiming: "after_runner_passed_last_ice_on_source_fort",
          visibility: "hidden_info_barrier",
        },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_scoring_remote",
      },
      {
        kind: "strategic_role",
        role: "defensive_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.remote_scoring",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.remote_scoring",
        role: "defensive_tool",
        roleDetail: "remote_content_swap_defense",
        evidenceProfile: "remote_content_swap_defense",
        confidence: "medium",
        rationale:
          "Can swap remote contents after the last ICE and defend agenda/trap remotes; hidden info remains controller-only.",
      },
      {
        kind: "target_preference",
        purpose: "replace_installed_fort_cards_from_hq",
        preferences: [
          "best_cards_for_current_plan",
          "protects_agenda_remote",
          "advanceable_ambush_with_access_payoff",
        ],
        avoid: ["next_turn_required_card"],
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "low",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_069_pavit-bharat",
      setId: "proteus",
      collectorNumber: "P069",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
