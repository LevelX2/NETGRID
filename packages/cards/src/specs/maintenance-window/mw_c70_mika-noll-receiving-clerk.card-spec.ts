import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1245),
    title: "Mika Noll, Receiving Clerk",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action: Draw 3 cards. Then discard 2 cards of your choice from HQ. If at least 1 of the cards discarded this way is ICE, gain 1 credit.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_corp_draw_then_discard",
        ),
        actionLabel:
          "Draw 3 cards, discard 2; gain 1 credit if any discarded card is ICE",
      },
    ],
    localizations: {
      de: {
        title: "Mika Noll, Wareneingang",
        rulesText:
          "1 Aktion: Ziehe 3 Karten. Wirf danach 2 Karten deiner Wahl aus HQ ab. Falls mindestens 1 der so abgeworfenen Karten ICE ist, erhalte 1 Credit.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_corp_draw_then_discard",
            ),
            actionLabel:
              "3 Karten ziehen, 2 abwerfen; bei abgeworfenem ICE 1 Credit erhalten",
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
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-83663b83-b048-4018-bbf0-bf4746c1d862:13660944150ee52c436cec21fbca435d13b75d0ccf46ec629e1c010e952a38f6",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_corp_draw_then_discard",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "corp_draw_then_discard",
            drawCount: 3,
            discardCount: 2,
            iceDiscardCreditBonus: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c70",
      setId: "maintenance-window",
      collectorNumber: "MW-C70",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
