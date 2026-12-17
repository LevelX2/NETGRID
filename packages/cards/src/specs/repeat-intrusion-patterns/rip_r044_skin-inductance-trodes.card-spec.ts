import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const protectedRun = capabilityKey("trash_protected_run");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1279),
    title: "Skin Inductance 'Trodes",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      { capabilityKey: protectedRun, actionLabel: "Make a protected run" },
    ],
    rulesText:
      "A, T: Make a run. During this run ignore all AP subroutines, Net and brain damage; all ice you encounter is +2 strength.",
    localizations: {
      de: {
        title: "Hautinduktionselektroden",
        capabilityText: [
          {
            capabilityKey: protectedRun,
            actionLabel: "Geschützten Run starten",
          },
        ],
        rulesText:
          "A, T: Führe einen Run durch. Ignoriere während dieses Runs alle AP-Subroutinen sowie Netzwerk- und Hirnschaden. Jedes ICE, dem du begegnest, hat +2 Stärke.",
      },
      fr: {
        title: "Électrodes à induction cutanée",
        capabilityText: [
          {
            capabilityKey: protectedRun,
            actionLabel: "Lancer un piratage protégé",
          },
        ],
        rulesText:
          "A, T : Lancez un piratage. Pendant celui-ci, ignorez toutes les sous-routines AP ainsi que les dégâts réseau et cérébraux. Chaque glace rencontrée gagne +2 en force.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r044--hautinduktionselektroden--skin-inductance-trodes",
        note: "Original-PDF S. 6, Zeile 1, Spalte 4. A und Trash sind Kosten. Alles auf AP-ICE wird ignoriert; reiner Netz- und Hirnschaden wird unabhängig von der Quelle ignoriert. Fleischschaden und andere Nicht-AP-Effekte bleiben. Die rechnerische App-ID 1221 ist belegt.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 1,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: protectedRun,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "trash_source", amount: 1 },
        ],
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            encounterIceStrengthDelta: 2,
            ignoreApSubroutinesAndNetCoreDamage: true,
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
      printingId: "repeat_intrusion_patterns_rip-r044",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R044",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
