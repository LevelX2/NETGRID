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
      "Overload: After a successful run on this fort, before the first access, 1 credit: Return 1 other agenda or node of yours from the root of this fort to HQ.\n\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    localizations: {
      de: {
        title: "Hinterausgang",
        rulesText:
          "Überlastung: Nach einem erfolgreichen Run auf diesem Fort, vor dem ersten Zugriff, 1 Credit: Nimm 1 andere eigene Agenda oder 1 anderen eigenen Node aus dem Inneren dieses Forts nach HQ zurück.\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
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
      subtypes: [],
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
