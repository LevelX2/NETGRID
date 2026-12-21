import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(664),
    title: "Deep Bore",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "During an encounter with a wall, Deep Bore has +1 strength for each other piece of ice installed outside the encountered ICE on the same data fort.\n\n1 credit: Break a wall subroutine.\n\n2 credits: +3 strength for the current encounter.",
    localizations: {
      fr: {
        title: "Forage profond",
        rulesText:
          "Lors d’une rencontre avec un Mur, Forage profond gagne +1 en force par autre glace installée à l’extérieur de la glace rencontrée sur le même fort de données.\n\n1 crédit : Neutralisez une routine d’un Mur.\n\n2 crédits : +3 en force pour la rencontre en cours.",
      },
      de: {
        title: "Tiefenbohrer",
        rulesText:
          "Während einer Begegnung mit einem Mauer-ICE hat Tiefenbohrer +1 Stärke für jedes andere ICE, das auf demselben Datenfort außerhalb des angetroffenen ICE installiert ist.\n\n1 Credit: Brich eine Mauer-Subroutine.\n\n2 Credits: +3 Stärke für die aktuelle Begegnung.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r05",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r05:f488c64715cf37bf73930f2ab620f5b42a3c9a4324bf15a44146ef5bf383a4ff",
      },
      {
        source: "project_ruling",
        reference: "studio-revision:f0d64a16-8f9d-4e05-9815-d13d2a2388b5",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["icebreaker", "worm"],
      numeric: {
        installCost: 6,
        memoryCost: 2,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 2,
      },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("break_wall_subroutines"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 1,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "wall",
        },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("pump_strength_three"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: {
          kind: "credit",
          amount: 2,
        },
        amount: 3,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
    icebreakerEncounterStrengthBonus: {
      kind: "per_outer_ice_on_target_fort",
      amount: 1,
      iceSubtype: "wall",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r05",
      setId: "maintenance-window",
      collectorNumber: "MW-R05",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
