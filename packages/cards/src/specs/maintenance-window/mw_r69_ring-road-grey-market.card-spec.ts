import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1238),
    title: "Ring Road Grey Market",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action: Place 1 program or hardware from your hand face up on this card as a spare part, if there is no spare part here.\nThe spare part is not installed; its abilities are inactive.\nAt the start of your next turn, choose for that spare part: Remove it from the game and gain 4 credits; install it without spending an additional action, paying 2 credits less (minimum 0 credits); or return it to your hand.\nWhen this card ceases to be installed, put its remaining spare part into your heap.",
    localizations: {
      de: {
        title: "Graumarkt am Ring",
        rulesText:
          "1 Aktion: Lege 1 Programm oder Hardware aus deiner Hand offen als Ersatzteil auf diese Karte, falls hier kein Ersatzteil liegt.\nDas Ersatzteil ist nicht installiert; seine Fähigkeiten sind inaktiv.\nZu Beginn deines nächsten Zuges wähle für dieses Ersatzteil: Entferne es aus dem Spiel und erhalte 4 Credits; installiere es ohne zusätzliche Aktion mit 2 Credits Rabatt (Minimum 0 Credits); oder nimm es auf die Hand.\nWenn diese Karte die Installation verlässt, lege ihr verbliebenes Ersatzteil in deine Ablage.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-709f45eb-bafe-4cfd-bc29-b74b12a35a26:010b32354250a2b50984e5723022559d189203230f24946e975a74c60ad0510f",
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
    },
    runnerReserveTrade: {
      capabilityKey: capabilityKey("prepare_next_turn_reserve_trade"),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      timing: "owner_main_outside_run",
      fromZone: "grip",
      target: ["program", "hardware"],
      capacity: 1,
      actions: 1,
      resolveAt: "next_owner_turn_start",
      saleCredits: 4,
      installDiscount: 2,
      installActions: 0,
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
      printingId: "maintenance_window_mw-r69",
      setId: "maintenance-window",
      collectorNumber: "MW-R69",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
