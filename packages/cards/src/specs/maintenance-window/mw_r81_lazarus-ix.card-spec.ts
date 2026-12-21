import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1325),
    title: "Lazarus IX",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "+4 MU.\n\nWhen you install Lazarus IX, put 3 emergency power counters on it.\n\nRemove 1 emergency power counter: Prevent one of your installed programs or pieces of hardware from being trashed during a run. End the run.",
    flavorText: "“You get to die three times.”",
    localizations: {
      fr: {
        title: "Lazarus IX",
        rulesText:
          "+4 MU.\n\nLorsque vous installez « Lazarus IX », placez-y 3 pions Alimentation de secours.\n\nRetirez 1 pion Alimentation de secours : Prévenez l’effacement d’un de vos programmes ou d’une de vos cartes de matériel installés pendant un piratage. Mettez fin au piratage.",
        flavorText: "« Vous avez droit à trois morts. »",
      },
      de: {
        title: "Lazarus IX",
        rulesText:
          "+4 MU.\n\nLege bei der Installation 3 Notstrommarker auf Lazarus IX.\n\nEntferne 1 Notstrommarker: Verhindere während eines Runs das Trashen eines deiner installierten Programme oder einer deiner installierten Hardwarekarten. Beende den Run.",
        flavorText: "„Dreimal darfst du sterben.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "card:mw-r81" },
      {
        source: "project_ruling",
        reference:
          "docs/set-design/sets/maintenance-window/cost-curve-draft.md#lazarus-ix--hardware-deck--installation-11@847233424b09f75f301362ba7086cfe38c5f5eaf",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["deck"],
      numeric: {
        installCost: 11,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
      memoryLimitBonus: 4,
    },
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 4,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    lifecycle: {
      on_install: [
        {
          kind: "add_counters_to_source",
          counterType: "emergency_power",
          amount: 3,
          visibility: "public",
        },
      ],
    },
    trashPreventionSources: [
      {
        capabilityKey: capabilityKey("prevent_trash_emergency_power"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "prevent_installed_card_trash",
        protectsCardTypes: ["program", "hardware"],
        activeOnlyDuring: "own_run",
        endRunOnPrevent: true,
        mode: "one_card",
        cost: {
          kind: "remove_source_counter",
          counterType: "emergency_power",
          amount: 1,
        },
        priority: 118,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "protect_rig" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r81",
      setId: "maintenance-window",
      collectorNumber: "MW-R81",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
