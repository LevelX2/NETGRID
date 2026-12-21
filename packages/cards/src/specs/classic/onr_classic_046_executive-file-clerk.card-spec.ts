import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(50),
    title: "Executive File Clerk",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[2], [T]: Look at all cards stored in HQ.\n\n(Hidden resources are installed face down and enter the heap face up.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("trash_source_look_at_hq"),
        actionLabel: "Look at HQ",
      },
    ],
    localizations: {
      fr: {
        title: "Archiviste de direction",
        rulesText:
          "[2], [T] : Regardez toutes les cartes conservées dans le HQ.\n\n(Les ressources cachées sont installées face cachée et arrivent dans le tas face visible.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trash_source_look_at_hq"),
            actionLabel: "Regarder les cartes du HQ",
          },
        ],
      },
      de: {
        title: "Chefarchivar",
        rulesText:
          "[2], [T]: Sieh dir alle Karten in HQ an.\n\n(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trash_source_look_at_hq"),
            actionLabel: "HQ ansehen",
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
        reference: "onr_classic_046_executive-file-clerk",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["connection", "hidden"],
      numeric: {
        installCost: 0,
        memoryCost: null,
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
    abilities: [
      {
        capabilityKey: capabilityKey("trash_source_look_at_hq"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_paid",
        costs: [
          {
            kind: "credit",
            amount: 2,
          },
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "private_look",
            zone: "hq",
            count: "all",
            visibility: "hidden_info_barrier",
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
        kind: "strategic_role",
        role: "enabler",
      },
      {
        kind: "line_support",
        lineKey: "runner.hq_pressure",
        support: "supports",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "reserve_risk",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_046_executive-file-clerk",
      setId: "classic",
      collectorNumber: "C046",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
