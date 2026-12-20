import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(54),
    title: "Sandbox Dig",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[3], [T]: Look at the top three cards stored in R&D.\n\n(Hidden resources are installed face down and enter the heap face up.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("trash_source_look_at_rd_top_three"),
        actionLabel: "Look at the top three cards of R&D",
      },
    ],
    localizations: {
      fr: {
        title: "Fouille en bac à sable",
        rulesText:
          "[3], [T] : Regardez les trois cartes du dessus de la R&D.\n\n(Les ressources cachées sont installées face cachée et arrivent dans le tas face visible.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trash_source_look_at_rd_top_three"),
            actionLabel: "Regarder les trois cartes du dessus de la R&D",
          },
        ],
      },
      de: {
        title: "Sandbox-Schürfung",
        rulesText:
          "[3], [T]: Sieh dir die obersten drei Karten von F&E an.\n\n(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trash_source_look_at_rd_top_three"),
            actionLabel: "Oberste drei F&E-Karten ansehen",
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
        reference: "onr_classic_050_sandbox-dig",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["hidden"],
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
        capabilityKey: capabilityKey("trash_source_look_at_rd_top_three"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_paid",
        costs: [
          {
            kind: "credit",
            amount: 3,
          },
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "private_look",
            zone: "rd",
            count: 3,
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
        role: "rnd_recon",
      },
      {
        kind: "line_support",
        lineKey: "runner.rnd_pressure",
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
      printingId: "onr_classic_050_sandbox-dig",
      setId: "classic",
      collectorNumber: "C050",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
