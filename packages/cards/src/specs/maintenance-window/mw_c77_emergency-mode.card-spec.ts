import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1254),
    title: "Emergency Mode",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After your first normal maintenance action on your turn, you may remove 1 wear counter from 1 ICE you control at this fort.\n→ The Runner loses 2 credits or all remaining credits if fewer.\n→ End the run.\n→ End the run.",
    localizations: {
      fr: {
        title: "Mode d’urgence",
        rulesText:
          "Après votre première action de Maintenance normale pendant votre tour, vous pouvez retirer 1 marqueur de tension de 1 glace que vous contrôlez à ce fort.\n→ Le Runner perd 2 crédits, ou tous ses crédits s’il en a moins.\n→ Mettez fin au piratage.\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Notbetrieb",
        rulesText:
          "Nach deiner ersten normalen Wartung in deinem Zug darfst du 1 Verschleißmarker von 1 eigenen ICE an diesem Fort entfernen.\n→ Der Runner verliert 2 Credits, soweit vorhanden.\n→ Beende den Run.\n→ Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [{ source: "card_text", reference: "mw_c77_emergency_mode" }],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["code_gate"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 9,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 6 },
    },
    corpMaintenance: {
      capabilityKey: capabilityKey("first_normal_maintenance_repair_fort"),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      kind: "first_normal_maintenance_repair_fort",
      amount: 1,
      visibility: "public",
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_runner_lose_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_lose_credits",
        amount: 2,
      },
      {
        capabilityKey: capabilityKey("subroutine_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
      {
        capabilityKey: capabilityKey("subroutine_end_the_run_second"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "strategic_role", role: "tax_tool" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c77",
      setId: "maintenance-window",
      collectorNumber: "MW-C77",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
