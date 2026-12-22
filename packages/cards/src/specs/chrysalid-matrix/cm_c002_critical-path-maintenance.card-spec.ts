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
      "Spend an action or pay [4]. Also pay [2] and 1 agenda point, discard a random card from HQ and permanently reduce your hand size by 1. Search R&D for a card, put it in HQ and shuffle R&D. Use only if your hand size is at least 1.",
    localizations: {
      fr: {
        title: "Maintenance du chemin critique",
        rulesText:
          "Dépensez une action\nou payez [4].\n\nPayez également [2] et 1 point d’Agenda, défaussez au hasard une carte du HQ et réduisez définitivement de 1 la taille maximale de votre main. Cherchez une carte dans la R&D, placez-la dans le HQ, puis mélangez la R&D. N’utilisez cette capacité que si la taille maximale de votre main est d’au moins 1.",
      },
      de: {
        title: "Wartung am kritischen Pfad",
        rulesText:
          "Gib eine Aktion aus oder zahle [4]. Zahle außerdem [2] und 1 Agendapunkt, wirf eine zufällige Karte aus dem HQ ab und senke dein Handkartenlimit dauerhaft um 1. Suche in F&E eine Karte, nimm sie ins HQ und mische F&E. Nutze diese Fähigkeit nur, wenn dein Handkartenlimit mindestens 1 beträgt.",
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
