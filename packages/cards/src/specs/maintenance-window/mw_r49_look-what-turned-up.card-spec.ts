import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(719),
    title: "Look What Turned Up",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Draw 2 cards. Then you may install 1 program or 1 piece of hardware from your hand. Pay the normal installation costs; this installation costs no additional action.",
    flavorText: "Under the dust, the socket still fit.",
    localizations: {
      fr: {
        title: "Regardez ce qui a refait surface",
        rulesText:
          "Piochez 2 cartes. Vous pouvez ensuite installer 1 programme ou 1 carte de matériel de votre main. Payez les coûts d’installation normaux ; cette installation ne coûte pas d’action supplémentaire.",
        flavorText: "Sous la poussière, la prise convenait encore.",
      },
      de: {
        title: "Das lag hier noch",
        rulesText:
          "Ziehe 2 Karten. Danach darfst du 1 Programm oder 1 Hardware aus deiner Hand installieren. Bezahle die normalen Installationskosten; die Installation kostet keine zusätzliche Aktion.",
        flavorText: "Unter dem Staub passte der Anschluss noch immer.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-e83e0241-38e3-422a-98fe-9d7eebf8e648:8bb2ac0fdaeac189c28f66230e1f6aca1db804d28392b01ad8fcc5b0f3160922",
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
    runnerEventLongtail: {
      capabilityKey: capabilityKey("draw_then_optional_grip_install"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "draw_then_optional_grip_install",
      drawCount: 2,
      allowedTypes: ["program", "hardware"],
      installPayment: "normal",
      visibility: "hidden_info_barrier",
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
      printingId: "maintenance_window_mw-r49",
      setId: "maintenance-window",
      collectorNumber: "MW-R49",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
