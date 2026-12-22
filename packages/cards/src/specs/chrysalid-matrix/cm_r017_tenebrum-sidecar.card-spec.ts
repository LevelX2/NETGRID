import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1054),
    title: "TENEBRUM™ Sidecar",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "+1 MU.\nYou automatically avoid all tags. When the Corp is about to give you tags, it may pay [1] for each tag it wants this card to let through.\nTrash an installed connection and tap this card: Prevent any amount of Net damage.\nOnly one deck can be in play at a time. Trash any older decks.",
    localizations: {
      fr: {
        title: "TENEBRUM™ Side-car",
        rulesText:
          "+1 MU.\nTous les tags sont automatiquement évités. Pour chaque [1] que la Corpo paie lorsqu’elle est sur le point de donner des tags au Runner, un tag n’est pas évité par cette carte.\nEffacez un Contact, T : Prévenez n’importe quelle quantité de dégâts réseau.\nUn seul deck peut être en jeu à la fois. Effacez les decks plus anciens.",
      },
      de: {
        title: "TENEBRUM™ Beiwagen",
        rulesText:
          "+1 MU.\nDu vermeidest automatisch alle Tags. Wenn die Korp dir Tags geben will, kann sie für jeden Tag, den diese Karte nicht vermeiden soll, [1] zahlen.\nTrashe einen installierten Kontakt und tappe diese Karte: Verhindere beliebig viel Netzwerkschaden.\nEs darf nur ein Deck gleichzeitig im Spiel sein. Trashe alle älteren Decks.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf#page=2",
        note: "CM-R017; Chrysalid Matrix v1.1e2, Seite 2, Zeile 3, Spalte 2; DE/EN aus docs/spoiler/chrysalid-matrix.md.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["deck"],
      numeric: {
        installCost: 7,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
      memoryLimitBonus: 1,
    },
    hardwareDeck: true,
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    automaticTagAvoidance: {
      capabilityKey: capabilityKey("automatic_tag_avoidance_corp_buythrough"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "automatic_tag_avoidance",
      corpCostPerTag: 1,
      visibility: "public",
    },
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey("connection_and_tap_net_prevention"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["net"],
        amount: "all",
        amountMode: "up_to",
        cost: { kind: "trash_connection_and_tap_source" },
        priority: 121,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "tag_prevention" },
      { kind: "plan_role", role: "survive_damage" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r017",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R017",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
