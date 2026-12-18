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
      de: {
        title: "Möbius",
        rulesText:
          "→ Der Runner verliert bis zu 2 Credits.\n→ Nur bei der ersten Begegnung mit diesem Möbius im laufenden Run muss der Runner ausstöpseln oder diesen Run vor dem äußersten ICE desselben Forts fortsetzen. Beim Zurückspringen endet die aktuelle Begegnung sofort. Überspringe die verbleibende Subroutine dieser Begegnung.\n→ Beende den Run.",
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
