import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1202),
    title: "Exposure Run",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run on a subsidiary fort. When you encounter AP ice or access an Ambush during the run, gain [2] for each Media or Rockerboy Cyberpunk Resource you have in play.",
    localizations: {
      de: {
        title: "Enthüllungsrun",
        rulesText:
          "Führe einen Run auf ein Neben-Datenfort durch. Wenn du während des Runs einem AP-ICE begegnest oder auf einen Hinterhalt zugreifst, erhalte [2] für jede deiner Cyberpunk-Ressourcen im Spiel mit dem Untertyp Medien oder Rockerboy.",
      },
      fr: {
        title: "Piratage d’investigation",
        rulesText:
          "Effectuez un piratage contre un fort secondaire. Lorsque vous rencontrez une glace AP ou accédez à une Embuscade pendant ce piratage, gagnez [2] pour chaque ressource Cyberpunk Médias ou Rockerboy que vous avez en jeu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r025--enthüllungsrun--exposure-run",
        note: "RIP-R025, Original-PDF S. 4, Zeile 1 Spalte 1. Bei jeder tatsächlichen AP-Begegnung oder jedem tatsächlichen Hinterhalt-Zugriff zählen die zu diesem Zeitpunkt im Spiel befindlichen Medien- und Rockerboy-Cyberpunk-Ressourcen. Zwei passende Untertypen zählen dieselbe Ressource nicht doppelt.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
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
        capabilityKey: capabilityKey(
          "on_play_remote_run_with_crew_occurrence_payout",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server", remoteOnly: true },
            crewOccurrencePayout: {
              creditsPerResource: 2,
              eligibleResourceSubtypes: ["media", "rockerboy"],
            },
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "pressure_remote" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r025",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R025",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
