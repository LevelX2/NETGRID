import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const installedUnrezzedDamage = capabilityKey("installed_unrezzed_damage");
const installedCounterDamage = capabilityKey("installed_counter_damage");
const centralCounterDamage = capabilityKey("central_counter_damage");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(560),
    title: "Virus Test Site",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Advanceable before and after rez.\nOn access outside Archives: 1 Net damage. If rezzed: 2 per advancement counter (minimum 1). On R&D access, Runner shows you this card.",
    localizations: {
      fr: {
        title: "Site d’essais de virus",
        rulesText:
          "Vous pouvez avancer cette carte avant ou après l’avoir rezzée.\nLorsque le Runner y accède hors des Archives, infligez-lui 1 point de dégâts réseau. Si cette carte est rezzée, infligez-lui à la place 2 points de dégâts réseau par pion Avancement sur celle-ci (minimum 1). S’il y accède depuis la R&D, le Runner vous montre cette carte.",
      },
      de: {
        title: "Virustestgelände",
        rulesText:
          "Vor und nach dem Rezzen entwickelbar.\nBei Zugriff außerhalb des Archivs: 1 Netzwerkschaden. Gerezzt: 2 je Entwicklungsmarker (mind. 1). Bei Zugriff aus F&E zeigt der Runner dir die Karte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "onr_v1_348_virus-test-site" },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ambush"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    advanceable: { while: "installed_before_and_after_rez" },
    accessEffects: [
      {
        capabilityKey: installedUnrezzedDamage,
        addressability: ["plan", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed"],
        installedSourceActivation: "unrezzed_only",
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "net",
            amount: 1,
            preventable: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
      {
        capabilityKey: installedCounterDamage,
        addressability: ["plan", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed"],
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "damage_from_source_advancement_counters",
            recipient: "runner",
            damageType: "net",
            amountPerCounter: 2,
            minimumAmount: 1,
            preventable: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
      {
        capabilityKey: centralCounterDamage,
        addressability: ["plan", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["hq", "rd", "archives"],
        ignoreIfAccessedFrom: ["archives"],
        revealIfAccessedFrom: ["rd"],
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "damage_from_source_advancement_counters",
            recipient: "runner",
            damageType: "net",
            amountPerCounter: 2,
            minimumAmount: 1,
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
      { kind: "strategy_anchor", strategyKey: "corp.ambush_bluff" },
      {
        kind: "line_support",
        lineKey: "corp.ambush_bluff",
        support: "supports",
      },
      {
        kind: "line_support",
        lineKey: "corp.damage_kill",
        support: "supports",
      },
      { kind: "strategic_role", role: "punish_payoff" },
      { kind: "plan_role", role: "remote_asset_trap" },
      {
        kind: "tactic_interpretation",
        signal: "access.punish",
        use: "access.punish",
      },
      {
        kind: "tactic_interpretation",
        signal: "remote.ambush",
        use: "remote.ambush",
      },
      {
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ambush_bluff",
        role: "punish_payoff",
        roleDetail: "access_net_damage_payoff",
        confidence: "high",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.damage_kill",
        role: "punish_payoff",
        roleDetail: "access_net_damage_payoff",
        confidence: "medium",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "low",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_348_virus-test-site",
      setId: "originalset-v1",
      collectorNumber: "348",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
