import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(344),
    title: "Microtech ’Trode Set",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Pay [1], in addition to the normal cost, to break each ice subroutine. Ignore all AP subroutines except those that trace, or that do Net damage.\n\nPrevents all but 1 Net damage from each AP subroutine you do not break.",
    localizations: {
      fr: {
        title: "Kit d’électrodes Microtech",
        rulesText:
          "Payez [1] en plus du coût normal pour neutraliser chaque routine de glace. Ignorez toutes les routines AP, sauf celles qui lancent une Trace ou infligent des dégâts réseau.\n\nPrévient tous les dégâts réseau, sauf 1 point, de chaque routine AP que vous ne neutralisez pas.",
      },
      de: {
        title: "Microtech-Elektrodensatz",
        rulesText:
          "Zahle zusätzlich [1], um jeweils eine ICE-Subroutine zu brechen. Ignoriere alle AP-Subroutinen außer solchen, die tracen oder Netzwerkschaden verursachen. Verhindert bei jeder nicht gebrochenen AP-Subroutine den gesamten Netzwerkschaden bis auf 1.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_132_microtech-trode-set",
      },
      {
        source: "project_ruling",
        reference: "docs/source/Netrunner Errata 1.70.md#Microtech ’Trode Set",
        note: "Ignored AP subroutines are neither resolved nor eligible to be broken.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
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
      strength: {
        kind: "not_applicable",
      },
    },
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey(
        "runner_utility_longtail_access_point_subroutine_modifier",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "access_point_subroutine_modifier",
      visibility: "public",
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
        role: "survive_net_damage",
      },
      {
        kind: "risk_interpretation",
        risk: "break_cost_penalty",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_132_microtech-trode-set",
      setId: "originalset-v1",
      collectorNumber: "132",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
