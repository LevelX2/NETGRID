import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(676),
    title: "Crash Cart",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "2 credits: Prevent 1 Net damage.\n\nOverload: During your run, 1 credit: Prevent up to 3 Net or meat damage.\n\nMaintenance: 1 action + 2 credits.\n\n(Overload counter: no active abilities.)",
    localizations: {
      fr: {
        title: "Chariot de réanimation",
        rulesText:
          "2 crédits : Prévenez 1 dégât réseau.\n\nSurcharge : Pendant votre piratage, 1 crédit : Prévenez jusqu’à 3 dégâts réseau ou physiques.\n\nMaintenance : 1 action + 2 crédits.\n\n(Pion Surcharge : aucune capacité active.)",
      },
      de: {
        title: "Notfallwagen",
        rulesText:
          "2 Credits: Verhindere 1 Netzwerkschaden.\n\nÜberlastung: Während deines Runs, 1 Credit: Verhindere bis zu 3 Netzwerk- oder Fleischschaden.\n\nWartung: 1 Aktion + 2 Credits.\n\n(Überlastungsmarker: keine aktiven Fähigkeiten.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r13",
        note: "Revision 7221c5f1-bc06-4089-b71c-329e55ad18d6",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r13:fe19ac18fc7e37746a59d7587c8fc1d630b206de4f4a986a12d14106741d065a",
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
      strength: {
        kind: "not_applicable",
      },
    },
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey("damage_prevention_sources_net_credit"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["net"],
        amount: 1,
        cost: {
          kind: "credit",
          amount: 2,
        },
        priority: 120,
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey(
          "damage_prevention_sources_maintenance_packet",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["net", "meat"],
        amount: 3,
        amountMode: "up_to",
        activeOnlyDuring: "own_run",
        additionalCost: {
          kind: "enter_maintenance",
          amount: 1,
        },
        cost: {
          kind: "credit",
          amount: 1,
        },
        priority: 120,
        visibility: "public",
      },
    ],
    maintenance: {
      repair: {
        actions: 1,
        credits: 2,
        timing: "owner_main_outside_run",
      },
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
      printingId: "maintenance_window_mw-r13",
      setId: "maintenance-window",
      collectorNumber: "MW-R13",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
