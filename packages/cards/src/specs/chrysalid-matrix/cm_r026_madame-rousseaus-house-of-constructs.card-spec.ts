import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
const base = capabilityKey("roll_base_link_per_trace");
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1063),
    title: "Madame Rousseau’s House of Constructs",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[0]: Roll a die. Base link X, where X is the result of the die. Use this ability only once per trace attempt.\nGain [1] whenever you successfully use Madame Rousseau’s House of Constructs to avoid a trace.\nUse only one base link card for each trace attempt made against you.",
    capabilityText: [
      { capabilityKey: base, actionLabel: "Roll a die for Base Link" },
    ],
    localizations: {
      fr: {
        title: "Maison des constructions de Madame Rousseau",
        rulesText:
          "[0] : Lancez un dé. Le résultat du dé fixe votre Lien de base. N’utilisez cette capacité qu’une fois par tentative de Trace.\nGagnez [1] chaque fois que vous utilisez avec succès la Maison des constructions de Madame Rousseau pour éviter une Trace.\nN’utilisez qu’une seule carte de Lien de base par tentative de Trace vous visant.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("roll_base_link_per_trace"),
            actionLabel: "Lancer un dé pour le Lien de base",
          },
        ],
      },
      de: {
        title: "Madame Rousseaus Haus der Konstrukte",
        rulesText:
          "[0]: Wirf einen Würfel. Das Würfelergebnis ist dein Basis-Link. Nutze diese Fähigkeit nur einmal pro Trace-Versuch.\nErhalte [1], wenn du mit dieser Karte erfolgreich einem Trace entgehst.\nVerwende bei jedem Trace-Versuch gegen dich nur eine Basis-Link-Karte.",
        capabilityText: [
          { capabilityKey: base, actionLabel: "Für den Basis-Link würfeln" },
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
          "docs/spoiler/chrysalid-matrix.md#cm-r026--madame-rousseaus-haus-der-konstrukte--madame-rousseaus-house-of-constructs (Chrysalid Matrix 1.1e2, Runner S. 3, Zeile 3, Spalte 2)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["base_link", "position", "random"],
      numeric: {
        installCost: 4,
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
        capabilityKey: base,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "trace_base_link_window",
        costs: [{ kind: "credit", amount: 0 }],
        limit: {
          kind: "one_base_link_card_per_trace_attempt",
          scope: "trace_attempt",
        },
        effects: [
          {
            kind: "roll_die_for_base_link",
            dieFaces: 6,
            rewardCreditsOnAvoidTrace: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r026",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R026",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
