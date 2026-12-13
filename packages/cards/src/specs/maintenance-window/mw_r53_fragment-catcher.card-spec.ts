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
      "Your maximum hand size is increased by 2.\n\nOverload: When you would suffer Net or meat damage: Prevent up to 2 damage from that effect.\n\nMaintenance: 1 action + 1 credit.\n\n(Overload counter: no active abilities.)",
    localizations: {
      de: {
        title: "Splitterfänger",
        rulesText:
          "Deine maximale Handgröße ist um 2 erhöht.\n\nÜberlastung: Wenn du Netzwerk- oder Fleischschaden erleiden würdest: Verhindere bis zu 2 Schaden dieses Effekts.\n\nWartung: 1 Aktion + 1 Credit.\n\n(Überlastungsmarker: keine aktiven Fähigkeiten.)",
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
