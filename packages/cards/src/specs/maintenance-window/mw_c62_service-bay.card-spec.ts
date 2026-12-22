import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1229),
    title: "Service Bay",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action: Place 1 ICE from Archives face up on this card as a spare part if there is no spare part here.\nThe spare part is not installed and its abilities are inactive.\nAfter the Runner passes this fort’s last ICE or starts a run here with no ICE, you may install the spare part at this fort’s innermost position at no action cost. Reduce its installation cost by 2 credits (minimum 0 credits). The Runner approaches the new ICE.\nWhen this card ceases to be installed, put its remaining spare part into Archives face up.",
    localizations: {
      fr: {
        title: "Baie de maintenance",
        rulesText:
          "1 action : sans pièce de rechange ici, placez-y 1 glace des Archives face visible comme pièce.\nElle reste non installée et ses capacités sont inactives.\nSi le Runner franchit la dernière glace de ce fort ou y lance un piratage sans glace, vous pouvez alors installer la pièce au plus près de ce fort, sans action, pour 2 crédits de moins (minimum 0). Le Runner approche cette glace.\nSi cette carte cesse d’être installée, mettez sa pièce restante face visible aux Archives.",
      },
      de: {
        title: "Servicebucht",
        rulesText:
          "1 Aktion: Lege 1 ICE aus dem Archiv offen als Ersatzteil auf diese Karte, falls hier kein Ersatzteil liegt.\nDas Ersatzteil ist nicht installiert und seine Fähigkeiten sind inaktiv.\nNachdem der Runner das letzte ICE dieses Forts passiert oder hier einen Run ohne ICE beginnt, darfst du das Ersatzteil ohne Aktion ganz innen an diesem Fort installieren. Senke dabei die Installationskosten um 2 Credits (Minimum 0). Der Runner nähert sich dem neuen ICE.\nWenn diese Karte die Installation verlässt, lege ihr verbliebenes Ersatzteil offen ins Archiv.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-d2fa6135-568a-45cb-b893-944aa8a1f5e6:0888a5097b589eb90e18628c652415d5be833104e92cd844afc3075cf22219e5",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["control_system"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: 4,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    corpIceReserve: {
      capabilityKey: capabilityKey("prepare_archives_ice_reserve"),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      availability: "installed",
      preparation: "action",
      fromZone: "archives",
      target: "ice",
      capacity: 1,
      prepareActions: 1,
      installWindow: "before_successful_run_finalizes_on_this_fort",
      installDiscount: 2,
      onSourceLeave: "return_to_archives_faceup",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "remote_upgrade_reactive_defense" },
      { kind: "strategic_role", role: "defensive_tool" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c62",
      setId: "maintenance-window",
      collectorNumber: "MW-C62",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
