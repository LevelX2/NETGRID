import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(655),
    title: "Layered Wall",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Layered Wall has +1 strength for each other piece of ice installed outside it on the same data fort.\n\n→ End the run.\n\n→ End the run.",
    flavorText: "What stood outside kept the pressure off the inside.",
    localizations: {
      fr: {
        title: "Mur stratifié",
        rulesText:
          "« Mur stratifié » gagne +1 en force pour chaque autre glace installée plus à l’extérieur sur le même fort de données.\n\n→ Mettez fin au piratage.\n\n→ Mettez fin au piratage.",
        flavorText: "Ce qui tenait dehors soulageait la pression à l’intérieur.",
      },
      de: {
        title: "Schichtwall",
        rulesText:
          "Schichtwall hat +1 Stärke für jedes andere ICE, das auf demselben Datenfort außerhalb von Schichtwall installiert ist.\n\n→ Beende den Run.\n\n→ Beende den Run.",
        flavorText: "Was draußen stand, hielt hier drinnen den Druck aus.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c14",
        note: "Studio revision 729d1d1a-911e-45ad-9491-7ea32de5cd60",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c14:10c282601d1c1c74ada79aeb46fb321bc8a87ccb1638e1a37c39e1f22b820510",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["wall"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 6,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 2 },
    },
    modifiers: [
      {
        kind: "ice_strength",
        operation: "increase",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_installed",
        visibility: "public",
        appliesTo: { side: "corp", cardType: "ice", sourceCardOnly: true },
        repeat: {
          kind: "for_each_installed_ice",
          scope: "outside_source_same_server",
          excludeSource: true,
        },
      },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("printed_subroutines_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
      {
        capabilityKey: capabilityKey("printed_subroutines_end_the_run_a"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c14",
      setId: "maintenance-window",
      collectorNumber: "MW-C14",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
