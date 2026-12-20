import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1051),
    title: "TENEBRUM™ Roundhouse",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install decks only here, up to two. All decks cost [2] less to install. Only face-up decks here are in play. If Roundhouse leaves play, trash all decks in it.\nA: Turn the face-up deck face down. Then install a new deck from your hand face up here or turn a face-down deck face up.",
    localizations: {
      fr: {
        title: "TENEBRUM™ Rotonde",
        rulesText:
          "N’installez vos decks qu’ici, jusqu’à deux. Tous les decks coûtent [2] de moins à installer. Seuls les decks face visible ici sont en jeu. Si TENEBRUM™ Rotonde quitte le jeu, effacez tous les decks qu’elle contient.\nA : Retournez face cachée le deck face visible. Puis installez ici face visible un nouveau deck de votre main, ou retournez face visible un deck face cachée.",
      },
      de: {
        title: "TENEBRUM™ Ringlokschuppen",
        rulesText:
          "Installiere Decks nur auf dieser Karte. Sie kann höchstens zwei Decks aufnehmen. Die Installation jedes Decks kostet [2] weniger. Nur offene Decks auf dieser Karte sind im Spiel. Verlässt sie das Spiel, trashe alle Decks darauf.\nA: Verdecke das offene Deck. Installiere dann hier ein neues Deck von deiner Hand offen oder decke ein verdecktes Deck auf.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf#page=2",
        note: "CM-R014, Seite 2, Zeile 2, Spalte 2; DE/EN aus docs/spoiler/chrysalid-matrix.md.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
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
    runnerDeckHost: {
      capabilityKey: capabilityKey("park_and_switch_hosted_deck"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "exclusive_deck_host",
      capacity: 2,
      switchActions: 1,
      visibility: "public",
    },
    modifiers: [
      {
        kind: "runner_install_cost",
        operation: "reduce",
        amount: 2,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        visibility: "public",
        appliesTo: { cardType: "hardware", requiredSubtype: "deck" },
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "build_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r014",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R014",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
