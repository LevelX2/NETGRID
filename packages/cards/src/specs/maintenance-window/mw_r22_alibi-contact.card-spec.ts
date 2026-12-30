import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(678),
    title: "You Were Never Here",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you receive one or more tags during your run, you may trash this resource as a cost: Remove exactly 1 tag.",
    flavorText: "Your glass was already gone.",
    localizations: {
      fr: {
        title: "Vous n’avez jamais été ici",
        rulesText:
          "Lorsque vous recevez un ou plusieurs tags pendant votre piratage, vous pouvez effacer cette ressource pour retirer exactement 1 tag.",
        flavorText: "Votre verre avait déjà disparu.",
      },
      de: {
        title: "Du warst nie hier",
        rulesText:
          "Wenn du während deines Runs einen oder mehrere Tags erhältst, darfst du diese Ressource als Kosten trashen: Entferne genau 1 Tag.",
        flavorText: "Dein Glas war schon weg.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r22",
        note: "Revision 2713edd4-5721-433d-b6b1-49e02e4e9418",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r22:263b76007d050a4949cc80854de433cb3e7d56e4870b1aa898ff01f73b5c146e",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["connection"],
      numeric: {
        installCost: 2,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    lifecycle: {
      on_runner_run_tag_receipt: { effect: "trash_source_remove_one_tag", visibility: "public" },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r22",
      setId: "maintenance-window",
      collectorNumber: "MW-R22",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
