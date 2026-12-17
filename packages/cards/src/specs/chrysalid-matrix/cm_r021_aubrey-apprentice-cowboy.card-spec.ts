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
      "At the start of each of your turns, put [1] from the bank on Aubrey, Apprentice Cowboy.\n\nA: Take all the bits from Aubrey.\n\n[2]: Make two consecutive runs. If both these runs are successful, forgo your next action; otherwise, forgo your next two actions. Use this ability only once per turn and only at the end of your turn.\n\nOnly one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.",
    capabilityText: [
      { capabilityKey: withdraw, actionLabel: "Take all hosted credits" },
      {
        capabilityKey: pair,
        actionLabel:
          "Pay 2 to make two consecutive runs at the end of your turn",
      },
    ],
    localizations: {
      de: {
        title: "Aubrey, Cowboy in Ausbildung",
        rulesText:
          "Lege zu Beginn jedes deiner Züge [1] aus der Bank auf Aubrey.\n\nA: Nimm alle Credits von Aubrey.\n\n[2]: Führe zwei Runs hintereinander durch. Sind beide erfolgreich, verzichte auf deine nächste Aktion. Andernfalls verzichte auf deine nächsten zwei Aktionen. Nutze diese Fähigkeit nur einmal pro Zug und nur am Ende deines Zuges.\n\nEs darf jeweils nur eine einzigartige Karte desselben Namens im Spiel sein. Sind mehrere im Spiel, trashe alle bis auf eine.",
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
