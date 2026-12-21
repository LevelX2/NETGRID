import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(570),
    title: "Dr. Dreff",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Once per run on this fort, when Runner passes its last ice or starts a run on it with no ice, you may choose an ice card from HQ. Pay half its rez cost, rounded down, to make Runner encounter it. Runner must pass it for the run to be successful. Trash that ice after the encounter.",
    localizations: {
      fr: {
        title: "Dr Dreff",
        rulesText:
          "Une fois par piratage de ce fort, lorsque le Runner franchit sa dernière glace ou commence à le pirater alors qu’aucune glace ne le protège, vous pouvez choisir une glace du HQ. Payez la moitié de son coût de rez, arrondie à l’inférieur, pour que le Runner rencontre cette glace. Il doit la franchir pour que le piratage réussisse. Effacez-la après la rencontre.",
      },
      de: {
        title: "Dr. Dreff",
        rulesText:
          "Passiert der Runner hier das letzte ICE oder startet einen Run ohne ICE, darfst du ein HQ-ICE wählen.\n\nZahle seine halben Rezkosten, abgerundet: Der Runner begegnet ihm. Der Run ist erst nach seiner Passage erfolgreich. Trashe es nach der Begegnung. Nur einmal pro Run hier.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_358_dr-dreff",
      },
      {
        source: "project_ruling",
        reference: "docs/source/Netrunner Errata 1.70.md#Dr. Dreff",
        note: "Canonical trigger wording plus not-installed/not-rezzed encounter rulings.",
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
        rezCost: 0,
        trashCost: 3,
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
          "fort_run_windows_temporary_hq_ice_encounter_after_successful_run_before_successful_run_finalizes_on_this_fort",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "temporary_hq_ice_encounter_after_successful_run",
        timing: "before_successful_run_finalizes_on_this_fort",
        hqCard: "ice",
        cost: "half_rez_cost_rounded_down",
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
        role: "remote_upgrade_tax",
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
        roleDetail: "successful_run_temporary_hq_ice_encounter",
        confidence: "medium",
        rationale:
          "Forces an additional temporary ICE encounter from HQ after an apparent successful run; taxes the run path without actually installing the ICE.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.remote_scoring",
        role: "defensive_tool",
        roleDetail: "successful_run_temporary_hq_ice_encounter_defense",
        confidence: "high",
        rationale:
          "Can revoke a successful remote run unless the Runner also passes the temporary HQ ICE encounter.",
      },
      {
        kind: "remote_role",
        role: "run_tax",
        threatLevel: "medium",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "low",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "fort_run_windows_temporary_hq_ice_encounter_after_successful_run_before_successful_run_finalizes_on_this_fort",
        ),
        annotations: [
          {
            kind: "target_preference",
            purpose: "choose_hq_ice_for_temporary_encounter",
            preferences: [
              "blocks_relevant_run_path",
              "adds_relevant_encounter_tax",
              "high_run_denial_payoff",
              "multi_subroutine_ice",
            ],
            avoid: ["low_impact_ice", "insufficient_post_payment_reserve"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_358_dr-dreff",
      setId: "originalset-v1",
      collectorNumber: "358",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
