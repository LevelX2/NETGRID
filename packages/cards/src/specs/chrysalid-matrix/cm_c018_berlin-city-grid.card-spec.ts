import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1018),
    title: "Berlin City Grid",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("sacrifice_local_card_place_advancement"),
        actionLabel: "Sacrifice a card: place 1 advancement counter",
      },
    ],
    rulesText:
      "[4], trash a card installed in or on this fort: Put an advancement counter on a card in this fort that can be advanced.\n\nRez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.",
    localizations: {
      fr: {
        title: "Réseau urbain de Berlin",
        rulesText:
          "[4], effacez une carte installée dans ou sur ce fort : Placez un pion Avancement sur une carte de ce fort qui peut être avancée.\n\nRezzez une Région lorsque vous l’installez. N’installez une Région que si vous pouvez payer son rez. Une seule Région peut être installée dans chaque fort. Effacez les plus anciennes.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("sacrifice_local_card_place_advancement"),
            actionLabel: "Effacer une carte et placer un pion Avancement",
          },
        ],
      },
      de: {
        title: "Berlin City Grid",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "sacrifice_local_card_place_advancement",
            ),
            actionLabel: "Eine Karte trashen und einen Entwicklungsmarker legen",
          },
        ],
        rulesText:
          "[4], trashe eine in oder an diesem Fort installierte Karte: Lege 1 Entwicklungsmarker auf eine Karte in diesem Fort, die entwickelt werden kann.\n\nRezze eine Region, wenn du sie installierst. Installiere eine Region nur, wenn du ihre Rezkosten bezahlen kannst. In jedem Fort darf nur eine Region installiert sein. Trashe ältere Regionen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "Chrysalid Matrix 1.1e2, Korp-PDF, Seite 2; CM-C018.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-c018:eb3b65eb2ea8a658a06ecd29cd2270dab6c816d540863b5ca16a2ea36485fb9c",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["region"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 1,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("sacrifice_local_card_place_advancement"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_paid",
        costs: [
          { kind: "credit", amount: 4 },
          { kind: "trash_installed_card", amount: 1, scope: "source_fort" },
        ],
        effects: [
          {
            kind: "distribute_advancement_counters",
            amount: 1,
            target: "installed_advanceable_cards",
            distribution: "single_target",
            sameServerAsSource: true,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c018",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C018",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
