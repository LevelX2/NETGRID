import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(729),
    title: "Barn Owl",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ Trace 4: If successful, the Runner takes 1 tag.\n→ End the run.",
    flavorText:
      "“Something rustled on the line.\nThat’s when I realized I was the mouse.”",
    localizations: {
      fr: {
        title: "Chouette effraie",
        rulesText:
          "→ Trace 4 : si la Trace réussit, le Runner reçoit 1 tag.\n→ Mettez fin au piratage.",
        flavorText: "« Quelque chose a bruissé sur la ligne.\nC’est là que j’ai compris que la souris, c’était moi. »",
      },
      de: {
        title: "Schleiereule",
        rulesText:
          "→ Aufspüren 4: Bei Erfolg erhält der Runner 1 Tag.\n→ Beende den Run.",
        flavorText:
          "„Es raschelte in der Leitung.\nDa begriff ich, dass ich die Maus war.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-158e6bc3-367b-4c4a-9d7b-0df1c7272e44:dfa49b08c09be3dfed038b9aaffa4ce72211292be3f914934726b5e66dd5be1e",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sentry", "bloodhound"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 3 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("printed_subroutines_trace"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trace",
        traceLimit: 4,
        onSuccess: [
          {
            kind: "add_tags",
            recipient: "runner",
            amount: 1,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey("printed_subroutines_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c58",
      setId: "maintenance-window",
      collectorNumber: "MW-C58",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
