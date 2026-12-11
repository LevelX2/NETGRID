import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(658),
    title: "Argus",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ The Corp chooses one:\n• The Runner loses 1 credit.\n• Overload: Trace 4. If successful, the Runner takes 1 tag and loses 2 credits.\n\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on Argus; no active subroutines.)",
    localizations: {
      de: {
        title: "Argus",
        rulesText:
          "→ Korp wählt eins:\n• Der Runner verliert 1 Credit.\n• Überlastung: Aufspüren 4. Bei Erfolg erhält der Runner 1 Tag und verliert 2 Credits.\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf Argus; keine aktiven Subroutinen.)",
      },
      fr: {
        title: "Argus",
        rulesText:
          "→ La Corpo choisit une option :\n• Le Runner perd 1 crédit.\n• Surcharge : Trace 4. En cas de réussite, le Runner reçoit 1 tag et perd 2 crédits.\n\nMaintenance : 1 action + 2 crédits : Retirez le pion Surcharge.\n\n(Surcharge : 1 pion Surcharge sur Argus ; aucune routine active.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        note: "Current canonical Studio revision 9ac1c112-63b7-412a-bae3-79d8163092d5",
        reference: "card:mw-c11",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c11:bbc6c6c444b7bdd229d69024482271e9903ab9cc140757ce370ad426da887352",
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
        rezCost: 1,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 3,
      },
    },
    maintenance: {
      repair: {
        actions: 1,
        credits: 2,
        timing: "owner_main_outside_run",
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("modal_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "choose_mode",
        modes: [
          {
            id: "normal",
            costs: [],
            subroutine: {
              kind: "runner_lose_credits",
              amount: 1,
            },
          },
          {
            id: "maintenance",
            costs: [
              {
                kind: "enter_maintenance",
                amount: 1,
              },
            ],
            subroutine: {
              kind: "trace",
              traceLimit: 4,
              onSuccess: [
                {
                  kind: "add_tags",
                  recipient: "runner",
                  amount: 1,
                  visibility: "public",
                },
                {
                  kind: "lose_credits",
                  recipient: "runner",
                  amount: 2,
                  visibility: "public",
                },
              ],
            },
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c11",
      setId: "maintenance-window",
      collectorNumber: "MW-C11",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
