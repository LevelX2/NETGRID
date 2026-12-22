import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(695),
    title: "Nemesis Defense Center",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After a successful run, before the first access, you may put 1 wear counter on 1 rezzed ICE with strength 1 or more protecting the attacked fort. If you do, choose 1:\n\n• The Runner loses 2 credits.\n\n• Trace 3. If successful, the Runner takes 1 tag.",
    flavorText: "Thank you for visiting. We know where to find you now.",
    localizations: {
      fr: {
        title: "Centre de défense Némésis",
        rulesText:
          "Après un piratage réussi, avant le premier accès, vous pouvez placer 1 marqueur de tension sur une glace rezzée de force 1 ou plus qui protège le fort attaqué. Si vous le faites, choisissez 1 option :\nle Runner perd 2 crédits ;\nou Trace 3, qui donne 1 tag au Runner si elle réussit.",
        flavorText: "Merci de votre visite. Nous savons maintenant où vous trouver.",
      },
      de: {
        title: "Nemesis-Abwehrzentrale",
        rulesText:
          "Nach einem erfolgreichen Run darfst du vor dem ersten Zugriff 1 Verschleißmarker auf ein gerezztes ICE mit mindestens 1 Stärke legen, das das angegriffene Datenfort schützt. Falls du das tust, wähle eines:\n\n• Der Runner verliert 2 Credits.\n\n• Aufspüren 3. Bei Erfolg erhält der Runner 1 Tag.",
        flavorText: "Danke für Ihren Besuch. Wir wissen jetzt, wo wir Sie finden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-edaaa79f-8677-4c24-838e-6a2df54bdde7:61d840c6466329d924fef01ad747534cd71f777605b7b20b4c36237ec81255d1",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["asset"],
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
    successfulRunFollowups: [
      {
        capabilityKey: capabilityKey("successful_run_followups_corp_global_strain_then_payoff"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_global_strain_ice_then_credit_loss_or_trace",
        timing: "after_successful_run_before_first_access",
        minimumIceStrength: 1,
        strainCount: 1,
        runnerCreditLoss: 2,
        traceLimit: 3,
        traceTags: 1,
        visibility: "public",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c36",
      setId: "maintenance-window",
      collectorNumber: "MW-C36",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
