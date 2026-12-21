import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(79),
    title: "Dog Pile",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "*Do 1 Net damage for each rezzed piece of ice installed outside Dog Pile.\n*End the run.\n\nDog Pile has +1 strength for each rezzed piece of ice installed outside it.",
    localizations: {
      fr: {
        title: "Meute à l’assaut",
        rulesText:
          "*Infligez 1 dégât réseau pour chaque glace rezzée installée plus à l’extérieur que « Meute à l’assaut » sur ce fort.\n*Mettez fin au piratage.\n\n« Meute à l’assaut » a +1 en force pour chaque glace rezzée installée plus à l’extérieur sur ce fort.",
      },
      de: {
        title: "Hunderudel",
        rulesText:
          "*Verursache 1 Netzwerkschaden je weiter außen installiertem gerezztem ICE an diesem Datenfort.\n*Beende den Run.\n\nDog Pile hat +1 Stärke je weiter außen installiertem gerezztem ICE an diesem Datenfort.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_021_dog-pile",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["ap", "sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 5,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 0,
      },
    },
    relativeIce: {
      capabilityKey: capabilityKey(
        "outside_rezzed_ice_strength_and_net_damage",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "rezzed_ice_outside_this_ice",
      strengthBonusPerCount: 1,
      dynamicDamageSubroutine: {
        amountPerCount: 1,
        visibility: "public",
        subroutineCapabilityKey: capabilityKey(
          "subroutine_relative_net_damage",
        ),
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_relative_net_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: {
          kind: "derived",
          source: "relative_ice_dynamic_damage",
          ownerCapabilityKey: capabilityKey(
            "outside_rezzed_ice_strength_and_net_damage",
          ),
        },
        preventable: true,
      },
      {
        capabilityKey: capabilityKey("subroutine_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
      {
        kind: "plan_role",
        role: "protect_remote",
      },
      {
        kind: "strategic_role",
        role: "punish_payoff",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.ice_tax_glacier",
      },
      {
        kind: "line_support",
        lineKey: "corp.damage_kill",
        support: "supports",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.damage_kill",
        role: "punish_payoff",
        roleDetail: "position_scaling_net_damage_ice",
        evidenceProfile: "position_scaling_net_damage_ice",
        confidence: "medium",
        rationale:
          "v2: Net damage skaliert mit äußerem rezzed ICE; Damage-Kill-Payoff ist vorhanden, aber niedriger als Bug Zapper.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "position_scaling_strength_tax_ice",
        evidenceProfile: "position_scaling_strength_tax_ice",
        confidence: "high",
        rationale:
          "v2: Zusätzlich zum skalierenden Schaden skaliert die Stärke mit äußerem rezzed ICE.",
      },
      {
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_021_dog-pile",
      setId: "proteus",
      collectorNumber: "P021",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
