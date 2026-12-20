import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(152),
    title: "Scaldan",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After each successful run on HQ, give the Corp a Scaldan counter. Each Scaldan counter forces the Corp to roll a die at the start of each of its turns. On a 5 or a 6, the Corp gains 1 Bad Publicity point.\n\n(The Corp may remove all Virus counters at any time, but must then forgo its next three actions. If the Corp has 7 or more Bad Publicity points, it loses the game, even if it fulfills victory conditions at the same time.)",
    localizations: {
      fr: {
        title: "Scaldan",
        rulesText:
          "Après chaque piratage réussi du HQ, donnez à la Corpo un pion Scaldan. Chaque pion Scaldan oblige la Corpo à lancer un dé au début de chacun de ses tours. Sur un 5 ou un 6, la Corpo gagne 1 point de mauvaise publicité.\n\n(La Corpo peut retirer tous les pions Virus à tout moment, mais doit alors renoncer à ses trois prochaines actions. Si elle a au moins 7 points de mauvaise publicité, elle perd la partie, même si elle remplit en même temps les conditions de victoire.)",
      },
      de: {
        title: "Scaldan",
        rulesText:
          "Nach jedem erfolgreichen Run auf HQ erhält die Korp einen Scaldan-Counter. Zu Beginn jedes ihrer Züge würfelt sie für jeden Scaldan-Counter: Bei einer 5 oder 6 erhält sie 1 Schlechte Publicity.\n\n(Die Korp darf jederzeit alle Virus-Counter entfernen; dafür setzt sie ihre nächsten drei Aktionen aus. Ab 7 Schlechter Publicity verliert sie, auch bei gleichzeitig erfüllter Siegbedingung.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_094_scaldan",
      },
      {
        source: "project_ruling",
        reference:
          "docs/architecture/deck-library/format-validation.md#quellengebundene-regeln",
        note: "Classic rule revision classic-2026-12-06, sourced from TRQ 9: https://www.arasaka.de/content/articles/trq/trq09/article1.html. Format restrictions and general errata remain distinct.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    unique: {
      kind: "unique_by_title",
      controller: "runner",
      onlyInFormats: ["revised_constructed"],
    },
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["bad_publicity", "random", "virus"],
      numeric: {
        installCost: 3,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    virusCounter: {
      capabilityKey: capabilityKey("hq_success_add_scaldan_counter"),
      addressability: ["plan", "action", "quote", "debug"],
      counterKind: "scaldan",
      addOnSuccessfulRun: {
        server: "hq",
        counterScope: { kind: "shared_corp_pool" },
        amount: 1,
        visibility: "public",
      },
      startOfCorpTurn: {
        kind: "roll_per_counter_add_bad_publicity",
        counterSource: "corp_purgeable_runner_virus_counter",
        dieSize: 6,
        successDieValues: [5, 6],
        amountPerSuccess: 1,
        visibility: "public",
      },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "safe_probe_run",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_094_scaldan",
      setId: "proteus",
      collectorNumber: "P094",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
