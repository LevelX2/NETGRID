import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1318),
    title: "Möbius",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ The Runner loses up to 2 credits.\n→ Only during the first encounter with this Möbius this run, the Runner must jack out or continue the run before the outermost ICE on this data fort. If they go back, immediately end this encounter without resolving its remaining subroutine.\n→ End the run.",
    localizations: {
      fr: {
        title: "Möbius",
        rulesText:
          "→ Le Runner perd jusqu’à 2 crédits.\n→ Uniquement à la première rencontre avec cet exemplaire de « Möbius » durant ce piratage, le Runner doit se déconnecter ou reprendre le piratage devant la glace la plus externe de ce fort. Dans ce dernier cas, terminez aussitôt la rencontre sans résoudre la dernière routine.\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Möbius",
        rulesText:
          "→ Der Runner verliert bis zu 2 Credits.\n→ Bei der ersten Begegnung mit diesem Möbius in diesem Run muss der Runner den Run abbrechen oder ihn vor dem äußersten ICE desselben Forts fortsetzen. Kehrt er zurück, endet diese Begegnung sofort und die nächste Subroutine wird übersprungen.\n→ Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "maintenance-window-166:847233424b09f75f301362ba7086cfe38c5f5eaf:E3",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["code_gate", "deflector"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 9,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 5 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("runner_lose_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_lose_credits",
        amount: 2,
      },
      {
        capabilityKey: capabilityKey("first_encounter_outermost_rewind"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "first_encounter_outermost_rewind",
      },
      {
        capabilityKey: capabilityKey("end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "strategic_role", role: "tax_tool" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c80",
      setId: "maintenance-window",
      collectorNumber: "MW-C80",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
