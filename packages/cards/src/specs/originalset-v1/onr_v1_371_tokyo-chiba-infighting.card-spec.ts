import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(583),
    title: "Tokyo-Chiba Infighting",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain [2] after each unsuccessful run on this fort.\n\nRez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.",
    localizations: {
      fr: {
        title: "Querelles entre Tokyo et Chiba",
        rulesText:
          "Gagnez [2] après chaque piratage raté de ce fort.\n\n(Rezzez une région dès que vous l’installez. N’installez une région que si vous pouvez payer son coût de rez. Une seule région peut être installée par fort. Effacez les régions plus anciennes.)",
      },
      de: {
        title: "Machtkampf Tokio–Chiba",
        rulesText:
          "Erhalte nach jedem erfolglosen Run auf dieses Datenfort 2 Credits.\n\nInstalliere Regionen nur, wenn du den Rez bezahlen kannst; rezze sie dabei sofort. Pro Datenfort nur 1 Region; trashe ältere.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_371_tokyo-chiba-infighting",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["region"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 6,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    fortRunWindows: [
      {
        capabilityKey: capabilityKey(
          "fort_run_windows_gain_credits_after_unsuccessful_run_on_same_fort_after_unsuccessful_run_on_this_fort",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "gain_credits_after_unsuccessful_run_on_same_fort",
        timing: "after_unsuccessful_run_on_this_fort",
        amount: 2,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_scoring_remote",
      },
      {
        kind: "plan_role",
        role: "bait_runner",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "medium",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_371_tokyo-chiba-infighting",
      setId: "originalset-v1",
      collectorNumber: "371",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
