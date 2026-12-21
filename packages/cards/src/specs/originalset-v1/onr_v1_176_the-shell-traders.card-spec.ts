import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(388),
    title: "The Shell Traders",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: Set aside a program or hardware card from your hand face up, with Shell counters equal to its install cost.\n\nWhen the last counter is removed, install it at no cost.\nTurn start: Remove one Shell counter from a card.\n\n[1]: Remove one Shell counter from a card.",
    localizations: {
      fr: {
        title: "Les marchands de coquilles",
        rulesText:
          "A: Mettez de côté, face visible, un programme ou une carte de matériel de votre main, avec autant de pions Coquille que son coût d’installation.\n\nQuand le dernier pion est retiré, installez cette carte gratuitement.\nDébut du tour : retirez un pion Coquille d’une carte.\n\n[1] : retirez un pion Coquille d’une carte.",
      },
      de: {
        title: "Die Muschelhändler",
        rulesText:
          "A: Lege ein Programm oder eine Hardwarekarte aus deiner Hand offen beiseite, mit Shell-Countern gleich den Installationskosten.\nLetzter Counter entfernt: Kostenlos installieren.\nZugbeginn: Entferne einen Shell-Counter von einer Karte.\n[1]: Entferne einen Shell-Counter von einer Karte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_176_the-shell-traders",
      },
      {
        source: "project_ruling",
        reference: "Netrunner Errata 1.70: The Shell Traders",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 0,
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
    hiddenReplacementLongtail: {
      capabilityKey: capabilityKey(
        "hidden_replacement_longtail_delayed_install_with_counter_countdown",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "delayed_install_with_counter_countdown",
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
        kind: "target_preference",
        purpose: "staged_program_or_hardware_install",
        preferences: [
          "best_cards_for_current_plan",
          "program_repairs_missing_coverage",
          "program_affordable_after_install",
        ],
        avoid: ["insufficient_post_payment_reserve"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_176_the-shell-traders",
      setId: "originalset-v1",
      collectorNumber: "176",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
