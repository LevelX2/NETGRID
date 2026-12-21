import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(571),
    title: "Jenny Jett",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When the Runner passes this fort’s last ice or starts a run on this fort while it has no ice, you may install a piece of ice from HQ in the innermost position. Pay [1] per ice already on the fort. The Runner is now approaching the new ice.\n\nUse only once per run on this fort.",
    localizations: {
      fr: {
        title: "Jenny Jett",
        rulesText:
          "Une fois par piratage de ce fort, lorsque le Runner franchit sa dernière glace ou commence à le pirater alors qu’aucune glace ne le protège, vous pouvez installer une glace du HQ à la position la plus intérieure. Payez [1] par glace qui protège déjà le fort. Le Runner approche maintenant de la nouvelle glace.",
      },
      de: {
        title: "Jenny Jett",
        rulesText:
          "Wenn der Runner hier das letzte ICE passiert oder einen Run ohne ICE startet, darfst du ein ICE aus HQ an der innersten Position installieren. Zahle 1 Credit je bereits hier installiertem ICE. Der Runner nähert sich dem neuen ICE.\n\nNur einmal pro Run hier.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_359_jenny-jett",
      },
      {
        source: "project_ruling",
        reference: "docs/source/Netrunner Errata 1.70.md#Jenny Jett",
        note: "Canonical trigger wording and normal ICE-install cost modifiers.",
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
        rezCost: 1,
        trashCost: 1,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    fortRunWindows: [
      {
        capabilityKey: capabilityKey(
          "fort_run_windows_install_hq_ice_innermost_after_successful_run_before_successful_run_finalizes_on_this_fort",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "install_hq_ice_innermost_after_successful_run",
        timing: "before_successful_run_finalizes_on_this_fort",
        hqCard: "ice",
        installCost: "one_per_existing_ice_on_fort",
        limit: "once_per_run_per_source",
        visibility: "hidden_info_barrier",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "remote_upgrade_support",
      },
      {
        kind: "plan_role",
        role: "remote_upgrade_reactive_defense",
      },
      {
        kind: "plan_role",
        role: "build_scoring_remote",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "strategic_role",
        role: "defensive_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "line_support",
        lineKey: "corp.remote_scoring",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "successful_run_hq_ice_insert",
        confidence: "medium",
        rationale:
          "Installs HQ ICE during the run and increases server structure.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.remote_scoring",
        role: "defensive_tool",
        roleDetail: "successful_run_hq_ice_insert_defense",
        confidence: "high",
        rationale:
          "Can block or tax access after an apparently successful remote run.",
      },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
      {
        kind: "remote_role",
        role: "scoring_protection",
        threatLevel: "high",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "medium",
      },
      {
        kind: "target_preference",
        purpose: "choose_hq_ice_for_immediate_innermost_install",
        preferences: [
          "blocks_relevant_run_path",
          "high_break_cost_without_bonus",
          "type_missing_in_current_rig",
        ],
        avoid: [
          "unaffordable_after_install",
          "option_with_no_visible_current_payoff",
        ],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_359_jenny-jett",
      setId: "originalset-v1",
      collectorNumber: "359",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
