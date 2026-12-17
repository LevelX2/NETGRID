import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1002),
    title: "Critical Path Maintenance",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A or [4], [2], 1 agenda point, Discard a card at random, –1 hand size: Search your R&D for a card and bring it into HQ. Shuffle your R&D afterwards. Use this ability only if your hand size if 1 or more.",
    localizations: {
      de: {
        title: "Wartung am kritischen Pfad",
        rulesText:
          "A oder [4], [2], 1 Agendapunkt, wirf eine zufällige Karte ab, −1 Handkartenlimit: Durchsuche F&E nach einer Karte und nimm sie ins HQ. Mische danach F&E. Nutze diese Fähigkeit nur, wenn dein Handkartenlimit mindestens 1 beträgt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=1",
        note: "CM-C002, Chrysalid Matrix v1.1e2, Seite 1, Zeile 1, Spalte 2; zweisprachiger Regeltext gemäß Repository-Spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 4,
        agendaPoints: 1,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey(
        "paid_rd_search_with_persistent_hand_size_cost",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "paid_rd_search_with_persistent_hand_size_cost",
      alternativeClickCost: 1,
      alternativeCreditCost: 4,
      baseCreditCost: 2,
      agendaPointCost: 1,
      randomHqDiscardCount: 1,
      handSizeReduction: 1,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c002",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C002",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
