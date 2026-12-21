import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const run = capabilityKey("on_play_borrow_credits_make_run_repay_afterwards");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1197),
    title: "Celeritine™ Booster",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain [6] and make a run. After that run is completed, return [6] to the bank and suffer 1 meat damage; this damage cannot be prevented.",
    localizations: {
      de: {
        title: "Celeritine™-Booster",
        rulesText:
          "Erhalte [6] und führe einen Run durch. Gib nach Abschluss dieses Runs [6] an die Bank zurück und erleide 1 Fleischschaden. Dieser Schaden kann nicht verhindert werden.",
      },
      fr: {
        title: "Booster Celeritine™",
        rulesText:
          "Gagnez [6] et effectuez un piratage. Une fois ce piratage terminé, rendez [6] à la banque et subissez 1 dégât physique. Ce dégât ne peut pas être prévenu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r020--celeritine-booster--celeritine-booster",
        note: "Original-PDF S. 3, Zeile 1, Spalte 4. Normale flüssige Credits. Der volle Nennbetrag wird nach jedem Ende dieses Runs fällig, nicht nur der unverbrauchte Rest. Ohne Deckung wird der verfügbare normale Bestand bis auf 0 zurückgegeben; die Karte druckt keine spätere Schuld und keinen zusätzlichen Schaden wegen fehlender Deckung.",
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
        capabilityKey: run,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 6,
            visibility: "public",
          },
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            runnerCreditRepaymentAtRunEnd: {
              credits: 6,
              unpreventableMeatDamage: 1,
            },
            visibility: "public",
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
      printingId: "repeat_intrusion_patterns_rip-r020",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R020",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
