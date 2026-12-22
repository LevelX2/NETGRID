import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(715),
    title: "Just-in-Case Kit",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you install this hardware, put 2 credits from the bank on it. Spend these credits only on normal maintenance actions of your installed cards.\nWhen you would suffer meat damage, you may trash this hardware as a cost: Prevent 1 of that damage.\nTrash this hardware immediately when it has no credits left.",
    localizations: {
      fr: {
        title: "Kit de secours",
        rulesText:
          "Lorsque vous installez ce matériel, placez-y 2 crédits de la banque. Ne les dépensez que pour les actions normales de Maintenance de vos cartes installées.\nQuand vous devriez subir des dégâts physiques, vous pouvez effacer ce matériel pour prévenir 1 point de ces dégâts.\nEffacez immédiatement ce matériel dès qu’il ne porte plus de crédits.",
      },
      de: {
        title: "Koffer für alle Fälle",
        rulesText:
          "Lege bei Installation 2 Credits aus der Bank hierauf. Nutze sie nur für normale Wartungsaktionen deiner installierten Karten. Würdest du Fleischschaden erleiden, darfst du diese Hardware trashen, um 1 davon zu verhindern. Trashe sie sofort, sobald sie leer ist.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "mw_r45_for_the_next_breakdown" },
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-dee62902-f780-4e74-a726-3f81531f9000:c3f2a7d67aefa4c20a38e0135ce868659f6c9b953f09ad9c5a49cb10c4e59700",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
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
      strength: { kind: "not_applicable" },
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
      counterType: "bit",
      usableFor: ["normal_maintenance"],
      availability: "runner_installed",
      onEmpty: "trash_source",
    },
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey("damage_prevention_sources_trash_source"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["meat"],
        amount: 1,
        cost: { kind: "trash_source" },
        priority: 120,
        visibility: "public",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r45",
      setId: "maintenance-window",
      collectorNumber: "MW-R45",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
