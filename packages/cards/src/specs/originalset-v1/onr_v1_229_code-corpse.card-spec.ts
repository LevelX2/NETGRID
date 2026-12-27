import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(441),
    title: "Code Corpse",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“We buried him yesterday.”\n“Tell him that.”",
    rulesText:
      "[Subroutine] Do 1 brain damage.\n[Subroutine] Do 1 brain damage.\n[Subroutine] End the run.",
    localizations: {
      fr: {
        title: "Cadavre de code",
        flavorText: "« On l’a enterré hier. »\n« Va le lui dire. »",
        rulesText:
          "[Subroutine] Infligez 1 dégât cérébral.\n[Subroutine] Infligez 1 dégât cérébral.\n[Subroutine] Mettez fin au piratage.",
      },
      de: {
        title: "Codeleiche",
        flavorText: "„Wir haben ihn gestern beerdigt.“\n„Dann sag ihm das.“",
        rulesText:
          "[Subroutine] Verursache 1 Hirnschaden.\n[Subroutine] Verursache 1 Hirnschaden.\n[Subroutine] Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_229_code-corpse",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ap", "ice", "sentry", "zombie"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 10,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 5,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("printed_subroutines_damage_brain"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "brain",
        amount: 1,
        preventable: true,
      },
      {
        capabilityKey: capabilityKey("printed_subroutines_damage_brain_a"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "brain",
        amount: 1,
        preventable: true,
      },
      {
        capabilityKey: capabilityKey("printed_subroutines_end_the_run"),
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
        kind: "strategic_role",
        role: "punish_payoff",
      },
      {
        kind: "line_support",
        lineKey: "corp.damage_kill",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.damage_kill",
        role: "punish_payoff",
        roleDetail: "brain_damage_ice",
        confidence: "high",
        rationale:
          "ICE Semantic Review v1: Code Corpse bestätigt corp.damage_kill nur aus konkreten ICE-Funktionssignalen; Subtypen bleiben Kartendaten.",
      },
      {
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
      { kind: "plan_role", role: "brain_damage_pressure" },
      { kind: "plan_role", role: "runner_hand_size_pressure" },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_229_code-corpse",
      setId: "originalset-v1",
      collectorNumber: "229",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
