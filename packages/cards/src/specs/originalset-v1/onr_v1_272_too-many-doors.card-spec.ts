import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(484),
    title: "Too Many Doors",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "He knew I was bluffing. I was counting on it.",
    rulesText:
      "[Subroutine] Secretly spend [0], [1], or [2]; Runner does the same. Then you and Runner reveal how much each of you spent. End the run unless you spent as many bits as Runner spent.",
    localizations: {
      fr: {
        title: "Trop de portes",
        flavorText: "Il savait que je bluffais. C’était mon pari.",
        rulesText:
          "[Subroutine] Dépensez secrètement [0], [1] ou [2] ; le Runner fait de même. Révélez ensuite tous deux la somme dépensée. Mettez fin au piratage à moins que vous n’ayez dépensé autant de crédits que le Runner.",
      },
      de: {
        title: "Zu viele Türen",
        flavorText: "Er wusste, dass ich bluffte. Darauf hatte ich gesetzt.",
        rulesText:
          "[Subroutine] Du und der Runner geben jeweils verdeckt [0], [1] oder [2] aus und decken dann die Beträge auf. Beende den Run, falls du weniger Credits als der Runner ausgegeben hast.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_272_too-many-doors",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 3,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "printed_subroutines_secret_spend_compare_end_run_unless_corp_spent_at_least_runner",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "secret_spend_compare_end_run_unless_corp_spent_at_least_runner",
        allowedAmounts: [0, 1, 2],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
      {
        kind: "plan_role",
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "build_scoring_remote",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_272_too-many-doors",
      setId: "originalset-v1",
      collectorNumber: "272",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
