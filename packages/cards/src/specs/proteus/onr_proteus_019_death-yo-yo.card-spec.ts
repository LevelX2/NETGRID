import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(77),
    title: "Death Yo-Yo",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "*Do 1 brain damage.\n*End the run.\n\nIf Runner passes Death Yo-Yo, you may choose to uninstall it, store it in HQ, and gain [1].",
    localizations: {
      fr: {
        title: "Yoyo de la mort",
        rulesText:
          "*Infligez 1 dégât cérébral.\n*Mettez fin au piratage.\n\nSi le Runner franchit « Yoyo de la mort », vous pouvez désinstaller cette carte, la remettre dans le HQ et gagner [1].",
      },
      de: {
        title: "Todesjojo",
        rulesText:
          "*Verursache 1 Hirnschaden.\n*Beende den Run.\n\nPassiert der Runner Death Yo-Yo, darfst du es auf HQ zurücknehmen und [1] erhalten.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_019_death-yo-yo",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["ap", "black_ice", "brainwipe", "sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 7,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 2,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_brain_damage_one"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "brain",
        amount: 1,
        preventable: true,
      },
      {
        capabilityKey: capabilityKey("subroutine_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
    fortRunWindows: [
      {
        capabilityKey: capabilityKey(
          "post_pass_return_source_to_hq_gain_credit",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_return_passed_ice_to_hq",
        timing: "after_runner_passes_this_ice",
        mode: "optional_return_gain",
        gainCredits: 1,
        visibility: "public",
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
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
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
        evidenceProfile: "brain_damage_ice",
        confidence: "high",
        rationale:
          "ICE Semantic Review v1: Death Yo-Yo bestätigt corp.damage_kill nur aus konkreten ICE-Funktionssignalen; Subtypen bleiben Kartendaten.",
      },
      {
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
      {
        kind: "risk_interpretation",
        risk: "optional_ice_return_to_hq_removes_server_defense",
        severity: "high",
        rationale:
          "The one-credit return also abandons the installed and rezzed board position before later runs.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_019_death-yo-yo",
      setId: "proteus",
      collectorNumber: "P019",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
