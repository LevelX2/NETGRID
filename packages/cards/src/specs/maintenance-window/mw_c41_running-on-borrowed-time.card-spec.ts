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
      "While this agenda is in your score area:\nAt the start of an encounter with one of your ice with at least 1 strain counter, it gains an additional last subroutine for this encounter:\n-> End the run.\nThe ice must be rezzed and must not be overloaded. Resolve optional encounter abilities before checking these conditions. Each scored copy adds 1 subroutine.\nRepair: 1 action + 1 credit: Remove all strain counters from 1 of your installed ice with at least 1 strain counter.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("repair_ice_strain"),
        actionLabel: "Repair ice",
      },
    ],
    localizations: {
      de: {
        title: "Betrieb auf Verschleiß",
        rulesText:
          "Solange diese Agenda in deinem Punktebereich liegt:\nZu Beginn einer Begegnung mit einem deiner ICE mit mindestens 1 Belastungsmarker erhält es für diese Begegnung eine zusätzliche letzte Subroutine:\n-> Beende den Run.\nDas ICE muss gerezzt sein und darf nicht überlastet sein. Freiwillige Begegnungsfähigkeiten werden vor dieser Prüfung aufgelöst. Mehrere gewertete Exemplare geben je 1 zusätzliche Subroutine.\nReparatur: 1 Aktion + 1 Credit: Entferne alle Belastungsmarker von 1 deiner installierten ICE mit mindestens 1 Belastungsmarker.",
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
      subtypes: [],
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
        kind: "encounter_subroutine",
        activeWhile: "scored",
        sourceZone: "corp_scored_agenda",
        timing: "encounter_start_after_optional_abilities",
        target: "own_rezzed_active_ice",
        counterType: "strain",
        minimumCounters: 1,
        append: "after_all_other",
        expires: "encounter_end",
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
