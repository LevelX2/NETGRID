import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1068),
    title: "Recombinant Source Code",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Uninstall two of your installed programs and shuffle them into your stack. Then search your stack for a program and gain [2], which you may use only to install that program. Install that program, if you can; otherwise, shuffle it into your stack. Shuffle your stack afterwards. Return to the bank any of the [2] you did not spend.",
    localizations: {
      fr: {
        title: "Code source recombinant",
        rulesText:
          "Désinstallez deux de vos programmes installés et mélangez-les à votre pile. Cherchez ensuite un programme dans votre pile et gagnez [2], utilisables uniquement pour installer ce programme. Installez-le si vous le pouvez. Sinon, mélangez-le à votre pile. Mélangez ensuite votre pile. Rendez à la banque la part non dépensée des [2].",
      },
      de: {
        title: "Rekombinanter Quellcode",
        rulesText:
          "Deinstalliere zwei deiner installierten Programme und mische sie in deinen Stack. Durchsuche dann deinen Stack nach einem Programm und erhalte [2], die du nur zur Installation dieses Programms verwenden darfst. Installiere es, falls möglich. Mische es andernfalls in deinen Stack. Mische anschließend deinen Stack. Gib den ungenutzten Anteil der [2] an die Bank zurück.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r031--rekombinanter-quellcode--recombinant-source-code (Chrysalid Matrix 1.1e2, Runner S. 4, Zeile 2, Spalte 1)",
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
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "play_uninstall_two_programs_search_install_reserved_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "uninstall_programs_search_stack_install",
            uninstallCount: 2,
            installCreditsRestrictedToSelectedProgram: 2,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r031",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R031",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
