import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(687),
    title: "Troublemaker",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After a successful run in which you passed ice (even unrezzed), put 1 Chaos virus counter on the Corp.\n\nTo rez ice, the Corp pays 1 credit more per pair of Chaos virus counters, once per rez. Then remove those pairs.\n\n(Shared public Corp virus pool; the pool and rez cost effect persist without Troublemaker.)",
    localizations: {
      fr: {
        title: "Fauteur de troubles",
        rulesText:
          "Après un piratage réussi pendant lequel vous avez franchi une glace (même non rezzée), placez 1 pion Virus Chaos sur la Corpo.\n\nPour rezzer une glace, la Corpo paie 1 crédit de plus par paire de pions Virus Chaos, une fois par rez. Retirez ensuite ces paires.\n\n(Réserve publique commune de pions Virus de la Corpo ; la réserve et l’effet sur le coût du rez persistent sans Fauteur de troubles.)",
      },
      de: {
        title: "Störenfried",
        rulesText:
          "Nach Runerfolg mit ICE-Passage (auch ungerezzt): Lege 1 Chaos-Virusmarker auf die Korp.\n\nBeim ICE-Rez zahlt die Korp einmalig 1 Credit je Paar Chaos-Virusmarker zusätzlich. Entferne danach die Paare.\n\n(Gemeinsamer offener Korp-Virusvorrat; Vorrat und Rezzuschlag bleiben ohne Störenfried.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r33:c2641cbea5b62f6fad91d1e50eeecfb3d116a2f74ed4c581fa2a3bac8ae0d67f",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["virus"],
      numeric: {
        installCost: 2,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    virusCounter: {
      capabilityKey: capabilityKey("successful_run_passed_ice_add_corp_virus"),
      addressability: ["plan", "action", "quote", "debug"],
      counterKind: "chaos",
      publicLabel: "Chaos-Virusmarker",
      addOnSuccessfulRun: {
        timing: "run_success",
        requiresPassedIce: true,
        server: "any",
        counterScope: { kind: "shared_corp_pool" },
        amount: 1,
        visibility: "public",
      },
      iceRezCost: {
        kind: "pay_per_counter_group_then_remove_groups",
        counterSource: "corp_purgeable_runner_virus_counter",
        perCounters: 2,
        creditsPerGroup: 1,
        visibility: "public",
      },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "virus_pressure" },
      {
        kind: "risk_interpretation",
        risk: "virus_purge_risk",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r33",
      setId: "maintenance-window",
      collectorNumber: "MW-R33",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
