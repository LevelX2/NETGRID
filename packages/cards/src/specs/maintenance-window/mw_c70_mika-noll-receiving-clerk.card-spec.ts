import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1245),
    title: "Mika Noll, Repo Agent",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may advance this card before or after rezzing it.\nWhen the Runner accesses this installed card, you may remove all advancement counters from it, even if it is unrezzed. The Runner loses up to 2 credits per counter removed.\n\n1 action: Discard 1 piece of ice from HQ and gain 3 credits.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_discard_ice_gain_credits",
        ),
        actionLabel: "Discard 1 piece of ice from HQ to gain 3 credits",
      },
    ],
    localizations: {
      fr: {
        title: "Mika Noll, agent de saisie",
        rulesText:
          "Vous pouvez avancer cette carte avant ou après l’avoir rezzée.\nLorsque le Runner accède à cette carte installée, vous pouvez en retirer tous les pions Avancement, même si elle n’est pas rezzée. Le Runner perd jusqu’à 2 crédits par pion retiré.\n\n1 action : Défaussez 1 glace du HQ et gagnez 3 crédits.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_corp_main_discard_ice_gain_credits"),
            actionLabel: "Défausser 1 glace du HQ pour gagner 3 crédits",
          },
        ],
      },
      de: {
        title: "Mika Noll, Pfändungsdienst",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_discard_ice_gain_credits",
            ),
            actionLabel: "Wirf 1 ICE aus HQ ab, um 3 Credits zu erhalten",
          },
        ],
        rulesText:
          "Du kannst diese Karte vor und nach dem Rezzen entwickeln. Wenn der Runner auf diese installierte Karte zugreift, darfst du alle Entwicklungsmarker von ihr entfernen, auch wenn sie ungerezzt ist. Der Runner verliert je entferntem Marker bis zu 2 Credits.\n\n1 Aktion: Wirf 1 ICE aus HQ ab und erhalte 3 Credits.",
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
      subtypes: ["ambush"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    advanceable: { while: "installed_before_and_after_rez" },
    accessEffects: [
      {
        capabilityKey: capabilityKey(
          "access_remove_advancement_to_drain_runner",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed"],
        installedSourceActivation: "any_rez_state",
        condition: { kind: "source_has_advancement_counters", minimum: 1 },
        cost: { kind: "remove_all_source_advancement" },
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "lose_runner_credits_per_removed_source_advancement",
            creditsPerCounter: 2,
            visibility: "public",
          },
        ],
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_discard_ice_gain_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "corp_discard_then_gain_draw",
            target: "ice_in_hq",
            gainCredits: 3,
            drawCount: 0,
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
