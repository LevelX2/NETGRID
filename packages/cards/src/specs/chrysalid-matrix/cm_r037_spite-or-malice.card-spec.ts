import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1074),
    title: "Spite or Malice?",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run. If run is successful, do not access cards. Instead, you may either pay [X] to remove X counters on a rezzed piece of ice on this fort, or move any number of advancement counters from a card installed in this fort to another installed card of the Corp’s choice, and that can be advanced; if there is no such card, then you may pay two times [X] to remove X advancement counters on this card.",
    localizations: {
      fr: {
        title: "Par dépit ou par malice ?",
        rulesText:
          "Effectuez un piratage. S’il réussit, n’accédez à aucune carte. À la place, vous pouvez payer [X] pour retirer X pions d’une glace rezzée de ce fort, ou déplacer autant de pions Avancement que vous le souhaitez d’une carte installée dans ce fort vers une autre carte installée que la Corpo choisit et qui peut être avancée. Si aucune autre carte ne convient, vous pouvez payer deux fois [X] pour retirer X pions Avancement de la carte d’origine.",
      },
      de: {
        title: "Trotz oder Tücke?",
        rulesText:
          "Führe einen Run durch. Bei Erfolg kein Zugriff. Stattdessen darfst du für [X] X Marker von einem gerezzten ICE am Fort entfernen oder beliebig viele Entwicklungsmarker von einer Karte im Fort auf eine andere installierte, entwickelbare Karte nach Wahl der Korp verschieben. Fehlt ein solches Ziel, darfst du für zweimal [X] X Entwicklungsmarker von der ersten Karte entfernen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf#page=5",
        note: "CM-R037; Chrysalid Matrix v1.1e2, Seite 5, Zeile 1, Spalte 1; Lesefehler 'or the Corp’s choice' als 'of the Corp’s choice' gemäß Arbeitsauftrag geklärt.",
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
        capabilityKey: capabilityKey("successful_run_counter_sabotage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            successfulRunAccessReplacement: "successful_run_counter_sabotage",
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "ice_sabotage" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r037",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R037",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
