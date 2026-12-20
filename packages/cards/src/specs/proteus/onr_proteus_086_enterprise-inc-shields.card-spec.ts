import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(144),
    title: "Enterprise, Inc., Shields",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Prevent up to 2 Net damage.\n\n[1]: Prevent 1 brain damage.",
    localizations: {
      fr: {
        title: "Boucliers Enterprise, Inc.",
        rulesText:
          "[1]: Prévenez jusqu’à 2 dégâts réseau.\n\n[1]: Prévenez 1 dégât cérébral.",
      },
      de: {
        title: "Enterprise-Schutzschilde",
        rulesText:
          "[1]: Verhindere bis zu 2 Netzwerkschaden.\n\n[1]: Verhindere 1 Hirnschaden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_086_enterprise-inc-shields",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: [],
      numeric: {
        installCost: 0,
        memoryCost: 1,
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
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey("prevent_two_net_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["net"],
        amount: 2,
        amountMode: "up_to",
        cost: {
          kind: "credit",
          amount: 1,
        },
        priority: 100,
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("prevent_one_core_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["core"],
        amount: 1,
        cost: {
          kind: "credit",
          amount: 1,
        },
        priority: 101,
        visibility: "public",
      },
    ],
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
        role: "net_damage_prevention",
      },
      {
        kind: "plan_role",
        role: "core_damage_prevention",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_086_enterprise-inc-shields",
      setId: "proteus",
      collectorNumber: "P086",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
