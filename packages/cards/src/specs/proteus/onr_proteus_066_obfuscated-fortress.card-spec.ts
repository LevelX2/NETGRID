import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(124),
    title: "Obfuscated Fortress",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of a run on this fort, the Runner announces how many credits they will spend during the run. They cannot spend more. After the run, they lose any unspent portion of that amount.\n\nYou may rez Obfuscated Fortress at the start of a run on this fort.",
    localizations: {
      fr: {
        title: "Forteresse masquée",
        rulesText:
          "Au début d’un piratage de ce fort, le Runner annonce combien de crédits il dépensera pendant ce piratage. Il ne peut pas dépenser davantage. À la fin du piratage, il perd la part non dépensée de ce montant.\n\nVous pouvez rezzer Forteresse masquée au début d’un piratage de ce fort.",
      },
      de: {
        title: "Verschleierte Festung",
        rulesText:
          "Zu Runbeginn auf diesen Datenfort muss der Runner ansagen, wie viele Credits er im Run ausgeben wird. Mehr darf er nicht ausgeben; die Differenz verliert er nach dem Run.\n\nDu darfst Verschleierte Festung zu diesem Zeitpunkt rezzen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_066_obfuscated-fortress",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    corpUtility: {
      capabilityKey: capabilityKey("start_run_source_fort_spend_cap"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "fort_start_runner_spend_cap",
      timing: "start_of_run",
      target: "source_fort",
      mayRezAtWindow: true,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_scoring_remote",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.ice_tax_glacier",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "run_spend_cap_tax",
        evidenceProfile: "run_spend_cap_tax",
        confidence: "high",
        rationale:
          "Runner must cap run spending in advance, which strongly supports tax/glacier.",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "low",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_066_obfuscated-fortress",
      setId: "proteus",
      collectorNumber: "P066",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
