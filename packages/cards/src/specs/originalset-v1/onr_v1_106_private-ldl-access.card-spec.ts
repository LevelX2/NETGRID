import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(318),
    title: "Private LDL Access",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“I dialed the wrong number.\nPlease don’t transfer me back.”",
    rulesText:
      "Make a run on HQ.\nIf successful, instead of accessing cards from HQ, treat the run as a successful run on R&D.",
    localizations: {
      fr: {
        title: "Accès LDL privé",
        flavorText: "« Faux numéro.\nNe me repassez surtout pas le standard. »",
        rulesText:
          "Effectuez un piratage sur le HQ.\nS’il réussit, n’accédez à aucune carte du HQ. Traitez plutôt ce piratage comme un piratage réussi sur la R&D.",
      },
      de: {
        title: "Privater LDL-Zugang",
        flavorText:
          "„Ich hab mich verwählt.\nBitte stellen Sie mich nicht zurück.“",
        rulesText:
          "Führe einen Run auf HQ durch.\nGreife bei einem erfolgreichen Run nicht auf Karten von HQ zu; behandle den Run stattdessen als erfolgreichen Run auf F&E.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_106_private-ldl-access",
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
      playCost: {
        kind: "fixed",
        credits: 0,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_make_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "central_server",
              server: "hq",
            },
            accessServerOverride: "rd",
            successfulRunServerOverride: "rd",
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "pressure_hq",
      },
      {
        kind: "plan_role",
        role: "pressure_rnd",
      },
      {
        kind: "strategic_role",
        role: "enabler",
      },
      {
        kind: "line_support",
        lineKey: "runner.rnd_pressure",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_106_private-ldl-access",
      setId: "originalset-v1",
      collectorNumber: "106",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
