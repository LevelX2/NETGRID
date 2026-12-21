import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1236),
    title: "Pico T-5 Sorting Cartridge",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you install this hardware, look at the top 4 cards of your stack. You may reveal 1 hardware card from among them and add it to your hand. Put the remaining cards you looked at on the bottom of your stack in any order.",
    localizations: {
      fr: {
        title: "Cartouche de tri Pico T-5",
        rulesText:
          "Lorsque vous installez ce matériel, regardez les 4 cartes du dessus de votre pile. Vous pouvez révéler 1 carte Matériel parmi elles et le prendre en main. Placez les autres cartes regardées au bas de votre pile dans l’ordre de votre choix.",
      },
      de: {
        title: "Pico T-5, Sortierkartusche",
        rulesText:
          "Wenn du diese Hardware installierst, sieh dir die obersten 4 Karten deines Stacks an. Du darfst 1 Hardwarekarte darunter vorzeigen und auf deine Hand nehmen. Lege die übrigen angesehenen Karten in beliebiger Reihenfolge unter deinen Stack.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-2753651d-7ded-4cc5-8bf9-a0560fac6291:bea0a3f44192c8dff4bd724bfad9a19294df769488f0878900f7ab4abe47a6a7",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["chip"],
      numeric: {
        installCost: 0,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      on_install: [
        {
          kind: "look_top_stack_take_matching",
          count: 4,
          allowedTypes: ["hardware"],
          costPerTaken: 0,
          maxTaken: 1,
          revealTakenToCorp: true,
          shuffleRemainder: false,
          visibility: "hidden_info_barrier",
        },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "draw_for_answers" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r67",
      setId: "maintenance-window",
      collectorNumber: "MW-R67",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
