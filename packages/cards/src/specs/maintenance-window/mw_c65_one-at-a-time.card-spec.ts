import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1234),
    title: "One at a Time",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install this card only in HQ or R&D.\nAfter a successful run on this fort, before the first access, you may trash this card as a cost to limit accesses to cards stored in this fort to at most 1 for this run. Accesses to cards in this fort's root are unaffected.",
    localizations: {
      de: {
        title: "Einzelabfertigung",
        rulesText:
          "Installiere diese Karte nur in HQ oder F&E.\nNach einem erfolgreichen Run auf dieses Fort darfst du vor dem ersten Zugriff diese Karte als Kosten trashen, um die Zugriffe auf dort gespeicherte Karten für diesen Run auf höchstens 1 zu begrenzen. Zugriffe auf Karten in der Wurzel dieses Forts bleiben unberührt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-607ef238-c48a-4f36-bc1e-918f8409b763:2a8b1b1312a8fc40143df49bf3ea6760e3f578110e594b9feab1d84ff4636650",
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
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [
      { kind: "install_only_in_hq_or_rd", visibility: "public" },
    ],
    successfulRunFollowups: [
      {
        capabilityKey: capabilityKey("successful_run_stored_access_limit"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_stored_access_limit",
        timing: "after_successful_run_before_first_access",
        target: "stored_cards_in_source_fort",
        maximum: 1,
        cost: { kind: "trash_source" },
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c65",
      setId: "maintenance-window",
      collectorNumber: "MW-C65",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
