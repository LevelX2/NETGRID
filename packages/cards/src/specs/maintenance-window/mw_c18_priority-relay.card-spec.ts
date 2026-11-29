import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(671),
    title: "Priority Relay",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("gain_two_credits"),
        actionLabel: "Priority Relay: Gain 2 credits",
      },
    ],
    rulesText:
      "Spend an action: Gain 2 credits.\n\nDuring a Runner run, when determining the costs to rez an installed piece of ice you control, you may choose another rezzed piece of ice you control that is not in maintenance and is on a different data fort from the target ice. The chosen ice must have a positive printed rez cost and must be legal to derez. Reduce the credit cost of the target rez by the lesser of 4 and the chosen ice's printed rez cost, to a minimum of 0. As additional costs of that same rez, derez the chosen ice and put Priority Relay into maintenance.\n\nApply the discount before checking and paying the full rez costs. Use it only if you can pay all costs of that rez, including the additional costs, in full. The discount applies only to that rez and does not generate credits.\n\nRepair — Only while this card is installed and in maintenance, during your main phase outside a run: Spend an action and 2 credits: End its maintenance.",
    localizations: {
      de: {
        title: "Vorrangrelais",
        rulesText:
          "Eine Aktion: Erhalte 2 Credits.\n\nWährend eines Runner-Runs darfst du bei der Kostenermittlung für das Rezzen eines eigenen installierten ICE ein anderes gerezztes eigenes ICE ohne Wartungszustand auf einem anderen Datenfort als dem Ziel-ICE wählen. Das gewählte ICE muss positive gedruckte Rezkosten haben und legal derezzt werden können. Verringere die Creditkosten des Ziel-Rez um den kleineren Wert aus 4 und den gedruckten Rezkosten des gewählten ICE, mindestens auf 0. Als zusätzliche Kosten desselben Rez derezze das gewählte ICE und versetze Vorrangrelais in Wartung.\n\nBerücksichtige den Rabatt vor der Prüfung und Bezahlung der vollständigen Rezkosten. Verwende ihn nur, wenn du sämtliche Kosten dieses Rez einschließlich der zusätzlichen Kosten vollständig bezahlen kannst. Der Rabatt gilt ausschließlich für diesen Rez und erzeugt keine Credits.\n\nReparatur — Nur solange diese Karte installiert und in Wartung ist, in deinem Hauptzug außerhalb eines Runs: Eine Aktion und 2 Credits: Beende ihre Wartung.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("gain_two_credits"),
            actionLabel: "Vorrangrelais: Erhalte 2 Credits",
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
          "studio:card:mw-c18:de5317fc479730bfcbb17da441f85f1e585100fe6e7306f107d606e447818f78",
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
        rezCost: 3,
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
            amount: 2,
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
        maximumDiscount: 4,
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
