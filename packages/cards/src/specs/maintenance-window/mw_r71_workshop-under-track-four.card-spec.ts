import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1242),
    title: "Workshop Under Track Four",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action: Set aside 1 piece of hardware from your heap face up on this resource as a spare part (limit 1).\nAt the start of your turn, you may install the spare part without spending an additional action. Reduce its installation cost by 2 credits, to a minimum of 0 credits.\nWhen this resource ceases to be installed, put its spare part into your heap.",
    localizations: {
      fr: {
        title: "Atelier sous la voie quatre",
        rulesText:
          "1 action : Mettez de côté 1 carte de matériel de votre tas, face visible, sur cette ressource comme pièce de rechange (limite : 1).\nAu début de votre tour, vous pouvez installer cette pièce sans dépenser d’action supplémentaire. Réduisez son coût d’installation de 2 crédits, sans descendre sous 0.\nLorsque cette ressource cesse d’être installée, placez sa pièce de rechange dans votre tas.",
      },
      de: {
        title: "Werkstatt unter Gleis vier",
        rulesText:
          "1 Aktion: Lege 1 Hardwarekarte aus deiner Ablage offen als Ersatzteil auf diese Karte (max. 1).\nZu Beginn deines Zuges darfst du das Ersatzteil ohne zusätzliche Aktion installieren. Senke dabei seine Installationskosten um 2 Credits, mindestens auf 0.\nWenn diese Ressource die Installation verlässt, lege ihr Ersatzteil in deine Ablage.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-b5db7e17-7d74-4d4b-a80a-4fb41a4fb14b:b7bebc924e481353efcb0d0e6dc8c7e33d9e52c8a5f9d3efb282cff28d5c7213",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerReserveTrade: {
      capabilityKey: capabilityKey("prepare_next_turn_reserve_trade"),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      timing: "owner_main_outside_run",
      fromZone: "heap",
      target: ["hardware"],
      capacity: 1,
      actions: 1,
      resolveAt: "next_owner_turn_start",
      saleCredits: null,
      decline: "keep",
      installDiscount: 2,
      installActions: 0,
      onSourceLeave: "return_to_heap",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "build_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r71",
      setId: "maintenance-window",
      collectorNumber: "MW-R71",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
