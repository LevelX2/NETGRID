import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1048),
    title: "Dumpster Cam",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you make a successful run on the Archives, give the Corp a Cam counter.\nThree or more Cam counters cause all discards from HQ to be face up.\nThe Corp may remove all Virus counters at any time, but must then forgo its next three actions.",
    localizations: {
      fr: {
        title: "Caméra de benne",
        rulesText:
          "Chaque fois que vous réussissez un piratage des Archives, donnez à la Corpo un pion Caméra.\nÀ partir de trois pions Caméra, toutes les cartes défaussées depuis le HQ le sont face visible.\nLa Corpo peut retirer tous les pions Virus à tout moment, mais doit alors renoncer à ses trois prochaines actions.",
      },
      de: {
        title: "Müllcontainerkamera",
        rulesText:
          "Gib der Korp jedes Mal einen Kameramarker, wenn du einen erfolgreichen Run auf das Archiv durchführst.\nBei mindestens drei Kameramarkern werden alle aus dem HQ abgeworfenen Karten offen abgelegt.\nDie Korp darf jederzeit alle Virus-Counter entfernen, muss dann aber auf ihre nächsten drei Aktionen verzichten.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r011--müllcontainerkamera--dumpster-cam (Chrysalid Matrix 1.1e2, Runner S. 2, Zeile 1, Spalte 2)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["virus"],
      numeric: {
        installCost: 2,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    virusCounter: {
      capabilityKey: capabilityKey("virus_counter"),
      addressability: ["plan", "action", "quote", "debug"],
      counterKind: "cam",
      publicLabel: "Cam-Counter",
      addOnSuccessfulRun: {
        server: "archives",
        timing: "run_success",
        counterScope: { kind: "shared_corp_pool" },
        amount: 1,
        visibility: "public",
      },
      continuousEffect: {
        kind: "reveal_corp_hq_discards_at_threshold",
        threshold: 3,
        visibility: "public",
      },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "build_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r011",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R011",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
