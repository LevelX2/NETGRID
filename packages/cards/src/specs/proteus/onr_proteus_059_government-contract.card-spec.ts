import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(117),
    title: "Government Contract",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may advance Government Contract before and after you rez it.\n\nRemove an advancement counter from Government Contract: Gain [3]. Use these credits only to install or rez cards. At the end of the turn, return any of the [3] you did not spend to the bank.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "corp_paid_spend_advancement_for_install_rez_credits",
        ),
        actionLabel:
          "Spend an advancement counter for 3 install or rez credits",
      },
    ],
    localizations: {
      fr: {
        title: "Contrat gouvernemental",
        rulesText:
          "Vous pouvez avancer Contrat gouvernemental avant et après l’avoir rezzé.\n\nPion d’avancement de Contrat gouvernemental : gagnez [3]. N’utilisez ces crédits que pour installer ou rezzer des cartes. À la fin du tour, rendez à la banque la part de ces [3] que vous n’avez pas dépensée.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "corp_paid_spend_advancement_for_install_rez_credits",
            ),
            actionLabel:
              "Dépenser un pion d’avancement pour 3 crédits d’installation ou de rez",
          },
        ],
      },
      de: {
        title: "Staatsauftrag",
        rulesText:
          "Du darfst Government Contract vor und nach dem Rezzen entwickeln.\n\nEntferne einen Entwicklungsmarker von Government Contract: Erhalte [3]. Verwende diese Credits nur zum Installieren oder Rezzen von Karten. Gib am Zugende alle nicht ausgegebenen [3] an die Bank zurück.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "corp_paid_spend_advancement_for_install_rez_credits",
            ),
            actionLabel:
              "Entwicklungsmarker für 3 Installations- oder Rez-Credits ausgeben",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_059_government-contract",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["asset", "node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    advanceable: {
      while: "installed_before_and_after_rez",
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "corp_paid_spend_advancement_for_install_rez_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_paid",
        costs: [
          {
            kind: "advancement_counter",
            amount: 1,
            source: "source",
          },
        ],
        condition: {
          kind: "source_has_advancement_counters",
          minimum: 1,
        },
        effects: [
          {
            kind: "gain_temporary_corp_credits",
            recipient: "corp",
            amount: 3,
            usableFor: "install_or_rez",
            cleanup: "end_of_turn",
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "recover_economy",
      },
      {
        kind: "strategic_role",
        role: "engine_anchor",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.economy_rez_reserve",
      },
      {
        kind: "line_support",
        lineKey: "corp.economy_rez_reserve",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.economy_rez_reserve",
        role: "engine_anchor",
        roleDetail: "install_rez_reserve",
        evidenceProfile: "install_rez_reserve_counter",
        confidence: "high",
        rationale:
          "Advanceable counters convert to temporary install/rez credits; side condition is not limited to during-run use.",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "medium",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "temporary_credit_drawback",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_059_government-contract",
      setId: "proteus",
      collectorNumber: "P059",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
