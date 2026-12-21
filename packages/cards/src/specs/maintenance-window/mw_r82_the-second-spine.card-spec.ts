import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1326),
    title: "The Second Spine",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("turn_start_install_and_overload"),
        actionLabel: "Install from hand at the start of your turn",
      },
    ],
    rulesText:
      "At the start of your turn, you may install a program or piece of hardware from your hand without spending an action. Pay its normal install cost.\n\nOverload: Immediately after that installation, gain 1 additional action.\n\nMaintenance: 1 action + 2 credits.",
    localizations: {
      fr: {
        title: "La Seconde Épine",
        rulesText:
          "Au début de votre tour, vous pouvez installer un programme ou une carte de matériel de votre main sans dépenser d’action. Payez son coût d’installation normal.\n\nSurcharge : Immédiatement après cette installation, gagnez 1 action supplémentaire.\n\nMaintenance : 1 action + 2 crédits.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("turn_start_install_and_overload"),
            actionLabel: "Installer depuis votre main au début de votre tour",
          },
        ],
      },
      de: {
        title: "Die zweite Wirbelsäule",
        capabilityText: [
          {
            capabilityKey: capabilityKey("turn_start_install_and_overload"),
            actionLabel: "Zu Zugbeginn aus der Hand installieren",
          },
        ],
        rulesText:
          "Zu Beginn deines Zuges darfst du ein Programm oder eine Hardwarekarte aus deiner Hand installieren, ohne eine Aktion auszugeben. Bezahle die üblichen Installationskosten.\n\nÜberlastung: Unmittelbar nach dieser Installation erhältst du 1 zusätzliche Aktion.\n\nWartung: 1 Aktion + 2 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "card:mw-r82" },
      {
        source: "project_ruling",
        reference:
          "docs/set-design/sets/maintenance-window/cost-curve-draft.md#die-zweite-wirbelsäule--hardware-cybernetik--installation-8--einzigartig@847233424b09f75f301362ba7086cfe38c5f5eaf",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["cybernetics"],
      numeric: {
        installCost: 8,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "runner" },
    maintenance: {
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
    },
    uniqueDirectLongtail: {
      kind: "runner_start_grip_install_then_overload",
      capabilityKey: capabilityKey("turn_start_install_and_overload"),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      extraActions: 1,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "build_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r82",
      setId: "maintenance-window",
      collectorNumber: "MW-R82",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
