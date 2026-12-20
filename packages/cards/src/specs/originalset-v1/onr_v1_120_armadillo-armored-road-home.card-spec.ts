import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(332),
    title: "“Armadillo” Armored Road Home",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Put [2] from the bank on Armored Road Home when it is installed. Use these bits only to pay for removing tags. If you use any of these bits, replace them from the bank at the start of your next turn.\n\n[T]: Prevent up to 3 meat damage.",
    localizations: {
      fr: {
        title: "Camping-car blindé « Armadillo »",
        rulesText:
          "À l’installation de Camping-car blindé « Armadillo », placez-y [2] de la banque. N’utilisez ces crédits que pour payer le retrait de tags. Au début de votre prochain tour, remplacez les crédits utilisés à partir de la banque.\n\n[T]: Prévenez jusqu’à 3 dégâts physiques.",
      },
      de: {
        title: "„Armadillo“ Wohnpanzer",
        rulesText:
          "Lege beim Installieren [2] aus der Bank auf „Armadillo“ Wohnpanzer. Nutze sie nur zum Entfernen von Tags. Verwendete Credits werden zu Beginn deines nächsten Zuges aufgefüllt.\n\n[T]: Verhindere bis zu 3 Fleischschaden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_120_armadillo-armored-road-home",
      },
      {
        source: "project_ruling",
        reference:
          "docs/source/Netrunner Errata 1.70.md#Armadillo Armored Road Home",
        note: "Official errata adds ‘from the bank’ to the refill instruction.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["vehicle"],
      numeric: {
        installCost: 2,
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
      recurringCredits: 2,
    },
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 2,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      capacity: 2,
      counterType: "bit",
      usableFor: ["remove_tags"],
      refresh: {
        timing: "start_of_runner_turn",
        mode: "refill_to_capacity_if_used",
      },
    },
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey(
          "damage_prevention_sources_damage_prevention",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["meat"],
        amount: 3,
        amountMode: "up_to",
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
        role: "survive_damage",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_120_armadillo-armored-road-home",
      setId: "originalset-v1",
      collectorNumber: "120",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
