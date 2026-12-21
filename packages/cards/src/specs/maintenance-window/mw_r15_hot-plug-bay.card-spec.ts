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
      "+1 maximum hand size.\n\nOverload: During your run, just before encountering rezzed ICE: Install 1 program from your hand without an additional action. Pay 3 credits less, to a minimum of 0 credits. While overloaded, this card does not increase your maximum hand size.\n\nMaintenance: 1 action + 1 credit.\n\n(Overload counter: no active abilities.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("install_grip_program_before_encounter"),
        actionLabel: "Install a program before the encounter",
      },
    ],
    localizations: {
      fr: {
        title: "Baie de branchement à chaud",
        rulesText:
          "+1 à la taille maximale de votre main.\n\nSurcharge : Pendant votre piratage, juste avant de rencontrer une glace rezzée, installez 1 programme de votre main sans action supplémentaire. Payez 3 crédits de moins, jusqu’à un minimum de 0. Tant que cette carte est surchargée, elle n’augmente pas la taille maximale de votre main.\n\nMaintenance : 1 action + 1 crédit.\n\n(Pion Surcharge : aucune capacité active.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("install_grip_program_before_encounter"),
            actionLabel: "Installer un programme avant la rencontre",
          },
        ],
      },
      de: {
        title: "Wechselschacht",
        rulesText:
          "+1 maximale Handgröße.\n\nÜberlastung: Direkt vor einer Begegnung mit gerezztem ICE in deinem Run: Installiere 1 Programm aus der Hand ohne zusätzliche Aktion. Zahle 3 Credits weniger, mindestens 0. Solange diese Karte überlastet ist, erhöht sie deine maximale Handgröße nicht.\n\nWartung: 1 Aktion + 1 Credit.\n\n(Überlastungsmarker: keine aktiven Fähigkeiten.)",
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
        installCost: 5,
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
        creditDiscount: 3,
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
