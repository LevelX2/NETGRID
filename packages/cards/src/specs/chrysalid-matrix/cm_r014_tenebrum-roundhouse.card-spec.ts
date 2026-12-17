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
      "You cannot install any deck, unless you install it in Tenebrum Roundhouse. You cannot install more than two decks in Tenebrum Roundhouse. A deck installed in Tenebrum Roundhouse is considered either to be in play if it is face-up, or out of play if it is face-down. If Tenebrum Roundhouse leaves play, trash all decks in it. All decks get –[2] installation cost.\nA: Flip face-down the current face-up deck installed in Tenebrum Roundhouse. Then, either install from your hand a new deck face-up in Tenebrum Roundhouse, or flip a face-down deck face-up.",
    localizations: {
      de: {
        title: "TENEBRUM™ Ringlokschuppen",
        rulesText:
          "Du kannst Decks nur im TENEBRUM Ringlokschuppen installieren. Du kannst darin höchstens zwei Decks installieren. Ein dort installiertes Deck ist im Spiel, solange es offen liegt. Liegt es verdeckt, gilt es als außerhalb des Spiels. Verlässt der Ringlokschuppen das Spiel, trashe alle Decks darin. Die Installationskosten aller Decks sinken um [2].\nA: Drehe das derzeit offen im Ringlokschuppen installierte Deck auf die verdeckte Seite. Installiere dann entweder ein neues Deck von deiner Hand offen im Ringlokschuppen oder drehe ein verdecktes Deck auf die offene Seite.",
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
