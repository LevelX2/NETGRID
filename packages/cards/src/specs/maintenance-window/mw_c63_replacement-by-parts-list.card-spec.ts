import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1230),
    title: "Replacement by Parts List",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose 1 rezzed upgrade you control with at least 1 subtype. Search R&D for up to 1 differently named upgrade sharing at least 1 subtype that you can legally install and pay for as a replacement in that fort. If you find one, reveal it, trash the chosen upgrade, and install the replacement in the same fort without spending an additional action; pay normal installation costs and any mandatory rez costs. The fort remains in existence during the exchange, even if the old upgrade was its last card. Shuffle R&D.",
    localizations: {
      fr: {
        title: "Remplacement sur nomenclature",
        rulesText:
          "Choisissez 1 de vos Extensions rezzées ayant au moins 1 sous-type. Cherchez dans la R&D jusqu’à 1 Extension de nom différent, avec au moins 1 sous-type commun, que vous pouvez légalement installer et payer à sa place. Si vous en trouvez une, révélez-la, effacez l’ancienne et installez la nouvelle dans ce fort sans autre action. Payez l’installation et tout rez obligatoire. Même vide, le fort subsiste durant l’échange. Mélangez la R&D.",
      },
      de: {
        title: "Ersatz laut Stückliste",
        rulesText:
          "Wähle 1 eigenes gerezztes Upgrade mit mindestens 1 Subtyp. Durchsuche F&E nach bis zu 1 andersnamigen Upgrade mit mindestens 1 gemeinsamen Subtyp, das du als Ersatz an dessen Fort legal installieren und bezahlen kannst. Falls du eines findest, zeige es vor, trashe das gewählte Upgrade und installiere den Ersatz am selben Fort ohne zusätzliche Aktion; zahle normale Installations- und gegebenenfalls Pflicht-Rezkosten. Das Fort bleibt während des Austauschs bestehen, auch wenn der Vorgänger seine letzte Karte war. Mische F&E.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-38f0111f-c8a5-4783-bb24-8c2763354c58:5481c767b8fe3a527498be4fe062ae0b049dc6ee00f7f4a7c294da53d0b23fea",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey("exchange_rezzed_upgrade_from_rd"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "exchange_rezzed_upgrade_from_rd",
      visibility: "hidden_info_barrier",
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
      printingId: "maintenance_window_mw-c63",
      setId: "maintenance-window",
      collectorNumber: "MW-C63",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
