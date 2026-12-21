import { cardDefinitionId, capabilityKey, type CardSpec } from "../..";

const capability = capabilityKey("central_stored_access_trash_and_grip_redraw");
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1065),
    title: "Rusty, Apprentice Vandal",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Reduce your hand size by 2 for the rest of the game: Once on your turn, gain an action only to run HQ or R&D. On success, you may trash one stored card you access for free, even if normally untrashable.\nA, [2]: Shuffle your hand into your stack and draw two cards.\nOnly one unique card per title may be in play. Trash all extra copies.",
    capabilityText: [
      {
        capabilityKey: capability,
        actionLabel: "Prepare an HQ or R&D action or redraw your grip",
      },
    ],
    localizations: {
      de: {
        title: "Rusty, angehender Vandale",
        rulesText:
          "Senke dein Handkartenlimit dauerhaft um 2: Erhalte einmal in deinem Zug eine Aktion für einen Run auf HQ oder F&E. Bei Erfolg darfst du beim Zugriff eine gespeicherte Karte kostenlos trashen, auch wenn das sonst verboten ist.\nA, [2]: Mische deine Hand in den Stack und ziehe zwei Karten.\nJede einzigartige Karte darf nur einmal im Spiel sein. Trashe alle Kopien bis auf eine.",
        capabilityText: [
          {
            capabilityKey: capability,
            actionLabel: "HQ-/F&E-Run vorbereiten oder Hand neu ziehen",
          },
        ],
      },
      fr: {
        title: "Rusty, apprenti vandale",
        rulesText:
          "Réduisez de 2 la taille maximale de votre main pour le reste de la partie : Une fois pendant votre tour, gagnez une action utilisable uniquement pour un piratage du HQ ou de la R&D. S’il réussit, vous pouvez effacer sans frais une carte stockée à laquelle vous accédez, même si elle ne peut normalement pas être effacée.\nA, [2] : Mélangez votre main à votre pile et piochez deux cartes.\nUn seul exemplaire de chaque carte unique peut être en jeu. Effacez les exemplaires en trop.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("central_stored_access_trash_and_grip_redraw"),
            actionLabel: "Préparer un piratage du HQ ou de la R&D, ou repiocher",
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
          "docs/spoiler/chrysalid-matrix.md#cm-r028--rusty-angehender-vandale--rusty-apprentice-vandal (Chrysalid Matrix 1.1e2, Runner S. 4, Z. 1, Sp. 1)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["connection"],
      numeric: {
        installCost: 5,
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
    runnerUtilityLongtail: {
      capabilityKey: capability,
      addressability: ["action", "plan", "quote", "debug"],
      kind: "central_stored_access_trash_and_grip_redraw",
      handSizeReduction: 2,
      activation: "once_per_own_turn",
      permittedServers: ["hq", "rd"],
      trashOneStoredCard: true,
      includeNormallyUntrashable: true,
      redrawCost: { clicks: 1, credits: 2 },
      redrawCount: 2,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "run_pressure" }],
    capabilities: [
      {
        capabilityKey: capability,
        annotations: [
          { kind: "plan_owner", owner: "runner.resource_lifecycle" },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r028",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R028",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
