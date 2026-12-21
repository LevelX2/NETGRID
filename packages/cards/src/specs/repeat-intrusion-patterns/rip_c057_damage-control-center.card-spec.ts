import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1295),
    title: "Damage Control Center",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[2]: Remove a virus counter of the Runner's choice.\n[4]: Prevent the Runner from trashing a piece of ice.\nA,A: Install 3 cards.\nIf a Runner trashes Damage Control Center, remove up to 4 Bad Publicity points.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("runner_choose_public_virus_counter"),
        actionLabel: "Have the Runner choose a virus counter",
      },
      {
        capabilityKey: capabilityKey("corp_install_three_hq_cards"),
        actionLabel: "Install three cards",
      },
    ],
    localizations: {
      de: {
        title: "Zentrale für Schadensbegrenzung",
        capabilityText: [
          {
            capabilityKey: capabilityKey("runner_choose_public_virus_counter"),
            actionLabel: "Runner einen Virus-Counter wählen lassen",
          },
          {
            capabilityKey: capabilityKey("corp_install_three_hq_cards"),
            actionLabel: "Drei Karten installieren",
          },
        ],
        rulesText:
          "[2]: Entferne einen Virus-Counter nach Wahl des Runners.\n[4]: Verhindere, dass der Runner ein ICE trasht.\nA, A: Installiere 3 Karten.\nTrasht ein Runner diese Node, entferne bis zu 4 Punkte schlechte Publicity.",
      },
      fr: {
        title: "Centre de gestion de crise",
        rulesText:
          "[2] : Retirez un pion Virus choisi par le Runner.\n[4] : Empêchez le Runner d’effacer une glace.\nA, A : Installez 3 cartes.\nSi le Runner efface Centre de gestion de crise, retirez jusqu’à 4 points de Mauvaise publicité.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("runner_choose_public_virus_counter"),
            actionLabel: "Laisser le Runner choisir un pion Virus",
          },
          {
            capabilityKey: capabilityKey("corp_install_three_hq_cards"),
            actionLabel: "Installer trois cartes",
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
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c057--zentrale-für-schadensbegrenzung--damage-control-center",
        note: "Original-PDF Korp S. 8, Zeile 1 Spalte 1. Markerwahl durch den Runner, zielgebundene ICE-Prävention, drei regulär bezahlte Installationen ohne zusätzliche Aktionen und Trash-Reaktion nur nach echtem Runner-Trash.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "ai"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: 1,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    corpDamageControl: {
      preventRunnerIceTrashCredits: 4,
      runnerTrashBadPublicityLimit: 4,
    },
    abilities: [
      {
        kind: "activated",
        capabilityKey: capabilityKey("runner_choose_public_virus_counter"),
        addressability: ["action", "choice", "plan", "debug"],
        timing: "corp_paid",
        additionalTimings: [
          { timing: "corp_during_run" },
          { timing: "corp_encounter" },
        ],
        costs: [{ kind: "credit", amount: 2 }],
        effects: [
          { kind: "runner_choose_public_virus_counter", visibility: "public" },
        ],
      },
      {
        kind: "activated",
        capabilityKey: capabilityKey("corp_install_three_hq_cards"),
        addressability: ["action", "choice", "plan", "debug"],
        timing: "corp_main",
        costs: [{ kind: "action", amount: 2 }],
        effects: [
          {
            kind: "corp_install_hq_in_sequence",
            count: 3,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c057",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C057",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
