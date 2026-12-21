import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1231),
    title: "K-2 Socket Adapter",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You have +1 MU.\n1 action: Put 1 hardware card from your heap face up on this card as a spare part if there is no spare part here.\nThe spare part is not installed and its abilities are inactive.\nWhile there is a spare part here, you have +1 additional MU.\nWhen this card ceases to be installed, put its spare part into your heap.",
    localizations: {
      fr: {
        title: "Adaptateur de prise K-2",
        rulesText:
          "Vous avez +1 MU.\n1 action : S’il n’y a pas de pièce de rechange ici, placez sur cette carte 1 carte Matériel de votre tas, face visible en tant que pièce de rechange.\nCette pièce n’est pas installée et ses capacités sont inactives.\nTant qu’une pièce est ici, vous avez +1 MU supplémentaire.\nLorsque cette carte cesse d’être installée, placez sa pièce dans votre tas.",
      },
      de: {
        title: "Sockeladapter K-2",
        rulesText:
          "Du hast +1 MU.\n1 Aktion: Lege 1 Hardware aus deiner Ablage offen als Ersatzteil auf diese Karte, falls hier kein Ersatzteil liegt.\nDas Ersatzteil ist nicht installiert und seine Fähigkeiten sind inaktiv.\nSolange hier ein Ersatzteil liegt, hast du +1 weitere MU.\nWenn diese Karte die Installation verlässt, lege ihr Ersatzteil in deine Ablage.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-9b2f9c4c-f241-469d-8207-d11ae7685aa4:9c06eb698d1413d5a9b434c72245d5c6a3ad2b6eb7e14db2e9046bd7a33c9d8c",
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
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
      memoryLimitBonus: 1,
    },
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    runnerSparePartMemory: {
      capabilityKey: capabilityKey("heap_spare_part_memory"),
      addressability: ["plan", "action", "quote", "debug"],
      timing: "owner_main_outside_run",
      fromZone: "heap",
      target: "hardware",
      capacity: 1,
      actions: 1,
      memoryBonus: 1,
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
      printingId: "maintenance_window_mw-r65",
      setId: "maintenance-window",
      collectorNumber: "MW-R65",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
