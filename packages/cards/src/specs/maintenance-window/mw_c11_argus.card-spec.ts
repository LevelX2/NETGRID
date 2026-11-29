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
      "→ Choose one mode:\n• The Runner loses 1 credit, if they have any.\n• Put Argus into maintenance as a cost. Trace 4. If the trace is successful, give the Runner 1 tag and make them lose 2 credits, or all their credits if they have fewer than 2. If the trace is unsuccessful, this mode ends with no further effect.\n\nRepair — Only while Argus is installed and in maintenance, during your main phase outside a run: Spend an action and 2 credits: End its maintenance.",
    localizations: {
      de: {
        title: "Argus",
        rulesText:
          "→ Wähle einen Modus:\n• Der Runner verliert 1 Credit, soweit vorhanden.\n• Versetze Argus als Kosten in Wartung. Führe Trace 4 durch. Ist der Trace erfolgreich, erhält der Runner 1 Tag und verliert 2 Credits oder, falls er weniger als 2 Credits besitzt, alle seine Credits. Ist der Trace erfolglos, endet dieser Modus ohne weiteren Effekt.\n\nReparatur — Nur solange Argus installiert und in Wartung ist, in deinem Hauptzug außerhalb eines Runs: Eine Aktion und 2 Credits: Beende seine Wartung.",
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
      subtypes: ["sentry"],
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
