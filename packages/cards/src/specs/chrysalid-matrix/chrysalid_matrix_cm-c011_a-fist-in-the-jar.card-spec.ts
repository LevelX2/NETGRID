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
      "When Runner accesses this installed card, place a Jar counter in its fort if no fort has one. Runner may run only on the marked fort. On a successful run there, remove all Jar counters from the game.\nOnly one unique card per title may be in play. Trash all extra copies.",
    localizations: {
      fr: {
        title: "Un poing dans le bocal",
        rulesText:
          "Lorsque le Runner accède à cette carte installée, placez un marqueur Bocal dans son fort si aucun fort n’en contient. Le Runner ne peut effectuer de piratage que contre le fort marqué. Lors d’un piratage réussi sur ce fort, retirez de la partie tous les marqueurs Bocal.\nUne seule carte unique de chaque titre peut être en jeu. Effacez toutes les copies supplémentaires.",
      },
      de: {
        title: "Die Faust im Glas",
        rulesText:
          "Beim Zugriff auf diese installierte Karte lege einen Glasmarker ins Fort, falls noch kein Fort einen hat. Der Runner darf nur das markierte Fort angreifen. Bei einem erfolgreichen Run darauf entferne alle Glasmarker aus dem Spiel.\nNur eine einzigartige Karte je Titel im Spiel. Trashe alle überzähligen Kopien.",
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
