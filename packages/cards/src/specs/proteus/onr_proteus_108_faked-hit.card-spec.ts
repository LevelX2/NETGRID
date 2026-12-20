import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(166),
    title: "Faked Hit",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Give the Corp 1 Bad Publicity point. Take 2 brain damage. This damage cannot be prevented. \n\n(At 7 Bad Publicity, the Corp loses even if it meets victory conditions simultaneously.)",
    localizations: {
      fr: {
        title: "Attentat simulé",
        rulesText:
          "Donnez 1 point de mauvaise publicité à la Corpo. Subissez 2 dégâts cérébraux. Ces dégâts ne peuvent pas être prévenus.\n\n(À 7 points de mauvaise publicité, la Corpo perd, même si elle remplit en même temps ses conditions de victoire.)",
      },
      de: {
        title: "Vorgetäuschter Anschlag",
        rulesText:
          "Gib der Korp 1 Schlechte Publicity. Erleide 2 unverhinderbaren Hirnschaden.\n\n(Ab 7 Schlechter Publicity verliert die Korp, auch bei gleichzeitigem Erfüllen anderer Siegbedingungen.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_108_faked-hit",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["bad_publicity"],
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
        credits: 5,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "on_play_add_bad_publicity_and_core_damage",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "add_bad_publicity",
            amount: 1,
            visibility: "public",
          },
          {
            kind: "damage",
            recipient: "runner",
            damageType: "core",
            amount: 2,
            preventable: false,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "bad_publicity_closeout",
      },
      {
        kind: "strategic_exchange",
        exchange: "self_damage",
      },
      {
        kind: "risk_interpretation",
        risk: "unpreventable_core_damage",
        severity: "high",
        rationale:
          "The Runner takes two unpreventable Core damage and must survive before the Bad Publicity closeout matters.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_108_faked-hit",
      setId: "proteus",
      collectorNumber: "P108",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
