import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1253),
    title: "Exchange Depot",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action if empty: Store 1 ICE from HQ here face up as a spare part (uninstalled, inactive).\nAt the start of your turn, you may install a part stored here before this turn as outermost ICE at an existing fort you control. Spend no action and pay 2 credits less (minimum 0 credits).\nIf this card ceases to be installed, put its part in Archives face up.",
    localizations: {
      fr: {
        title: "Dépôt d’échange",
        rulesText:
          "1 action, si cette carte est vide : Stockez-y 1 glace du HQ, face visible, comme pièce de rechange (non installée et inactive).\nAu début de votre tour, vous pouvez installer une pièce stockée ici avant ce tour comme glace la plus externe d’un fort existant que vous contrôlez. Ne dépensez aucune action et payez 2 crédits de moins (minimum 0).\nSi cette carte quitte le jeu, placez sa pièce de rechange face visible dans les Archives.",
      },
      de: {
        title: "Austauschlager",
        rulesText:
          "1 Aktion, falls leer: Lege 1 ICE aus HQ offen als Ersatzteil hierher (nicht installiert, inaktiv).\nZu Beginn deines Zuges darfst du ein vor diesem Zug hier gelagertes Teil ohne Aktion ganz außen an einem bestehenden eigenen Fort installieren. Zahle 2 Credits weniger (mind. 0).\nBei Verlassen der Installation kommt das Teil offen ins Archiv.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [{ source: "card_text", reference: "mw_c76_exchange_depot" }],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    corpIceReserve: {
      capabilityKey: capabilityKey("prepare_hq_ice_reserve"),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      availability: "installed",
      preparation: "action",
      fromZone: "hq",
      target: "ice",
      capacity: 1,
      prepareActions: 1,
      installWindow: "start_of_owner_turn",
      installDiscount: 2,
      onSourceLeave: "return_to_archives_faceup",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "strategic_role", role: "defensive_tool" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c76",
      setId: "maintenance-window",
      collectorNumber: "MW-C76",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
