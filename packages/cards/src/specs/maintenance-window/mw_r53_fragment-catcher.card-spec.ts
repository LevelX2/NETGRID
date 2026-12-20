import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(733),
    title: "Fragment Catcher",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "+2 maximum hand size.\n\nOverload: When you would suffer Net or meat damage, prevent up to 2 of that damage.\n\nMaintenance: 1 action + 1 credit.",
    localizations: {
      fr: {
        title: "Capteur de fragments",
        rulesText:
          "+2 à la taille maximale de votre main.\n\nSurcharge : Lorsque vous devriez subir des dégâts réseau ou physiques, prévenez jusqu’à 2 de ces dégâts.\n\nMaintenance : 1 action + 1 crédit.",
      },
      de: {
        title: "Splitterfänger",
        rulesText:
          "+2 maximale Handgröße.\n\nÜberlastung: Wenn du Netzwerk- oder Fleischschaden erleiden würdest, verhindere bis zu 2 davon.\n\nWartung: 1 Aktion + 1 Credit.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "mw_r53_fragment_catcher" },
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-532faa47-4268-4162-a8f3-1a963c1067a9:0db75f08d619496e6ad8c5a030235375628c0b854d7e5f1edf3c0c9dba8f2867",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 2,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
      maxHandSizeBonus: 2,
    },
    modifiers: [
      {
        kind: "hand_size",
        operation: "increase",
        amount: 2,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey(
          "damage_prevention_sources_maintenance_packet",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["net", "meat"],
        amount: 2,
        amountMode: "up_to",
        additionalCost: { kind: "enter_maintenance", amount: 1 },
        cost: { kind: "credit", amount: 0 },
        priority: 120,
        visibility: "public",
      },
    ],
    maintenance: {
      repair: { actions: 1, credits: 1, timing: "owner_main_outside_run" },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r53",
      setId: "maintenance-window",
      collectorNumber: "MW-R53",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
