import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(698),
    title: "The Walls Have Ears",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After a successful run on Archives, before the first access, you may forgo all accesses for that run. Instead, privately look at all cards currently stored in HQ and gain 2 credits.",
    flavorText: "Head office kept talking.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("replace_archives_access_with_hq_look"),
        actionLabel: "Forgo all accesses and look at HQ",
      },
    ],
    localizations: {
      fr: {
        title: "Les murs ont des oreilles",
        rulesText:
          "Après un piratage réussi des Archives, avant le premier accès, vous pouvez renoncer à tous les accès de ce piratage. À la place, regardez en privé toutes les cartes actuellement stockées dans le HQ et gagnez 2 crédits.",
        flavorText: "Au siège, on parlait toujours.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("replace_archives_access_with_hq_look"),
            actionLabel: "Renoncer à tous les accès et regarder HQ",
          },
        ],
      },
      de: {
        title: "Die Wände haben Ohren",
        rulesText:
          "Nach einem erfolgreichen Run auf das Archiv, vor dem ersten Zugriff, darfst du auf sämtliche Zugriffe dieses Runs verzichten. Sieh dir stattdessen privat alle aktuellen Karten in HQ an und erhalte 2 Credits.",
        flavorText: "Die Zentrale sprach weiter.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "replace_archives_access_with_hq_look",
            ),
            actionLabel: "Auf alle Zugriffe verzichten und HQ ansehen",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-2c1b1c1e-30b7-4f7a-9904-9807f0a90013:6994036c7d023519f10bed82ae8beae9a95e5b375c434c8e1ad5e668834f0a97",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 4,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("replace_archives_access_with_hq_look"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "access_start",
        costs: [],
        condition: {
          kind: "current_run_server",
          server: "archives",
          serverBasis: "successful_run",
        },
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 2,
            visibility: "public",
          },
          {
            kind: "private_look",
            zone: "hq",
            count: "all",
            insteadOfAccess: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "information" },
      { kind: "plan_role", role: "run_pressure" },
      { kind: "strategic_role", role: "information_tool" },
      {
        kind: "line_support",
        lineKey: "runner.hq_pressure",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r38",
      setId: "maintenance-window",
      collectorNumber: "MW-R38",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
