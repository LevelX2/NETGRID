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
      "Immediately after you pass a rezzed piece of ice whose subroutines (at least one) you broke in their entirety during that encounter, you may pay 2 credits and put Polymorph into maintenance as costs: Derez that ice. The run continues. Bypassing or merely passing the ice is not sufficient.\n\nRepair — Only while Polymorph is in maintenance, during your main phase outside a run: Spend an action and 1 credit to end Polymorph's maintenance.",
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
          "Unmittelbar nachdem du ein gerezztes ICE passiert hast, dessen sämtliche Subroutinen (mindestens eine) du in dieser Begegnung gebrochen hast, darfst du 2 Credits bezahlen und Polymorph als Kosten in Wartung versetzen: Derezze dieses ICE. Der Run wird fortgesetzt. Umgehen oder bloßes Passieren genügt nicht.\n\nReparatur — Nur während Polymorph in Wartung ist, in deinem Hauptzug außerhalb eines Runs: Bezahle eine Aktion und 1 Credit, um die Wartung von Polymorph zu beenden.",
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
