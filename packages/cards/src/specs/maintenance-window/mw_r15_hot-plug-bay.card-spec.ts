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
      "Your maximum hand size is increased by 1.\n\nDuring your run, after you approach a rezzed piece of ice and before the encounter begins, you may put Hot-Plug Bay into maintenance as a cost: Install a program from your hand without spending an additional action. Pay its normal installation costs and meet its normal MU and hosting requirements. Use this ability only if you can legally install the chosen program.\n\nRepair — Only while in maintenance, during your main phase outside a run: Spend an action and 1 credit: End Hot-Plug Bay's maintenance.",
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
          "Deine maximale Handgröße ist um 1 erhöht.\n\nWährend deines Runs, nachdem du dich einem gerezzten ICE genähert hast und bevor die Begegnung beginnt, darfst du Wechselschacht als Kosten in Wartung versetzen: Installiere ein Programm aus deiner Hand ohne zusätzliche Aktion. Bezahle seine normalen Installationskosten und erfülle seine normalen MU- und Hostbedingungen. Verwende diese Fähigkeit nur, wenn du das gewählte Programm legal installieren kannst.\n\nReparatur — Nur bei bestehender Wartung in deinem Hauptzug außerhalb eines Runs: Eine Aktion und 1 Credit: Beende die Wartung von Wechselschacht.",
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
