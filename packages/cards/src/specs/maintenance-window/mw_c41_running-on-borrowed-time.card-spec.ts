import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(702),
    title: "Running on Borrowed Time",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "For each copy in the Corp’s score area, each active rezzed ice you control with at least 1 wear counter gains a final subroutine:\n→ End the run.\nRepair: 1 action + 1 credit: Choose 1 worn piece of ice and remove all its wear counters.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("repair_ice_strain"),
        actionLabel: "Repair ice",
      },
    ],
    localizations: {
      fr: {
        title: "En sursis",
        rulesText:
          "Pour chaque exemplaire de cet Agenda dans la zone de score de la Corpo, chaque glace active et rezzée que vous contrôlez et qui porte au moins 1 marqueur de tension gagne la routine finale suivante :\n→ Mettez fin au piratage.\nRéparation : 1 action + 1 crédit : choisissez 1 glace portant au moins un marqueur de tension et retirez-lui tous ses marqueurs de tension.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("repair_ice_strain"),
            actionLabel: "Réparer une glace",
          },
        ],
      },
      de: {
        title: "Betrieb auf Verschleiß",
        rulesText:
          "Pro Kopie im Punktebereich der Korp erhält jedes eigene aktive, gerezzte ICE mit Verschleiß eine zusätzliche letzte Subroutine:\n→ Beende den Run.\nReparatur: 1 Aktion + 1 Credit: Wähle 1 verschlissenes ICE und entferne alle seine Verschleißmarker.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("repair_ice_strain"),
            actionLabel: "ICE reparieren",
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
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-a66a2c0d-4209-4f0e-9004-d073c6c26ad8:02c995a27f2db6fbefeb4e9e30919ff9a5c874da08232d4a40064645f855aeca",
      },
      {
        source: "project_ruling",
        reference: "docs/architecture/card-rules/ice-strain.md",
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
        advancementRequirement: 5,
        agendaPoints: 3,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "conditional_subroutine",
        activeWhile: "scored",
        sourceZone: "corp_scored_agenda",
        target: "own_rezzed_active_ice",
        counterType: "strain",
        minimumCounters: 1,
        append: "after_all_other",
        subroutine: { kind: "end_the_run" },
        visibility: "public",
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey("repair_ice_strain"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 1 },
        ],
        effects: [
          {
            kind: "remove_all_counters_from_own_ice",
            counterType: "strain",
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c41",
      setId: "maintenance-window",
      collectorNumber: "MW-C41",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
