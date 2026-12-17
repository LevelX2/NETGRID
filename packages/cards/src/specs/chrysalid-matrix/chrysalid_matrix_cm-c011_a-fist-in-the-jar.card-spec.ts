import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1011),
    title: "A Fist in the Jar",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When Runner accesses A Fist in the Jar when it is installed, put a Jar counter in that fort if no fort contains already a Jar counter. Runner cannot run on any other fort than the one containing the Jar counter. Remove all Jar counters from the game when Runner makes a successful run on that fort.\nOnly one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.",
    localizations: {
      de: {
        title: "Die Faust im Glas",
        rulesText:
          "Greift der Runner auf diese installierte Karte zu und liegt noch in keinem Fort ein Glasmarker, lege einen Glasmarker in dieses Fort. Der Runner kann nur Runs auf das Fort mit dem Glasmarker durchführen. Sobald er einen erfolgreichen Run auf dieses Fort durchführt, entferne alle Glasmarker aus dem Spiel.\nEs darf jeweils nur eine einzigartige Karte desselben Namens im Spiel sein. Sind mehrere im Spiel, trashe alle bis auf eine.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "Chrysalid Matrix 1.1e2: CM-C011, Corp PDF page 2, row 1, column 2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ambush", "unique"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "corp" },
    accessEffects: [
      {
        capabilityKey: capabilityKey("access_persistent_fort_run_lock"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed"],
        installedSourceActivation: "any_rez_state",
        effects: [
          {
            kind: "lock_runs_to_accessed_fort_until_success",
            counterType: "jar",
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
      { kind: "plan_role", role: "remote_asset_trap" },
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
      printingId: "chrysalid_matrix_cm-c011",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C011",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
