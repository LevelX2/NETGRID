import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(717),
    title: "Lena Pays on Time",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you start a run, if there are no credits on Lena, put 1 credit from the bank on her.\nAt the start of your turn, take that credit into your credit pool, if present.",
    flavorText: "“Send me the report once you’ve had some sleep.” — Lena",
    localizations: {
      fr: {
        title: "Lena paie à l’heure",
        rulesText:
          "Lorsque vous commencez un piratage, s’il n’y a pas de crédit sur Lena paie à l’heure, placez-y 1 crédit de la banque.\nAu début de votre tour, s’il est présent, prenez ce crédit et ajoutez-le à votre réserve.",
        flavorText: "« Envoyez-moi le rapport quand vous aurez dormi. » — Lena",
      },
      de: {
        title: "Lena zahlt pünktlich",
        rulesText:
          "Wenn du einen Run beginnst und auf Lena keine Credits liegen, lege 1 Credit aus der Bank auf sie. Zu Beginn deines Zuges nimm diesen Credit in deinen Vorrat, falls vorhanden.",
        flavorText: "„Schick mir den Bericht, wenn du ausgeschlafen hast.“ — Lena",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-d979af28-998a-4eb3-af01-0f33d14161bb:08549b5de5099d09b992668cf7ffaf2fbe5f1c700e7f0e7cea816ef0a2fceedc",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["connection"],
      numeric: {
        installCost: 1,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      on_runner_run_start: [
        {
          condition: { kind: "source_has_no_hosted_credits" },
          effects: [
            {
              kind: "add_hosted_credits",
              target: "source",
              amount: 1,
              visibility: "public",
            },
          ],
        },
      ],
      start_of_runner_turn: [
        {
          simultaneousResolution: { kind: "order_independent_between_copies" },
          condition: { kind: "source_has_hosted_credits" },
          effects: [
            {
              kind: "take_hosted_credits",
              source: "source",
              recipient: "controller",
              amount: 1,
              mode: "up_to_amount_if_available",
              visibility: "public",
            },
          ],
        },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "recover_economy" },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r47",
      setId: "maintenance-window",
      collectorNumber: "MW-R47",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
