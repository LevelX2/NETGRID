import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1073),
    title: "Friend of a Friend of a Friend",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Search your stack for a connection, and install it at no cost. Shuffle your stack afterwards. At the end of the turn, if the connection is still in play, uninstall it and take it into your hand.",
    localizations: {
      fr: {
        title: "L’ami d’un ami d’un ami",
        rulesText:
          "Cherchez un Contact dans votre pile et installez-le sans frais. Mélangez ensuite votre pile. À la fin du tour, si le Contact est encore en jeu, désinstallez-le et reprenez-le en main.",
      },
      de: {
        title: "Ein Freund eines Freundes eines Freundes",
        rulesText:
          "Durchsuche deinen Stack nach einem Kontakt und installiere ihn kostenlos. Mische anschließend deinen Stack. Ist der Kontakt am Ende des Zuges noch im Spiel, deinstalliere ihn und nimm ihn auf die Hand.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r036--ein-freund-eines-freundes-eines-freundes--friend-of-a-friend-of-a-friend (Chrysalid Matrix 1.1e2, Runner S. 4, Zeile 3, Spalte 3)",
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
      playCost: { kind: "fixed", credits: 3 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "play_search_stack_install_temporary_connection",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "install_temporary_stack_connection",
            installCost: "free",
            shuffleAfterwards: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r036",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R036",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
