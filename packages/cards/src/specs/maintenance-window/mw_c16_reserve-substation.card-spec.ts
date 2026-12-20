import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(657),
    title: "Old Server Rack",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you rez Old Server Rack, put 3 credits from the bank on it.\n\nYou may use these credits to pay the rez costs of your ice.\n\nWhen there are no credits left on Old Server Rack, trash it.",
    flavorText: "Do not discard. Power supply still works.",
    localizations: {
      fr: {
        title: "Ancienne baie de serveurs",
        rulesText:
          "Lorsque vous rezzez Ancienne baie de serveurs, placez-y 3 crédits de la banque.\n\nVous pouvez dépenser ces crédits pour payer le rez de vos glaces.\n\nLorsqu’il ne reste plus de crédits sur Ancienne baie de serveurs, effacez-la.",
        flavorText: "Ne pas jeter. L’alimentation fonctionne encore.",
      },
      de: {
        title: "Altes Serverrack",
        flavorText: "Nicht entsorgen. Netzteil geht noch.",
        rulesText:
          "Wenn du Altes Serverrack rezzst, lege 3 Credits aus der Bank darauf.\n\nDu darfst diese Credits zum Bezahlen der Rezkosten deiner ICE verwenden.\n\nWenn keine Credits mehr auf Altes Serverrack liegen, trashe diese Karte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "card:mw-c16" },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c16:2239acbdaf2dc7d44232e47b2c9a2f6c68a0ce2ef5756779f8f7f205e50f8df2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["node"],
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
    lifecycle: {
      on_rez: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 3,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      counterType: "bit",
      usableFor: ["rez_ice"],
      availability: "corp_rezzed_root",
      onEmpty: "trash_source",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "defend_servers" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c16",
      setId: "maintenance-window",
      collectorNumber: "MW-C16",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
