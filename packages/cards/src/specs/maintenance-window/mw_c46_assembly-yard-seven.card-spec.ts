import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(707),
    title: "Assembly Yard Seven",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action: Install 1 or 2 upgrades from HQ in the same data fort you control, paying their normal installation costs. Then draw 1 card.",
    flavorText: "Gate seven was open. The rest of the city was not.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_install_hq_upgrades_then_draw",
        ),
        actionLabel: "Install upgrades, then draw 1",
      },
    ],
    localizations: {
      fr: {
        title: "Chantier d’assemblage numéro sept",
        rulesText:
          "1 action : installez 1 ou 2 extensions du HQ dans le même fort de données que vous contrôlez, en payant leurs coûts d’installation normaux. Piochez ensuite 1 carte.",
        flavorText: "La porte sept était ouverte. Pas le reste de la ville.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_corp_main_install_hq_upgrades_then_draw"),
            actionLabel: "Installer des extensions, puis piocher 1 carte",
          },
        ],
      },
      de: {
        title: "Bauhof Sieben",
        rulesText:
          "1 Aktion: Installiere 1 oder 2 Upgrades aus HQ auf demselben eigenen Fort und bezahle ihre normalen Installationskosten. Ziehe danach 1 Karte.",
        flavorText: "Tor sieben war offen. Der Rest der Stadt noch nicht.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_install_hq_upgrades_then_draw",
            ),
            actionLabel: "Upgrades installieren, dann 1 Karte ziehen",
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
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-80f38f2d-75fc-4ff9-9bfe-6157109b872d:d33ccc56eaac0663b1c943fb89d56620e4d6f14125202436e63c83fe53281d5d",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 4,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_install_hq_upgrades_then_draw",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "install_hq_upgrades_same_fort_then_draw",
            maxCards: 2,
            drawCount: 1,
            installPayment: "normal",
            visibility: "hidden_info_barrier",
          },
        ],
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
      printingId: "maintenance_window_mw-c46",
      setId: "maintenance-window",
      collectorNumber: "MW-C46",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
