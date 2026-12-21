import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(671),
    title: "Helix R-4",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("gain_two_credits"),
        actionLabel: "Helix R-4: Gain 3 credits",
      },
    ],
    rulesText:
      "1 action: Gain 3 credits.\n\nOverload: When rezzing your ICE during a Runner run, derez non-overloaded ICE you control on another fort with a printed rez cost of at least 1: Pay that much less, up to 7 credits (minimum rez cost 0 credits).\n\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    localizations: {
      fr: {
        title: "Helix R-4",
        rulesText:
          "1 action : Gagnez 3 crédits.\n\nSurcharge : Au rez de votre glace pendant un piratage du Runner, dérezzez une de vos glaces non surchargées sur un autre fort (coût de rez imprimé d’au moins 1). Réduisez le rez en cours de ce coût, jusqu’à 7 crédits (minimum 0).\n\nMaintenance : 1 action + 2 crédits : Retirez le pion Surcharge.\n\n(Surcharge : Placez 1 pion Surcharge sur cette carte. Aucune capacité active.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("gain_two_credits"),
            actionLabel: "Helix R-4 : gagner 3 crédits",
          },
        ],
      },
      de: {
        title: "Helix R-4",
        rulesText:
          "1 Aktion: Erhalte 3 Credits.\n\nÜberlastung: Beim Rezzen deines ICE im Runner-Run, derezze eigenes, nicht überlastetes ICE eines anderen Forts mit gedruckten Rezkosten ab 1: Spare diesen Betrag, höchstens 7 Credits (Rezpreis mindestens 0).\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("gain_two_credits"),
            actionLabel: "Helix R-4: Erhalte 3 Credits",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c18",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c18:ee5919d3ed76d87d7a0acf611f73b647f927acd45865b75d7a78f2686fbcbd6b",
      },
      {
        source: "project_ruling",
        reference: "studio-revision:a0cac85c-0cc8-4508-a929-55bb5bae8871",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 6,
        trashCost: 3,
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
    maintenance: {
      repair: {
        actions: 1,
        credits: 2,
        timing: "owner_main_outside_run",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("gain_two_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 3,
            visibility: "public",
          },
        ],
      },
    ],
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("derez_other_fort_ice_for_discount"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "derez_other_fort_ice_for_rez_discount",
        timing: "during_runner_run",
        target: "installed_own_ice",
        donor: "active_rezzed_own_ice_on_other_target_fort",
        maximumDiscount: 7,
        cost: {
          kind: "enter_maintenance",
          amount: 1,
        },
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "gain_credits",
      },
      { kind: "plan_role", role: "remote_asset_economy" },
      {
        kind: "strategy_support",
        strategyKey: "corp.asset_economy",
        role: "engine_anchor",
        roleDetail: "installed_economy_engine",
        confidence: "high",
        rationale:
          "An unconditional action gains three general credits. Preparation must pay its current rez and preserve scoring/defense reserves; future uses are a bounded survival forecast.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c18",
      setId: "maintenance-window",
      collectorNumber: "MW-C18",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
