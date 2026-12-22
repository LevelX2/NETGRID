import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const ldlCounterCredit = capabilityKey(
  "abilities_activated_corp_ldl_counter_credit",
);

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1162),
    title: "LDL Router",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When the Runner starts a run, put an LDL counter on LDL Router.\nYou may rez LDL Router at the start of a run.\n\nLDL counter: Gain [1].",
    capabilityText: [
      {
        capabilityKey: ldlCounterCredit,
        actionLabel: "Spend an LDL counter: gain 1 credit",
      },
    ],
    localizations: {
      de: {
        title: "LDL-Router",
        rulesText:
          "Wenn der Runner einen Run beginnt, lege einen LDL-Marker auf den LDL-Router.\nDu darfst den LDL-Router zu Beginn eines Runs rezzen.\n\nGib 1 LDL-Marker aus: Erhalte [1].",
        capabilityText: [
          {
            capabilityKey: ldlCounterCredit,
            actionLabel: "LDL-Marker ausgeben: 1 Credit erhalten",
          },
        ],
      },
      fr: {
        title: "Routeur LDL",
        rulesText:
          "Lorsque le Runner commence un piratage, placez 1 pion LDL sur Routeur LDL.\nVous pouvez rezzer Routeur LDL au début d’un piratage.\n\nDépensez 1 pion LDL : Gagnez [1].",
        capabilityText: [
          {
            capabilityKey: ldlCounterCredit,
            actionLabel: "Dépenser un pion LDL : gagner 1 crédit",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c062--ldl-router--ldl-router",
        note: "RIP-C062, Original-PDF S. 8, Zeile 2 Spalte 2. Speichert netzweit pro begonnenem Run genau einen Marker. Wird die Node im ausdrücklich erlaubten Startfenster gerezzt, zählt auch dieser Run. Jeder Marker wird für einen normalen Credit ausgegeben.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey(
        "corp_utility_run_start_liquid_counter_pool",
      ),
      addressability: ["plan", "quote", "debug"],
      kind: "run_start_liquid_counter_pool",
      amountPerRun: 1,
      counterType: "ldl",
      mayRezAtRunStart: true,
      visibility: "public",
    },
    abilities: [
      {
        capabilityKey: ldlCounterCredit,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_paid",
        additionalTimings: [{ timing: "corp_during_run" }],
        costs: [
          {
            kind: "source_counter",
            counterType: "ldl",
            amount: 1,
            source: "source",
          },
        ],
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 1,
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
      printingId: "repeat_intrusion_patterns_rip-c062",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C062",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
