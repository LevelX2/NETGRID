import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1196),
    title: "Bypass Code",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Select a piece of ice on a data fort, and make a run on that data fort. During that run the Corp may not rez the selected ice.",
    localizations: {
      de: {
        title: "Umgehungscode",
        rulesText:
          "Wähle ein ICE an einem Datenfort und führe einen Run auf dieses Datenfort durch. Während dieses Runs darf die Korp das gewählte ICE nicht rezzen.",
      },
      fr: {
        title: "Code de contournement",
        rulesText:
          "Choisissez une glace sur un fort de données et effectuez un piratage contre ce fort. Pendant ce piratage, la Corpo ne peut pas rezzer la glace choisie.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r019--umgehungscode--bypass-code",
        note: "RIP-R019, PDF S. 3. Der Run beginnt auf dem Fort der gewählten ICE-Installation. Kein Derezz, kein Bypass. Der Preis und die Auswahl stehen vor Runbeginn fest.",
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
      playCost: { kind: "fixed", credits: 6 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("make_run_with_chosen_ice_rez_lock"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            lockChosenIceRezForRun: true,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "strategy_anchor", strategyKey: "runner.run_event_tempo" },
      { kind: "plan_role", role: "safe_probe_run" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r019",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R019",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
