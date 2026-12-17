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
          "Senke dein Handkartenlimit dauerhaft um 2: Einmal im eigenen Zug eine Aktion nur für einen Run auf HQ oder F&E erhalten. Bei Erfolg darfst du beim Zugriff eine gespeicherte Karte gratis trashen, auch eine sonst untrashbare.\nA, [2]: Mische deine Hand in den Stack und ziehe zwei Karten.\nNur eine einzigartige Karte je Titel im Spiel. Trashe alle überzähligen Kopien.",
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
          "Réduisez de 2 la taille de votre main pour le reste de la partie : gagnez une action utilisable uniquement pour lancer une intrusion sur le QG ou la R&D. Si l’intrusion réussit, vous pouvez détruire gratuitement une carte stockée à laquelle vous accédez, même si elle ne peut normalement pas être détruite. Une seule utilisation par tour, et seulement pendant votre tour.\nA, [2] : mélangez votre main à votre pile, puis piochez deux cartes.\nUn seul exemplaire d’une carte unique donnée peut être en jeu. S’il y en a plusieurs, détruisez-les tous sauf un.",
        capabilityText: [
          {
            capabilityKey: capability,
            actionLabel: "Préparer une intrusion au QG ou en R&D, ou repiocher",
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
