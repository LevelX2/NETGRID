import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1016),
    title: "lady@butterfield.bm",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("load_credit_reserve"),
        actionLabel: "Load credit reserve",
      },
    ],
    rulesText:
      "Install lady@butterfield.bm only in HQ.\nTake up to 2 credits from lady@butterfield.bm, if it has any credits, at the start of each of your turns.\nIf a Runner card effect forces you to lose credits from your credit pool, put an equal number of credits from the bank on lady@butterfield.bm.\n1 action: For every 5 credits in your credit pool, put 1 credit from the bank on lady@butterfield.bm.",
    localizations: {
      fr: {
        title: "lady@butterfield.bm",
        rulesText:
          "N’installez lady@butterfield.bm que dans le HQ.\nAu début de chacun de vos tours, prenez-y jusqu’à 2 crédits disponibles.\nSi une carte du Runner vous force à perdre des crédits de votre réserve, placez ici autant de crédits de la banque.\n1 action : placez ici 1 crédit de la banque par tranche de 5 crédits dans votre réserve.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("load_credit_reserve"),
            actionLabel: "Alimenter la réserve de crédits",
          },
        ],
      },
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey("load_credit_reserve"),
            actionLabel: "Creditreserve auffüllen",
          },
        ],
        title: "lady@butterfield.bm",
        rulesText:
          "Installiere lady@butterfield.bm nur in HQ.\nNimm zu Beginn jedes deiner Züge bis zu 2 Credits von lady@butterfield.bm in deinen Creditpool, falls Credits auf ihr liegen.\nWenn dich ein Runner-Karteneffekt zwingt, Credits aus deinem Creditpool zu verlieren, lege ebenso viele Credits aus der Bank auf lady@butterfield.bm.\n1 Aktion: Lege für je volle 5 Credits in deinem Creditpool 1 Credit aus der Bank auf lady@butterfield.bm.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "CM-C016" },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-c016:9ec6b7d75bb79f0549980b38281e96202e34fca413b4c7a539d96e8a1d4d1e67",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sysop"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [{ kind: "install_only_in_hq", visibility: "public" }],
    creditLossRecovery: {
      availability: "corp_installed_rezzed",
      cause: "runner_card_effect",
      destination: "source_hosted_credits",
      amount: "actual_loss",
      visibility: "public",
    },
    lifecycle: {
      start_of_corp_turn: [
        {
          condition: { kind: "source_has_hosted_credits" },
          chooseHostedCreditAmount: true,
          effects: [
            {
              kind: "take_hosted_credits",
              source: "source",
              recipient: "controller",
              amount: 2,
              mode: "up_to_amount_if_available",
              visibility: "public",
            },
          ],
        },
      ],
    },
    abilities: [
      {
        capabilityKey: capabilityKey("load_credit_reserve"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "add_hosted_credits",
            target: "source",
            amount: 1,
            perControllerCredits: 5,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "remote_asset_economy" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c016",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C016",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
