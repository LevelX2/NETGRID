import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
const install = capabilityKey("three_consecutive_program_install_actions");
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1057),
    title: "Beta-of-the-Month Club",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A, A: Gain three consecutive actions which you may use only to install programs. At the end of your turn, roll a die. On a 1, return an installed program to your hand.",
    capabilityText: [
      {
        capabilityKey: install,
        actionLabel: "Gain three consecutive program installation actions",
      },
    ],
    localizations: {
      fr: {
        title: "Club de la bêta du mois",
        rulesText:
          "A, A : gagnez trois actions consécutives que vous ne pouvez utiliser que pour installer des programmes. À la fin de votre tour, lancez un dé. Sur un 1, reprenez un programme installé dans votre main.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("three_consecutive_program_install_actions"),
            actionLabel: "Gagner trois actions consécutives pour installer des programmes",
          },
        ],
      },
      de: {
        title: "Club der Monatsbeta",
        rulesText:
          "A, A: Erhalte drei aufeinanderfolgende Aktionen, die du nur zur Installation von Programmen nutzen darfst. Wirf am Ende deines Zuges einen Würfel. Nimm bei einer 1 ein installiertes Programm zurück auf die Hand.",
        capabilityText: [
          {
            capabilityKey: install,
            actionLabel:
              "Drei aufeinanderfolgende Programminstallationsaktionen erhalten",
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
          "docs/spoiler/chrysalid-matrix.md#cm-r020--club-der-monatsbeta--beta-of-the-month-club (Chrysalid Matrix 1.1e2, Runner S. 3, Zeile 1, Spalte 2)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["position", "random"],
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
    abilities: [
      {
        capabilityKey: install,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "action", amount: 2 }],
        effects: [
          {
            kind: "start_runner_program_install_action_bundle",
            actionCount: 3,
            temporaryCredit: 0,
            allowedActionKind: "install_program",
            mayStopEarly: true,
            visibility: "public",
          },
        ],
      },
    ],
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("runner_end_roll_return_program"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "end_turn_die_return_installed_program",
      dieFaces: 6,
      returnOn: 1,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r020",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R020",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
