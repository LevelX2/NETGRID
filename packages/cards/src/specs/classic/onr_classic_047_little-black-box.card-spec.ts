import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(51),
    title: "Little Black Box",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Provides +1 MU and +1 hand size.\n\nPrevent up to 1 Net or brain damage each turn.\n\nPut [1] from the bank on Little Black Box when it is installed. Use this bit only to pay for increasing your link. If you use the bit, replace it from the bank at the start of your next turn.\n\n(Only one deck can be in play at a time. Trash any older decks.)",
    localizations: {
      fr: {
        title: "Petite boîte noire",
        rulesText:
          "+1 MU et +1 à la taille maximale de votre main.\n\nPrévenez jusqu’à 1 point de dégâts réseau ou cérébraux par tour.\n\nÀ l’installation, placez [1] de la banque sur Petite boîte noire. N’utilisez ce crédit que pour augmenter votre Link. Si vous l’utilisez, remettez-le depuis la banque au début de votre prochain tour.\n\n(Un seul deck peut être en jeu à la fois. Effacez les decks plus anciens.)",
      },
      de: {
        title: "Kleine schwarze Box",
        rulesText:
          "+1 MU und +1 Handgröße.\n\nVerhindert pro Zug insgesamt bis zu 1 Netzwerk- oder Hirnschaden.\n\nLege beim Installieren [1] aus der Bank auf Kleine schwarze Box. Nutze ihn nur zur Erhöhung deines Links. Wird er verwendet, fülle ihn zu Beginn deines nächsten Zuges auf.\n\n(Es darf nur ein Deck im Spiel sein. Trashe alle älteren Decks.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_047_little-black-box",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["deck"],
      numeric: {
        installCost: 4,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      memoryLimitBonus: 1,
      maxHandSizeBonus: 1,
      recurringCredits: 1,
      strength: {
        kind: "not_applicable",
      },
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
      {
        kind: "hand_size",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 1,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      capacity: 1,
      counterType: "bit",
      usableFor: ["increase_link"],
      refresh: {
        timing: "start_of_runner_turn",
        mode: "refill_to_capacity_if_used",
      },
    },
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey("prevent_one_net_or_core_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["net", "core"],
        amount: 1,
        amountMode: "up_to",
        limit: {
          kind: "per_turn",
          amount: 1,
        },
        cost: {
          kind: "none",
        },
        priority: 122,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "rig_setup",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
      },
      {
        kind: "plan_role",
        role: "survive_net_damage",
      },
      {
        kind: "plan_role",
        role: "survive_core_damage",
      },
      {
        kind: "plan_role",
        role: "trace_bid_support",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "reserve_risk",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_047_little-black-box",
      setId: "classic",
      collectorNumber: "C047",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
