import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1029),
    title: "Leech",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "On each rez, put 2 Leech counters here.\nEach Leech counter gives its host −1 strength.\nOn a successful pass, remove 1 Leech counter here. Put 1 on an icebreaker used in the encounter, if any, unless the Runner pays 3 credits or forgoes their next action.\nNo Leech counters: Trash this ice (cannot be prevented).\n→ End the run.",
    localizations: {
      fr: {
        title: "Sangsue",
        rulesText:
          "À chaque rez, placez 2 marqueurs Sangsue sur cette glace.\nChaque marqueur Sangsue donne −1 en force à la carte qui le porte.\nSi le Runner franchit cette glace avec succès, retirez-en 1 marqueur Sangsue. Placez-en 1 sur un brise-glace utilisé pendant la rencontre, s’il y en a un, sauf si le Runner paie 3 crédits ou renonce à sa prochaine action.\nSans marqueur Sangsue, effacez cette glace. Cet effacement ne peut pas être prévenu.\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Blutegel",
        rulesText:
          "Bei jedem Rez: 2 Egelmarker darauf.\nJe Egelmarker: −1 Stärke für den Träger.\nBei erfolgreichem Passieren: Entferne hier 1 Egelmarker. Lege 1 auf einen dabei benutzten Icebreaker, falls vorhanden, außer der Runner zahlt 3 Credits oder lässt seine nächste Aktion aus.\nOhne Egelmarker: Trashe dieses ICE (unverhinderbar).\n→ Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=4",
        note: "CM-C029; Chrysalid Matrix v1.1e2, Seite 4, Zeile 1, Spalte 2. Originalbindung 8952d1dea26e01a6a0990dfdce8fa2d760fc12fa8d31a68700b1e582b13612d4.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-c029:cc3d206c073c223ea2994aaebb113a35be05f8b136fb1a39783ddd40608114b5",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 6,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 2 },
    },
    lifecycle: {
      on_rez: [
        {
          kind: "add_counters_to_source",
          counterType: "leech",
          amount: 2,
          visibility: "public",
        },
      ],
    },
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("pass_strength_counter_transfer"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "transfer_strength_counter_after_pass",
        timing: "after_runner_passes_this_ice",
        counterType: "leech",
        removeAmount: 1,
        transferAmount: 1,
        counterEffect: {
          kind: "ice_and_icebreaker_strength",
          amountPerCounter: -1,
        },
        alternatives: { credits: 3, forgoNextAction: true },
        onEmpty: "trash_unpreventably",
        visibility: "public",
      },
    ],
    printedSubroutines: [
      {
        kind: "end_the_run",
        capabilityKey: capabilityKey("end_the_run"),
        addressability: ["action", "quote", "debug"],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c029",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C029",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
