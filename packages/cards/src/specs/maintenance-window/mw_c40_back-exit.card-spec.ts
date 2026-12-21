import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(700),
    title: "Back Exit",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Overload: After a successful run on this fort, before the first access, 1 credit: Return 1 of your agendas or nodes from its root to HQ.\n\nMaintenance: 1 action + 2 credits.\n\n(Overload counter: no active abilities.)",
    localizations: {
      fr: {
        title: "Sortie de service",
        rulesText:
          "Surcharge : après un piratage réussi de ce fort, avant le premier accès, 1 crédit : renvoyez dans le HQ 1 de vos Agendas ou nœuds de données depuis la racine de ce fort.\n\nMaintenance : 1 action + 2 crédits.\n\n(Pion Surcharge : aucune capacité active.)",
      },
      de: {
        title: "Hinterausgang",
        rulesText:
          "Überlastung: Nach Runerfolg auf diesem Fort, vor dem ersten Zugriff, 1 Credit: Nimm 1 eigene Agenda oder 1 eigenen Datenknoten aus seinem Inneren nach HQ.\n\nWartung: 1 Aktion + 2 Credits.\n\n(Überlastungsmarker: keine aktiven Fähigkeiten.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-9fe78a1c-3383-45f0-93c0-fafd57970bb5:e51ab26ca9a853df1defe64552d0213c1d4a8f91514de698f5cd6452fe00ceac",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["access_control"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    successfulRunFollowups: [
      {
        capabilityKey: capabilityKey(
          "successful_run_followups_corp_root_to_hq",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_root_to_hq",
        timing: "after_successful_run_before_first_access",
        target: "other_own_agenda_or_node_in_source_root",
        amount: 1,
        costs: [
          { kind: "enter_maintenance", amount: 1 },
          { kind: "credit", amount: 1 },
        ],
        visibility: "hidden_info_barrier",
      },
    ],
    maintenance: {
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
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
      printingId: "maintenance_window_mw-c40",
      setId: "maintenance-window",
      collectorNumber: "MW-C40",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
