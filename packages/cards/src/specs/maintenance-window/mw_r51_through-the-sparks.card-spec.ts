import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(731),
    title: "Through the Sparks",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "As an additional cost to play this card, suffer 1 unpreventable net damage.\nChoose HQ or R&D and make a run on that data fort.\nIf that run is successful on the chosen data fort, access 2 additional cards stored there.",
    localizations: {
      fr: {
        title: "À travers les étincelles",
        rulesText:
          "Comme coût supplémentaire pour jouer cette carte, subissez 1 dégât réseau qui ne peut pas être prévenu.\nChoisissez le HQ ou la R&D et effectuez un piratage de ce fort.\nSi ce piratage réussit sur le fort choisi, accédez à 2 cartes stockées supplémentaires.",
      },
      de: {
        title: "Durch die Funken",
        rulesText:
          "Als zusätzliche Spielkosten erleide 1 unverhinderbaren Netzwerkschaden.\nWähle HQ oder F&E und starte einen Run auf dieses Datenfort.\nWenn dieser Run auf dem gewählten Datenfort erfolgreich ist, greife auf 2 zusätzliche dort gespeicherte Karten zu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-615eaec2-ad02-4e75-ac6e-e85bdb01ce2f:36d004f72a77a3b857bb2c58cc58763bb8a8c9b266c66769b14682a809574e13",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "damage_cost_central_run_with_extra_access",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: {
          kind: "printed",
          additionalClicks: 0,
          additionalUnpreventableNetDamage: 1,
        },
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server", allowedServers: ["hq", "rd"] },
            successfulRunMustMatchChosenTarget: true,
            accessCount: 3,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "safe_probe_run" },
      { kind: "plan_role", role: "contest_remote" },
      { kind: "strategic_exchange", exchange: "self_damage" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r51",
      setId: "maintenance-window",
      collectorNumber: "MW-R51",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
