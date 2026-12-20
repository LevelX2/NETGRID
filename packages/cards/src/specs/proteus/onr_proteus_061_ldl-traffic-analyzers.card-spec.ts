import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(119),
    title: "LDL Traffic Analyzers",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may advance LDL Traffic Analyzers before and after you rez it.\nYou may rez LDL Traffic Analyzers during a trace attempt.\nLDL Traffic Analyzers advancement counter: Gain [5]. Use this ability only during a trace attempt. When the trace attempt ends, return to the bank any of the [5] you did not spend.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("self_rez_during_trace_attempt"),
        actionLabel: "Rez during a trace",
      },
      {
        capabilityKey: capabilityKey(
          "trace_window_spend_advancement_for_trace_credits",
        ),
        actionLabel: "Spend an advancement counter for 5 trace credits",
      },
    ],
    localizations: {
      fr: {
        title: "Analyseurs de trafic LDL",
        rulesText:
          "Vous pouvez avancer les Analyseurs de trafic LDL avant et après les avoir rezzés.\nVous pouvez rezzer les Analyseurs de trafic LDL pendant une tentative de Trace.\nPion d’avancement des Analyseurs de trafic LDL : gagnez [5]. N’utilisez cette capacité que pendant une tentative de Trace. À la fin de la tentative, rendez à la banque la part de ces [5] que vous n’avez pas dépensée.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("self_rez_during_trace_attempt"),
            actionLabel: "Rezzer pendant une Trace",
          },
          {
            capabilityKey: capabilityKey(
              "trace_window_spend_advancement_for_trace_credits",
            ),
            actionLabel:
              "Dépenser un pion d’avancement pour 5 crédits de Trace",
          },
        ],
      },
      de: {
        title: "LDL-Verkehrsanalyse",
        rulesText:
          "Du darfst LDL Traffic Analyzers vor und nach dem Rezzen entwickeln sowie während eines Trace-Versuchs rezzen.\n\nEntferne einen Entwicklungsmarker von LDL Traffic Analyzers: Erhalte [5]. Nur während eines Trace-Versuchs. Gib bei dessen Ende alle nicht ausgegebenen [5] an die Bank zurück.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("self_rez_during_trace_attempt"),
            actionLabel: "Während des Trace rezzen",
          },
          {
            capabilityKey: capabilityKey(
              "trace_window_spend_advancement_for_trace_credits",
            ),
            actionLabel: "Entwicklungsmarker für 5 temporäre Credits ausgeben",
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
        reference: "onr_proteus_061_ldl-traffic-analyzers",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["asset", "node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 4,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    advanceable: {
      while: "installed_before_and_after_rez",
    },
    selfRezWindows: [
      {
        capabilityKey: capabilityKey("self_rez_during_trace_attempt"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trace_attempt",
        visibility: "public",
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey(
          "trace_window_spend_advancement_for_trace_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_trace_window",
        costs: [
          {
            kind: "advancement_counter",
            amount: 1,
            source: "source",
          },
        ],
        condition: {
          kind: "source_has_advancement_counters",
          minimum: 1,
        },
        effects: [
          {
            kind: "gain_temporary_trace_credits",
            recipient: "corp",
            amount: 5,
            usableFor: "unrestricted_during_current_trace",
            cleanup: "trace_end",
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
        role: "recover_economy",
      },
      {
        kind: "strategic_role",
        role: "enabler",
      },
      {
        kind: "line_support",
        lineKey: "corp.tag_trace_punish",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.tag_trace_punish",
        role: "enabler",
        roleDetail: "trace_credit_enabler",
        evidenceProfile: "trace_credit_enabler",
        confidence: "medium",
        rationale:
          "Advancement counters convert to temporary credits that expire with the current trace; the credits are not purpose-restricted.",
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "medium",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_061_ldl-traffic-analyzers",
      setId: "proteus",
      collectorNumber: "P061",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
