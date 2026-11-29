import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(681),
    title: "Cashout",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you play Cashout, remove this card from the game.\n\nMake a run on HQ or R&D.\n\nIf this run is successful on HQ or R&D, before the first access you may forgo all accesses for this run, including additional accesses and accesses to root cards, and gain 4 credits instead.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "central_run_with_optional_credit_replacement",
        ),
        actionLabel: "Run on HQ or R&D for access or credits",
      },
    ],
    localizations: {
      de: {
        title: "Auszahlung",
        rulesText:
          "Wenn du Auszahlung spielst, entferne diese Karte aus dem Spiel.\n\nFühre einen Run auf HQ oder R&D durch.\n\nWenn dieser Run auf HQ oder R&D erfolgreich ist, darfst du vor dem ersten Zugriff auf sämtliche Zugriffe dieses Runs, einschließlich zusätzlicher Zugriffe und Root-Zugriffe, verzichten und stattdessen 4 Credits erhalten.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "central_run_with_optional_credit_replacement",
            ),
            actionLabel: "Run auf HQ oder R&D für Zugriff oder Credits",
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
          "studio:card:mw-r24:f666a5b295049b0158b3a163e0f46b153f2cdd0088974199fc07ad11047e717b",
        note: "Canonical revision e1311cfa-a677-4bbe-ae1f-c81a0a7b7387",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: {
        kind: "fixed",
        credits: 1,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "central_run_with_optional_credit_replacement",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        sourceDisposition: {
          kind: "remove_from_game_when_played",
        },
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "chosen_server",
              allowedServers: ["hq", "rd"],
            },
            successfulRunAllowedServers: ["hq", "rd"],
            successfulRunAccessReplacement: "optional_runner_gain_credits",
            successfulRunRunnerCreditGain: 4,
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
        role: "safe_probe_run",
      },
      {
        kind: "plan_role",
        role: "contest_remote",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_r24_cashout",
      setId: "maintenance-window",
      collectorNumber: "MW-R24",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
