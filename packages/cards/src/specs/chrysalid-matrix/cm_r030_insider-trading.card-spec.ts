import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1067),
    title: "Insider Trading",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if the Corp scored any asset agendas during its last turn. Gain [3] per agenda point scored by the Corp during its last turn. You cannot play more than two copies of Insider Trading during each of your turns.",
    localizations: {
      fr: {
        title: "Délit d’initié",
        rulesText:
          "Ne jouez cette carte que si la Corpo a marqué au moins un Agenda de type Actif pendant son dernier tour. Gagnez [3] par point d’Agenda marqué par la Corpo pendant son dernier tour. Vous ne pouvez pas jouer plus de deux exemplaires de Délit d’initié pendant chacun de vos tours.",
      },
      de: {
        title: "Insiderhandel",
        rulesText:
          "Spiele diese Karte nur, wenn die Korp in ihrem letzten Zug mindestens eine Agenda mit dem Untertyp Anlage gewertet hat. Erhalte [3] für jeden Agendapunkt, den die Korp in ihrem letzten Zug erzielt hat. Du kannst in jedem deiner Züge höchstens zwei Kopien von Insiderhandel spielen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r030--insiderhandel--insider-trading (Chrysalid Matrix 1.1e2, Runner S. 4, Zeile 1, Spalte 3)",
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
          "play_runner_payout_for_last_corp_scored_agenda_points",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "corp_scored_agenda_subtype_last_turn",
          subtype: "asset",
        },
        maximumPlaysPerTurn: 2,
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 3,
            per: { of: "corp_agenda_points_scored_last_turn" },
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "recover_economy" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r030",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R030",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
