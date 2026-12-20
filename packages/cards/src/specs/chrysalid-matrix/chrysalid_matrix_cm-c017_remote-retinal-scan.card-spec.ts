import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1017),
    title: "Remote Retinal Scan",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "If Runner accesses Remote Retinal Scan, Runner may not run on this fort for the remainder of the turn.",
    localizations: {
      fr: {
        title: "Scan rétinien à distance",
        rulesText:
          "Si le Runner accède à « Scan rétinien à distance », il ne peut plus lancer de piratage contre ce fort jusqu’à la fin du tour.",
      },
      de: {
        title: "Remote Retinal Scan",
        rulesText:
          "Wenn der Runner auf Remote Retinal Scan zugreift, darf er bis zum Ende dieses Zuges keinen weiteren Run auf dieses Fort beginnen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-c017:6447103104c2e5974c4d012952d339b69a5e087b6d033cabb05ced64a0490f2e",
      },
      {
        source: "card_text",
        reference: "Chrysalid Matrix 1.1e2: CM-C017, Corp PDF page 2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ambush"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 1,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    accessEffects: [
      {
        capabilityKey: capabilityKey("access_fort_run_prohibition"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed", "hq", "rd", "archives"],
        installedSourceActivation: "any_rez_state",
        effects: [
          {
            kind: "prohibit_accessed_fort_runs_until_turn_end",
            visibility: "hidden_info_barrier",
          },
        ],
        visibility: "hidden_info_barrier",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "remote_upgrade_trap" },
      { kind: "strategic_role", role: "enabler" },
      { kind: "strategy_anchor", strategyKey: "corp.ambush_bluff" },
      {
        kind: "line_support",
        lineKey: "corp.ambush_bluff",
        support: "supports",
      },
      {
        kind: "tactic_interpretation",
        signal: "access.punish",
        use: "access.punish",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c017",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C017",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
