import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1237),
    title: "Uncalibrated Test Adapter",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "0 credits: Choose 1 of your active installed icebreakers and choose either +1 strength until the end of this encounter or a roll of a six-sided die.\nIf you roll, it gets no bonus on 1–3 and +3 strength until the end of this encounter on 4–6.\nUse this ability only during an encounter with ice and at most once per run.",
    localizations: {
      fr: {
        title: "Adaptateur de test non étalonné",
        rulesText:
          "0 crédit : choisissez 1 de vos brise-glaces actifs installés, puis choisissez soit de lui donner +1 en force jusqu’à la fin de cette rencontre, soit de lancer un dé à six faces.\nSi vous lancez le dé, il ne reçoit aucun bonus sur 1–3, et reçoit +3 en force jusqu’à la fin de cette rencontre sur 4–6.\nN’utilisez cette capacité que pendant une rencontre avec une glace et au plus une fois par piratage.",
      },
      de: {
        title: "Ungeeichter Prüfadapter",
        rulesText:
          "0 Credits: Wähle 1 eigenen aktiven installierten ICE-Brecher und entscheide dich für +1 Stärke bis zum Ende dieser Begegnung oder einen W6-Wurf.\nBeim Wurf erhält er auf 1–3 keinen Bonus und auf 4–6 +3 Stärke bis zum Ende dieser Begegnung.\nNutze diese Fähigkeit nur während einer ICE-Begegnung und höchstens einmal pro Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-f3ba2038-7134-475d-9069-1d79d951156d:b9b299aa75e837c8b5e00b77d3ae129e1f1d39ddfe56832dca31ad7b29d1b248",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["random"],
      numeric: {
        installCost: 2,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerRunStrengthBoost: {
      capabilityKey: capabilityKey("boost_breaker_safe_or_die"),
      addressability: ["plan", "action", "quote", "debug"],
      timing: "during_ice_encounter",
      cost: {},
      target: "installed_runner_icebreaker",
      amount: 1,
      dieAlternative: { sides: 6, successAtLeast: 4, amount: 3 },
      duration: "current_encounter",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "safe_probe_run" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r68",
      setId: "maintenance-window",
      collectorNumber: "MW-R68",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
