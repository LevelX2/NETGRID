import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(668),
    title: "Buffer Core",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You have +1 MU.\n\nWhen you install Buffer Core, put 3 credits from the bank on it.\n\nYou may use these credits during runs to pay for abilities of your icebreakers.",
    localizations: {
      de: {
        title: "Pufferkern",
        rulesText:
          "Du hast +1 MU.\n\nWenn du Pufferkern installierst, lege 3 Credits aus der Bank darauf.\n\nDu darfst diese Credits während Runs zum Bezahlen der Fähigkeiten deiner Icebreaker verwenden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "mw_r11_buffer_core",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r11:fc540d1717e445764caa954f9acb84fa9682f6d8d4c7f35e960fca4da95d9443",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
      memoryLimitBonus: 1,
    },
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
    lifecycle: {
      on_install: [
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
      usableFor: ["using_icebreaker_during_run"],
      availability: "runner_installed",
      onEmpty: "retain",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "run_pressure",
      },
      {
        kind: "plan_role",
        role: "memory_support",
      },
      {
        kind: "plan_role",
        role: "icebreaker_credit_support",
      },
      {
        kind: "strategic_exchange",
        exchange: "score_progress",
      },
      {
        kind: "risk_interpretation",
        risk: "future_agenda_point_forfeit",
        severity: "high",
      },
      {
        kind: "risk_interpretation",
        risk: "deck_replacement_conflict",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_r11_buffer_core",
      setId: "maintenance-window",
      collectorNumber: "MW-R11",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
