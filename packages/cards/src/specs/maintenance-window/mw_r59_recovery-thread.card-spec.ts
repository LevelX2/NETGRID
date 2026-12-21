import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1221),
    title: "Recovery Thread",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After a successful run on Archives, you may place 1 program from your heap face up on Recovery Thread as a spare part if there is none here.\nThe spare part is not installed and its abilities are inactive.\n1 action: Install the spare part, reducing its install cost by 2 credits, to a minimum of 0 credits. Use this ability only if it was set aside before this turn began.\nWhen Recovery Thread ceases to be installed, put its remaining spare part into your heap.",
    localizations: {
      fr: {
        title: "Fil de récupération",
        rulesText:
          "Après un piratage réussi des Archives, si cette carte ne porte pas de pièce de rechange, vous pouvez y placer 1 programme de votre tas face visible comme pièce.\nLa pièce n’est pas installée et ses capacités sont inactives.\n1 action : Installez la pièce pour 2 crédits de moins (minimum 0), seulement si elle a été mise de côté avant le début de ce tour.\nLorsque le Fil de récupération quitte le jeu, placez sa pièce restante dans votre tas.",
      },
      de: {
        title: "Rückholfaden",
        rulesText:
          "Nach einem erfolgreichen Run auf das Archiv darfst du 1 Programm aus deiner Ablage offen als Ersatzteil auf Rückholfaden legen, falls hier keines liegt.\nDas Ersatzteil ist nicht installiert und seine Fähigkeiten sind inaktiv.\n1 Aktion: Installiere das Ersatzteil mit 2 Credits Rabatt, mindestens für 0 Credits. Nutze diese Fähigkeit nur, wenn es vor Beginn dieses Zuges bereitgelegt wurde.\nWenn Rückholfaden die Installation verlässt, lege sein verbliebenes Ersatzteil in deine Ablage.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-73933552-a7d2-412d-b723-730caee58b63:084149d188803d390ce3602d2d9d216fb1514a8827fb68e1181b67dc01913455",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 1,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerProgramReserve: {
      capabilityKey: capabilityKey("successful_run_program_reserve"),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      trigger: "successful_run",
      server: "archives",
      fromZone: "heap",
      target: "program",
      capacity: 1,
      wait: "before_current_turn",
      installDiscount: 2,
      installActions: 1,
      onSourceLeave: "return_to_heap",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "build_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r59",
      setId: "maintenance-window",
      collectorNumber: "MW-R59",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
