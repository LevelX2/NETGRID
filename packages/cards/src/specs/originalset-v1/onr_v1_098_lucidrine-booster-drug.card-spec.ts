import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(310),
    title: "Lucidrine™ Booster Drug",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run, and gain [9], which you may use only during that run.\nAfter that run is completed, suffer 1 brain damage; this damage cannot be prevented.\nThen, return to the bank any of the [9] not spent.",
    localizations: {
      fr: {
        title: "Stimulant Lucidrine™",
        rulesText:
          "Effectuez un piratage et gagnez [9] que vous ne pouvez utiliser que pendant ce piratage.\nÀ son terme, subissez 1 dégât cérébral qui ne peut pas être prévenu.\nRendez ensuite à la banque\nce qu’il reste de ces [9].",
      },
      de: {
        title: "Lucidrine-Aufputschmittel",
        rulesText:
          "Führe einen Run durch und erhalte 9 Credits, die du nur während dieses Runs verwenden darfst.\nNachdem dieser Run beendet ist, erleide 1 Hirnschaden; dieser Schaden kann nicht verhindert werden.\nGib danach alle nicht ausgegebenen 9 Credits an die Bank zurück.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_098_lucidrine-booster-drug",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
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
        credits: 0,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_make_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "chosen_server",
            },
            runTemporaryCredits: {
              side: "runner",
              amount: 9,
              usableFor: "any_runner_cost_during_this_run",
              returnUnusedAtRunEnd: true,
            },
            afterRunCompletedUnpreventableCoreDamage: 1,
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
        role: "run_pressure",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "runner.run_event_tempo",
      },
      {
        kind: "strategic_exchange",
        exchange: "self_damage",
      },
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
      printingId: "onr_v1_098_lucidrine-booster-drug",
      setId: "originalset-v1",
      collectorNumber: "098",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
