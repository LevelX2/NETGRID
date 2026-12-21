import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1025),
    title: "Acid Wall",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "On each rez, put 2 Acid counters here.\nEach Acid counter gives its host −1 strength.\nOn a successful pass, remove 1 Acid counter here. Put 1 on an icebreaker used in the encounter, if any, unless the Runner pays 3 credits or forgoes their next action.\nNo Acid counters: Trash this ice (cannot be prevented).\n→ End the run.",
    localizations: {
      fr: {
        title: "Mur d’acide",
        rulesText:
          "À chaque rez, placez 2 pions Acide sur cette glace.\nChaque pion Acide donne −1 en force à son hôte.\nSi le Runner franchit cette glace, retirez-en 1 pion Acide. Placez-en 1 sur un brise-glace utilisé ici, si possible, sauf si le Runner paie 3 crédits ou renonce à sa prochaine action.\nSi cette glace n’a plus de pion Acide, effacez-la. Cet effacement ne peut pas être prévenu.\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Säurewand",
        rulesText:
          "Lege bei jedem Rez 2 Säuremarker auf dieses ICE. Jeder senkt die Stärke seines Trägers um 1.\nPassiert der Runner dieses ICE, entferne hier 1 Säuremarker. Lege 1 auf einen dabei genutzten Icebreaker, falls möglich, außer der Runner zahlt 3 Credits oder verzichtet auf seine nächste Aktion.\nOhne Säuremarker wird dieses ICE getrasht. Das lässt sich nicht verhindern.\n→ Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=3",
        note: "CM-C025, Seite 3, Zeile 3, Spalte 1; Chrysalid Matrix v1.1e2.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-c025:a2bcba2ea2128e5d06cd993a8a7572f66c7d548b3d946b773c2e63ab8bcb6b75",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["wall"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 6,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 3,
      },
    },
    lifecycle: {
      on_rez: [
        {
          kind: "add_counters_to_source",
          counterType: "acid",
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
        counterType: "acid",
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
        capabilityKey: capabilityKey("end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      { kind: "plan_role", role: "protect_remote" },
      { kind: "strategic_role", role: "tax_tool" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c025",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C025",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
