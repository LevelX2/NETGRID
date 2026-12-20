import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1163),
    title: "Lingering Brain-Death",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When Runner accesses Lingering Brain-Death, it does 1 brain damage for each [4] you pay. Ignore this effect if Runner accesses it from the Archives. If Lingering Brain-Death is accessed from R&D, Runner must show it to you.",
    localizations: {
      de: {
        title: "Schleichender Hirntod",
        rulesText:
          "Greift der Runner auf diese Node zu, verursacht sie für je [4], die du zahlst, 1 Hirnschaden. Ignoriere diesen Effekt, wenn der Runner aus dem Archiv auf sie zugreift. Greift er aus F&E auf sie zu, muss er sie dir zeigen.",
      },
      fr: {
        title: "Mort cérébrale progressive",
        rulesText:
          "Lorsque le Runner accède à Mort cérébrale progressive, cette carte inflige 1 dégât cérébral pour chaque [4] que vous payez. Ignorez cet effet si le Runner y accède depuis les Archives. S’il y accède depuis la R&D, il doit vous montrer cette carte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c063--schleichender-hirntod--lingering-brain-death",
        note: "Original-PDF S. 8. Ein gewählter Gesamtbetrag in Vierer-Schritten bestimmt die Stärke einer einzigen verhinderbaren Core-Schadensinstanz.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "ambush"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    accessEffects: [
      {
        capabilityKey: capabilityKey("access_pay_four_per_core_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed", "hq", "rd", "archives"],
        installedSourceActivation: "any_rez_state",
        ignoreIfAccessedFrom: ["archives"],
        revealIfAccessedFrom: ["rd"],
        cost: {
          kind: "corp_may_pay_credits",
          amount: 4,
          repeat: "per_damage_increment",
        },
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "core",
            amount: 1,
            preventable: true,
            visibility: "hidden_info_barrier",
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
        role: "remote_asset_trap",
      },
      {
        kind: "strategic_role",
        role: "punish_payoff",
      },
      {
        kind: "strategic_role",
        role: "enabler",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.ambush_bluff",
      },
      {
        kind: "line_support",
        lineKey: "corp.ambush_bluff",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ambush_bluff",
        role: "punish_payoff",
        roleDetail: "access_core_damage_payoff",
        confidence: "high",
        rationale:
          "Der skalierbare Zugriffsschaden entsteht nur gegen tatsächlich bezahlte Credits und nicht im Archiv.",
      },
      {
        kind: "tactic_interpretation",
        signal: "access.punish",
        use: "access.punish",
      },
      {
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
      {
        kind: "tactic_interpretation",
        signal: "remote.ambush",
        use: "remote.ambush",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "low",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c063",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C063",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
