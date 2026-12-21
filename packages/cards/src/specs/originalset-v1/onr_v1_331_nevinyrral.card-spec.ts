import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(543),
    title: "Nevinyrral",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain an action during each of your turns. If Nevinyrral leaves play while rezzed, you lose the game.\n\n(Only one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.)",
    localizations: {
      fr: {
        title: "Nevinyrral",
        rulesText:
          "Gagnez une action pendant chacun de vos tours. Si Nevinyrral quitte le jeu alors qu’il est rezzé, vous perdez la partie.\n\n(Une seule carte unique de chaque nom peut être en jeu. Effacez tous les exemplaires sauf un.)",
      },
      de: {
        title: "Nevinyrral",
        rulesText:
          "Du erhältst in jedem eigenen Zug eine zusätzliche Aktion. Verlässt Nevinyrral gerezzt das Spiel, verlierst du das Spiel.\n\n(Es darf nur eine einzigartige Karte desselben Namens im Spiel sein. Sind mehrere im Spiel, trashe alle bis auf eine.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_331_nevinyrral",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ai", "unique"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 5,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    unique: {
      kind: "unique_by_title",
      controller: "corp",
    },
    lifecycle: {
      on_rez: [
        {
          kind: "gain_actions",
          recipient: "controller",
          amount: 1,
          sourceBoundUntilUsed: true,
          visibility: "public",
        },
      ],
      start_of_corp_turn: [
        {
          effects: [
            {
              kind: "gain_actions",
              recipient: "controller",
              amount: 1,
              sourceBoundUntilUsed: true,
              visibility: "public",
            },
          ],
        },
      ],
    },
    uniqueDirectLongtail: {
      capabilityKey: capabilityKey(
        "unique_direct_longtail_rezzed_leave_action_gain_asset",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "rezzed_leave_action_gain_asset",
      actionGain: 1,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "corp_action_tempo",
      },
      {
        kind: "line_support",
        lineKey: "corp.action_tempo",
        support: "supports",
      },
      {
        kind: "risk_interpretation",
        risk: "loss_condition",
        severity: "high",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "very_high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_331_nevinyrral",
      setId: "originalset-v1",
      collectorNumber: "331",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
