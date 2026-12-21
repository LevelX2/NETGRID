import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1007),
    title: "Background Profiler",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("pay_five_tag_tagged_runner"),
        actionLabel: "Give the tagged Runner 1 tag",
      },
      {
        capabilityKey: capabilityKey("action_expose_concealed_runner_resource"),
        actionLabel: "Expose a hidden resource",
      },
    ],
    rulesText:
      "You cannot rez Background Profiler unless Runner is tagged.\n[5]: Give Runner a tag. You cannot use this ability unless Runner is tagged.\nA: Expose a hidden resource.",
    localizations: {
      fr: {
        title: "Profilage des antécédents",
        rulesText:
          "Vous ne pouvez rezzer « Profilage des antécédents » que si le Runner est tagué.\n[5] : Donnez un tag au Runner. N’utilisez cette capacité que si le Runner est tagué.\nA : Exposez une ressource cachée.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("pay_five_tag_tagged_runner"),
            actionLabel: "Donner 1 tag au Runner tagué",
          },
          {
            capabilityKey: capabilityKey("action_expose_concealed_runner_resource"),
            actionLabel: "Exposer une ressource cachée",
          },
        ],
      },
      de: {
        title: "Hintergrundanalyse",
        capabilityText: [
          {
            capabilityKey: capabilityKey("pay_five_tag_tagged_runner"),
            actionLabel: "Dem getaggten Runner 1 Tag geben",
          },
          {
            capabilityKey: capabilityKey(
              "action_expose_concealed_runner_resource",
            ),
            actionLabel: "Eine verborgene Ressource exponieren",
          },
        ],
        rulesText:
          "Du kannst diese Karte nur rezzen, wenn der Runner getaggt ist.\n[5]: Gib dem Runner einen Tag. Nutze diese Fähigkeit nur, wenn der Runner getaggt ist.\nA: Exponiere eine verborgene Ressource.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c007--hintergrundanalyse--background-profiler (Chrysalid Matrix 1.1e2, Corp S. 1, Zeile 3, Spalte 1)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    rezRestriction: { kind: "runner_tagged" },
    abilities: [
      {
        capabilityKey: capabilityKey("pay_five_tag_tagged_runner"),
        addressability: ["action", "plan", "quote", "debug"],
        kind: "activated",
        timing: "corp_paid",
        condition: { kind: "runner_is_tagged" },
        costs: [{ kind: "credit", amount: 5 }],
        effects: [
          {
            kind: "add_tags",
            recipient: "runner",
            amount: 1,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey("action_expose_concealed_runner_resource"),
        addressability: ["action", "plan", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          { kind: "expose_concealed_runner_resource", visibility: "public" },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "punish_tagged_runner" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c007",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C007",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
