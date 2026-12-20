import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1070),
    title: "Sympathetic Vibrations",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if you have made a successful run on HQ this turn. Pay the rez cost of a piece of rezzed ice to derez it and all rezzed copies of that ice for the remainder of the turn. At the end of the turn, the Corp may rez all of the ice derezzed in this way at no cost.",
    localizations: {
      fr: {
        title: "Vibrations de résonance",
        rulesText:
          "Ne jouez cette carte que si vous avez réussi un piratage du HQ ce tour-ci. Payez le coût de rez d’une glace rezzée pour la dérezzer ainsi que tous ses exemplaires rezzés jusqu’à la fin du tour. À la fin du tour, la Corpo peut rezzer gratuitement toutes les glaces ainsi dérezzées.",
      },
      de: {
        title: "Resonanzschwingungen",
        rulesText:
          "Spiele diese Karte nur, wenn du in diesem Zug einen erfolgreichen Run auf HQ durchgeführt hast. Zahle die Rezkosten eines gerezzten ICE, um es und alle gerezzten Kopien dieses ICE für den Rest des Zuges zu derezzen. Am Ende des Zuges darf die Korp alle so derezzten ICE kostenlos rezzen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf#page=4",
        note: "CM-R033; Chrysalid Matrix v1.1e2, Seite 4, Zeile 2, Spalte 3; DE/EN aus docs/spoiler/chrysalid-matrix.md.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sabotage"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 1 },
      strength: { kind: "not_applicable" },
    },
    runnerEventTargetedEffect: {
      capabilityKey: capabilityKey("temporarily_derez_rezzed_ice_by_title"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "temporarily_derez_rezzed_ice_by_title",
      prerequisite: "successful_hq_run_this_turn",
      targetCost: "target_rez_cost",
      expiry: "runner_turn_end_optional_free_rez",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "ice_sabotage" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r033",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R033",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
