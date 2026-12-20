import { cardDefinitionId, capabilityKey, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(734),
    title: "An Open Tab",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "The first time one of your runs becomes successful during each of your turns, you may take 1 tag. If you receive 1 tag from this ability, gain 4 credits.",
    flavorText: "I got the cash.\nCorporate Security got the carbon copy.",
    localizations: {
      fr: {
        title: "Une ardoise ouverte",
        rulesText:
          "La première fois qu’un de vos piratages réussit à chacun de vos tours, vous pouvez prendre 1 tag. Si vous recevez 1 tag grâce à cette capacité, gagnez 4 crédits.",
        flavorText: "J’ai touché l’argent.\nLa sécurité de la Corpo a eu le double.",
      },
      de: {
        title: "Offene Rechnung",
        rulesText:
          "Wenn in deinem Zug erstmals einer deiner Runs erfolgreich wird, darfst du 1 Tag nehmen. Wenn du durch diese Fähigkeit 1 Tag erhältst, erhalte 4 Credits.",
        flavorText:
          "Ich bekam das Bargeld.\nDie Konzernsicherheit den Durchschlag.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-f257f16f-73a3-4ecf-9b64-09f1fb54f196:31ddb2f5378b24df2b3a63b197b6d9302df534e17f533c54b8bd8a7506408762",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 2,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    successfulRunFollowups: [
      {
        capabilityKey: capabilityKey(
          "successful_run_optional_tags_for_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "optional_tags_for_credits",
        timing: "first_successful_run_of_own_turn",
        tagAmount: 1,
        creditAmount: 4,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "recover_economy" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r54",
      setId: "maintenance-window",
      collectorNumber: "MW-R54",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
