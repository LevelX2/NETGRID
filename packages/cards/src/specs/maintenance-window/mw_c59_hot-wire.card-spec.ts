import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1218),
    title: "Hot Wire",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the beginning of each encounter with this ICE, you may give it +3 strength for this encounter. If you do, place 1 wear counter on this ICE at the end of this encounter.\n\n→ Do 2 Net damage.\n→ End the run.",
    localizations: {
      fr: {
        title: "Fil sous tension",
        rulesText:
          "Au début de chaque rencontre avec cette glace, vous pouvez lui donner +3 en force pour cette rencontre. Si vous le faites, placez 1 marqueur de tension sur cette glace à la fin de cette rencontre.\n\n→ Infligez 2 dégâts réseau.\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Glühdraht",
        rulesText:
          "Zu Beginn jeder Begegnung mit diesem ICE darfst du ihm für diese Begegnung +3 Stärke geben. Wenn du das tust, lege am Ende dieser Begegnung 1 Verschleißmarker auf dieses ICE.\n\n→ Verursache 2 Netzwerkschaden.\n→ Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-7cc1cd69-ee20-40d1-8249-1af17d8d4b6d:b9f11c137c5fae349e4cdbf81e40e16c7548581d4fcf2dccd9b90e61f6da0097",
      },
      {
        source: "project_ruling",
        reference: "docs/architecture/card-rules/ice-strain.md",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["wall", "ap"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 5,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 3 },
    },
    iceEncounter: {
      capabilityKey: capabilityKey("encounter_strength_with_strain"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "optional_strength_with_encounter_end_counter",
      effect: {
        kind: "add_current_encounter_ice_strength",
        target: "encountered_ice",
        amount: 3,
        expires: "encounter_end",
        encounterEndCounter: {
          counterType: "strain",
          amount: 1,
          counterEffect: {
            kind: "ice_strength",
            amountPerCounter: -1,
            minimumStrength: 0,
          },
        },
        visibility: "public",
      },
      visibility: "public",
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_damage_net"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: 2,
        preventable: true,
      },
      {
        capabilityKey: capabilityKey("subroutine_end_the_run"),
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
      { kind: "plan_role", role: "protect_remote" },
      { kind: "strategic_role", role: "tax_tool" },
      {
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c59",
      setId: "maintenance-window",
      collectorNumber: "MW-C59",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
