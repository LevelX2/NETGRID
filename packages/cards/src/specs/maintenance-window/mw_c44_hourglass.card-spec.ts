import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(705),
    title: "Hourglass",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ The Runner loses 1 remaining action, if able.\n→ The Corp chooses one:\n• The Runner loses up to 2 credits.\n• Overload: End the run.\n\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active subroutines.)",
    localizations: {
      fr: {
        title: "Sablier",
        rulesText:
          "→ Le Runner perd 1 action restante s’il le peut.\n→ La Corpo choisit une option :\n• Le Runner perd jusqu’à 2 crédits.\n• Surcharge : mettez fin au piratage.\n\nMaintenance : 1 action + 2 crédits : retirez le pion Surcharge.\n\n(Surcharge : placez 1 pion Surcharge sur cette carte ; aucune routine active.)",
      },
      de: {
        title: "Sanduhr",
        rulesText:
          "→ Der Runner verliert 1 verbleibende Aktion, falls möglich.\n→ Die Korp wählt eines:\n• Der Runner verliert bis zu 2 Credits.\n• Überlastung: Beende den Run.\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Subroutinen.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-14ec1dd4-cb6e-44ef-b62f-91e752949af8:0ca8990472485eac2ba5e9be2238f47713036c56f163a176859709cbd3061342",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["code_gate"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 5,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 4 },
    },
    maintenance: {
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("printed_runner_lose_actions"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_lose_actions",
        amount: 1,
      },
      {
        capabilityKey: capabilityKey("modal_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "choose_mode",
        modes: [
          {
            id: "normal",
            costs: [],
            subroutine: { kind: "runner_lose_credits", amount: 2 },
          },
          {
            id: "maintenance",
            costs: [{ kind: "enter_maintenance", amount: 1 }],
            subroutine: { kind: "end_the_run" },
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c44",
      setId: "maintenance-window",
      collectorNumber: "MW-C44",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
