import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(686),
    title: "Polymorph",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Overload: Immediately after passing rezzed ice whose subroutines (at least one) you broke in their entirety during that encounter, 2 credits: Derez that ice. The run continues. Bypassing or merely passing is not sufficient.\n\nMaintenance: 1 action + 1 credit: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("derez_fully_broken_passed_ice"),
        actionLabel: "Polymorph: Derez the just-passed ice",
      },
    ],
    localizations: {
      de: {
        title: "Polymorph",
        rulesText:
          "Überlastung: Unmittelbar nachdem du ein gerezztes ICE passiert hast, dessen sämtliche Subroutinen (mindestens eine) du in dieser Begegnung gebrochen hast, 2 Credits: Derezze dieses ICE. Der Run geht weiter. Umgehen oder bloßes Passieren genügt nicht.\n\nWartung: 1 Aktion + 1 Credit: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("derez_fully_broken_passed_ice"),
            actionLabel: "Polymorph: Das gerade passierte ICE derezzen",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r32:5817bb57cc3a4e27a9d08516e16b49110b62ba8faf1cb4c46514221e4a4edf16",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 3,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    maintenance: {
      repair: {
        actions: 1,
        credits: 1,
        timing: "owner_main_outside_run",
      },
    },
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("derez_fully_broken_passed_ice"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "derez_fully_broken_passed_ice",
      cost: { kind: "credit", amount: 2, enterMaintenance: true },
      timing: "after_passing_fully_broken_ice",
      target: "that_ice",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "ice_sabotage" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r32",
      setId: "maintenance-window",
      collectorNumber: "MW-R32",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
