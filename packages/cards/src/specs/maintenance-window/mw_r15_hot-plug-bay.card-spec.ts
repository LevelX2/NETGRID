import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(650),
    title: "Hot-Plug Bay",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Your maximum hand size is increased by 1.\n\nOverload: During your run, after approaching rezzed ice and before the encounter: Install a program from your hand without an additional action. Pay normal installation costs; MU and hosting requirements apply.\n\nMaintenance: 1 action + 1 credit: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("install_grip_program_before_encounter"),
        actionLabel: "Install a program before the encounter",
      },
    ],
    localizations: {
      de: {
        title: "Wechselschacht",
        rulesText:
          "Deine maximale Handgröße ist um 1 erhöht.\n\nÜberlastung: Während deines Runs, nach der Annäherung an ein gerezztes ICE und vor der Begegnung: Installiere ein Programm aus deiner Hand ohne zusätzliche Aktion. Bezahle die normalen Installationskosten; MU- und Hostbedingungen gelten.\n\nWartung: 1 Aktion + 1 Credit: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "install_grip_program_before_encounter",
            ),
            actionLabel: "Programm vor der Begegnung installieren",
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
          "studio:card:mw-r15:3a0c3a271336a16f03e11cd7ed195e4610c8687d8487d52d5cbd16d6c48e2af8",
        note: "Canonical revision 6c1bfae2-934a-4ba6-8e7f-e4098d85bdad; maintenance state contract applies to this revision.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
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
      controller: "runner",
    },
    maintenance: {
      repair: {
        actions: 1,
        credits: 1,
        timing: "owner_main_outside_run",
      },
    },
    modifiers: [
      {
        kind: "hand_size",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("install_grip_program_before_encounter"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "install_grip_program_before_encounter",
        timing: "after_approach_rezzed_ice_before_encounter",
        cost: {
          kind: "enter_maintenance",
        },
        fromZone: "grip",
        cardType: "program",
        installCost: "normal",
        additionalActions: 0,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "strategic_role",
        role: "payoff_anchor",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_r15_hot_plug_bay",
      setId: "maintenance-window",
      collectorNumber: "MW-R15",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
