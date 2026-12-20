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
      "Limit 1 per fort.\nEach run, the Runner accesses at most 1 stored card, agenda or node here. The only installed upgrade the Runner can access here is One at a Time. Both limits last until the end of the run, even if this card is trashed.",
    localizations: {
      fr: {
        title: "Une à la fois",
        rulesText:
          "Limite de 1 par fort.\nÀ chaque piratage, le Runner accède ici à 1 carte au plus parmi les cartes stockées, Agendas et Nodes. La seule Extension installée à laquelle il peut accéder ici est Une à la fois. Les deux limites durent jusqu’à la fin du piratage, même si cette carte est effacée.",
      },
      de: {
        title: "Einzelabfertigung",
        rulesText:
          "Nur 1 Exemplar pro Fort.\nPro Run greift der Runner hier auf höchstens 1 gespeicherte Karte, Agenda oder Datenknoten zu. Von den hier installierten Upgrades ist nur Einzelabfertigung zugänglich. Beide Grenzen gelten auch nach dem Trashen bis zum Runende.",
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
        rezCost: 3,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [{ kind: "one_per_fort", visibility: "public" }],
    successfulRunFollowups: [
      {
        capabilityKey: capabilityKey("successful_run_stored_access_limit"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_stored_access_limit",
        timing: "after_successful_run_before_first_access",
        target: "fort_contents",
        maximum: 1,
        upgradeAccess: "source_only",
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
