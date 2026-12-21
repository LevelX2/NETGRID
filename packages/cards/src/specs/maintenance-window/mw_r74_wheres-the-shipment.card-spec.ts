import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1248),
    title: "Where’s the Shipment?",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run. If successful, gain 2 credits. Then you may salvage 1 face-up spare part from either side, on any fort or in a score area, to gain 1 additional credit. Put that part face up in its owner’s Archives or heap without trashing it.",
    localizations: {
      fr: {
        title: "Où est la livraison ?",
        rulesText:
          "Effectuez un piratage. S’il réussit, gagnez 2 crédits. Vous pouvez ensuite récupérer 1 pièce de rechange face visible de l’un ou l’autre camp, sur n’importe quel fort ou dans une zone de score, pour gagner 1 crédit supplémentaire. Placez la pièce face visible dans les Archives ou le tas de son propriétaire sans l’effacer.",
      },
      de: {
        title: "Wo ist die Lieferung?",
        rulesText:
          "Führe einen Run durch. Erhalte bei Erfolg 2 Credits. Du darfst dann 1 offenes Ersatzteil einer beliebigen Seite verwerten, um 1 zusätzlichen Credit zu erhalten. Lege das Teil offen ins Archiv beziehungsweise in die Runner-Ablage. Das zählt nicht als Trashen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-bad03f69-9681-4f8d-8b1f-52d3ca720d3a:13617be9c64583ed453520ad4907585ad906cfc0c559ea1db3a7f79bab8a2199",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sabotage"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("successful_run_spare_part_return"),
        addressability: ["plan", "action", "choice", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            successfulRunBeforeAccessCreditGain: 2,
            successfulRunReturnSparePart: {
              kind: "salvage_public_spare_part",
              credits: 1,
            },
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "safe_probe_run" },
      { kind: "plan_role", role: "contest_remote" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r74",
      setId: "maintenance-window",
      collectorNumber: "MW-R74",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
