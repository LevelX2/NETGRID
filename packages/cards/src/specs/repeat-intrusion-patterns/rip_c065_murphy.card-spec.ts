import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1303),
    title: "Murphy",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "On access, give a program 1 Murphy counter, except from Archives. If accessed from R&D, reveal Murphy to the Corp.\nWhen the Runner pays to use an ability of a marked program, roll once per Murphy counter. On any 5 or 6, trash the program.\nRunner, 1 action + [5]: Remove 1 Murphy counter.",
    localizations: {
      de: {
        title: "Murphy",
        rulesText:
          "Beim Zugriff: Lege 1 Murphy-Marker auf ein Programm, außer bei Zugriff aus dem Archiv. Zeige Murphy der Korp beim Zugriff aus F&E.\nBezahlt der Runner eine Fähigkeit eines markierten Programms, würfle je Murphy-Marker einmal. Bei einer 5 oder 6: Trashe das Programm.\nRunner, 1 Aktion + [5]: Entferne 1 Murphy-Marker.",
      },
      fr: {
        title: "Murphy",
        rulesText:
          "Lors d’un accès, placez 1 pion Murphy sur un programme, sauf si l’accès a lieu depuis les Archives. En cas d’accès depuis la R&D, révélez Murphy à la Corpo.\nLorsque le Runner paie pour utiliser une capacité d’un programme marqué, lancez un dé par pion Murphy. Si au moins un résultat est 5 ou 6, effacez le programme.\nRunner, 1 action + [5] : Retirez 1 pion Murphy.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "docs/spoiler/repeat-intrusion-patterns.md#rip-c065--murphy",
        note: "Original-PDF Korp S. 9, Zeile 1, Spalte 1. Marker gehören zur Installation. Beim Bezahlen einer Programmfähigkeit ein Würfel je Marker; ein Treffer triggert höchstens einmal Trash.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "virus", "ambush"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 1,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    accessEffects: [
      {
        capabilityKey: capabilityKey("choose_installed_runner_program_murphy_counter"),
        addressability: ["choice", "plan", "debug"],
        kind: "on_access",
        sourceZones: ["installed", "hq", "rd"],
        installedSourceActivation: "any_rez_state",
        revealIfAccessedFrom: ["rd"],
        visibility: "hidden_info_barrier",
        effects: [
          { kind: "choose_installed_runner_program_murphy_counter", amount: 1, visibility: "public" },
        ],
      },
    ],
  },
  planningAnnotations: { schemaVersion: "card-planning-annotations-v1", card: [], capabilities: [] },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c065",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C065",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
