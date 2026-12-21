import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(190),
    title: "Bolt-Hole",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[T]: Prevent 2 meat damage.\n\n(Hidden resources are installed face down and enter the heap face up.)",
    localizations: {
      fr: {
        title: "Refuge discret",
        rulesText:
          "[T]: Prévenez 2 points de dégâts physiques.\n\n(Les ressources cachées sont installées face cachée et arrivent dans le tas face visible.)",
      },
      de: {
        title: "Unterschlupf",
        rulesText:
          "[T]: Verhindere 2 Fleischschaden.\n\n(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_132_bolt-hole",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["hidden"],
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
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey("trash_source_prevent_two_meat_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["meat"],
        amount: 2,
        cost: {
          kind: "trash_source",
        },
        priority: 118,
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
        role: "safe_probe_run",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_132_bolt-hole",
      setId: "proteus",
      collectorNumber: "P132",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
