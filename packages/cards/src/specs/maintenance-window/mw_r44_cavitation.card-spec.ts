import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(714),
    title: "Cavitation",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Once per run: Immediately after you pass a piece of rezzed ice with at least 1 subroutine, if you broke all its subroutines during that encounter, you may put 2 wear counters on that ICE.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("strain_fully_broken_passed_ice"),
        actionLabel: "Put 2 wear counters on the just-passed ice",
      },
    ],
    localizations: {
      fr: {
        title: "Cavitation",
        rulesText:
          "Une fois par piratage, immédiatement après avoir franchi une glace rezzée qui a au moins 1 routine, si vous avez neutralisé toutes ses routines pendant cette rencontre, vous pouvez placer 2 marqueurs de tension sur cette glace.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("strain_fully_broken_passed_ice"),
            actionLabel: "Placer 2 marqueurs de tension sur la glace tout juste franchie",
          },
        ],
      },
      de: {
        title: "Kavitation",
        rulesText:
          "Einmal pro Run: Unmittelbar nachdem du ein gerezztes ICE mit mindestens 1 Subroutine passiert und in dieser Begegnung alle seine Subroutinen gebrochen hast, darfst du 2 Verschleißmarker auf dieses ICE legen.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("strain_fully_broken_passed_ice"),
            actionLabel:
              "2 Verschleißmarker auf das gerade passierte ICE legen",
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
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-0a6833f7-cd44-455b-80e6-9b820d6e7ceb:c20bca613293073db504d2deaaaa3b0728d2f4d18a437f768b16c7fbb7e91e4a",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 5,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("strain_fully_broken_passed_ice"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "add_counters_to_fully_broken_passed_ice",
      cost: { kind: "credit", amount: 0 },
      timing: "after_passing_fully_broken_ice",
      target: "that_ice",
      limit: "once_per_run_per_source",
      counterType: "strain",
      amount: 2,
      counterEffect: {
        kind: "ice_strength",
        amountPerCounter: -1,
        minimumStrength: 0,
      },
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "ice_sabotage" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r44",
      setId: "maintenance-window",
      collectorNumber: "MW-R44",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
