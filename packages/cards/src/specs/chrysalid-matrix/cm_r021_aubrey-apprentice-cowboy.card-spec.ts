import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const withdraw = capabilityKey("aubrey_withdraw_hosted_credits");
const pair = capabilityKey("runner_end_turn_consecutive_run_pair");
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1058),
    title: "Aubrey, Apprentice Cowboy",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of your turn, put [1] from the bank on Aubrey.\nA: Take all credits from Aubrey.\n[2]: Once at the end of your turn, make two consecutive runs. If both succeed, forgo your next action. Otherwise forgo your next two.\nOnly one unique card per title may be in play. Trash all extra copies.",
    capabilityText: [
      { capabilityKey: withdraw, actionLabel: "Take all hosted credits" },
      {
        capabilityKey: pair,
        actionLabel:
          "Pay 2 to make two consecutive runs at the end of your turn",
      },
    ],
    localizations: {
      fr: {
        title: "Aubrey, apprenti cow-boy",
        rulesText:
          "Au début de votre tour, placez [1] de la banque sur Aubrey.\nA: Prenez tous les crédits sur Aubrey.\n[2]: Une fois à la fin de votre tour, effectuez deux piratages consécutifs. Si les deux réussissent, renoncez à votre prochaine action. Sinon, renoncez à vos deux prochaines actions.\nUne seule carte unique de chaque titre peut être en jeu. Effacez toutes les copies supplémentaires.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("aubrey_withdraw_hosted_credits"),
            actionLabel: "Prendre tous les crédits hébergés",
          },
          {
            capabilityKey: capabilityKey("runner_end_turn_consecutive_run_pair"),
            actionLabel: "Payer 2 crédits pour deux piratages consécutifs en fin de tour",
          },
        ],
      },
      de: {
        title: "Aubrey, Cowboy in Ausbildung",
        rulesText:
          "Lege zu Beginn deines Zuges [1] aus der Bank auf Aubrey.\nA: Nimm alle Credits von Aubrey.\n[2]: Einmal am Ende deines Zuges zwei Runs in Folge durchführen. Verzichte bei zwei Erfolgen auf deine nächste Aktion, sonst auf die nächsten zwei.\nNur eine einzigartige Karte je Titel im Spiel. Trashe alle überzähligen Kopien.",
        capabilityText: [
          {
            capabilityKey: withdraw,
            actionLabel: "Alle gelagerten Credits nehmen",
          },
          {
            capabilityKey: pair,
            actionLabel:
              "Zahle 2 Credits für zwei aufeinanderfolgende Runs am Zugende",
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
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf#page=3",
        note: "CM-R021; Chrysalid Matrix v1.1e2, Runner Seite 3, Zeile 1, Spalte 3; DE/EN aus docs/spoiler/chrysalid-matrix.md.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["connection"],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "runner" },
    lifecycle: {
      start_of_runner_turn: [
        {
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
    },
    abilities: [
      {
        capabilityKey: withdraw,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "action", amount: 1 }],
        condition: { kind: "source_has_hosted_credits" },
        effects: [
          {
            kind: "take_hosted_credits",
            source: "source",
            recipient: "controller",
            mode: "all",
            visibility: "public",
          },
        ],
      },
    ],
    runnerUtilityLongtail: {
      capabilityKey: pair,
      addressability: ["plan", "action", "quote", "debug"],
      kind: "end_turn_consecutive_run_pair",
      price: 2,
      runCount: 2,
      debtIfBothSuccessful: 1,
      debtOtherwise: 2,
      limit: "once_per_turn",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "run_pressure" },
      { kind: "plan_role", role: "recover_economy" },
      { kind: "plan_role", role: "resource_value_engine" },
    ],
    capabilities: [
      {
        capabilityKey: withdraw,
        annotations: [
          {
            kind: "plan_owner",
            owner: "runner.credit_bank",
            route: "cash_out",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r021",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R021",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
