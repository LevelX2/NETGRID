import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1240),
    title: "Freshly Rigged",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "As an additional cost to play this card, spend 1 action.\nInstall 1 program or 1 piece of hardware from your hand, paying its normal installation costs without spending an additional action. Then make a run on HQ or R&D. If successful, access 2 additional cards at the attacked data fort.",
    localizations: {
      fr: {
        title: "Montage de dernière minute",
        rulesText:
          "Comme coût supplémentaire pour jouer cette carte, dépensez 1 action.\nInstallez 1 programme ou 1 carte de matériel de votre main à son coût d’installation normal, sans dépenser d’action supplémentaire. Effectuez ensuite un piratage contre le HQ ou la R&D. S’il réussit, accédez à 2 cartes supplémentaires du fort attaqué.",
      },
      de: {
        title: "Frisch zusammengesteckt",
        rulesText:
          "Gib 1 zusätzliche Aktion aus, um diese Karte zu spielen.\nInstalliere 1 Programm oder 1 Hardware aus deiner Hand zu den normalen Installationskosten ohne zusätzliche Aktion. Führe anschließend einen Run auf HQ oder F&E durch. Bei Erfolg greifst du auf 2 zusätzliche Karten im angegriffenen Datenfort zu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-e749e390-0280-4e50-96af-5dfccb94ca9f:23b46710ced16c7f936db50ba176e749e82af1fa2e0476c436bda616a2e588e2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["double"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: {
        kind: "fixed",
        credits: 1,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    runnerEventLongtail: {
      capabilityKey: capabilityKey("installation_central_run"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "install_grip_then_central_run",
      additionalClicks: 1,
      allowedTypes: ["program", "hardware"],
      installPayment: "normal",
      allowedServers: ["hq", "rd"],
      additionalAccesses: 2,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "safe_probe_run",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r70",
      setId: "maintenance-window",
      collectorNumber: "MW-R70",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
