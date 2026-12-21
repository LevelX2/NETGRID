import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(686),
    title: "Narcosis",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Overload: Just after passing rezzed ICE, if you broke all its subroutines (at least 1) during that encounter, 2 credits: Derez it. The run continues.\n\nMaintenance: 1 action + 1 credit.\n\n(Overload counter: no active abilities.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("derez_fully_broken_passed_ice"),
        actionLabel: "Narcosis: Derez the just-passed ice",
      },
    ],
    localizations: {
      fr: {
        title: "Narcose",
        rulesText:
          "Surcharge : Juste après avoir franchi une glace rezzée, si vous avez neutralisé toutes ses routines pendant cette rencontre (au moins 1), 2 crédits : Dérezzez-la. Le piratage continue.\n\nMaintenance : 1 action + 1 crédit.\n\n(Pion Surcharge : aucune capacité active.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("derez_fully_broken_passed_ice"),
            actionLabel: "Narcose : dérezzer la glace qui vient d’être franchie",
          },
        ],
      },
      de: {
        title: "Narkose",
        rulesText:
          "Überlastung: Direkt nach Passieren eines gerezzten ICE, dessen Subroutinen du in dieser Begegnung alle gebrochen hast (mindestens 1), 2 Credits: Derezze es. Der Run geht weiter.\n\nWartung: 1 Aktion + 1 Credit.\n\n(Überlastungsmarker: keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("derez_fully_broken_passed_ice"),
            actionLabel: "Narkose: Das gerade passierte ICE derezzen",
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
