import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(91),
    title: "Mobile Barricade",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "*Do 1 Net damage.\n*End the run.\n\n[1]: Move Mobile Barricade and insert it in a different position on this data fort. Use this ability only at the start of a run on this data fort. You may use this ability even if Mobile Barricade is unrezzed, in which case, you reveal it.",
    localizations: {
      fr: {
        title: "Barricade mobile",
        rulesText:
          "*Infligez 1 dégât réseau.\n*Mettez fin au piratage.\n\n[1]: Déplacez Barricade mobile vers une autre position de glace sur ce fort de données. N’utilisez cette capacité qu’au début d’un piratage de ce fort. Vous pouvez l’utiliser même si Barricade mobile n’est pas rezzée ; dans ce cas, révélez-la.",
      },
      de: {
        title: "Mobile Barrikade",
        rulesText:
          "*Verursache 1 Netzwerkschaden.\n*Beende den Run.\n\n[1]: Versetze Mobile Barricade an eine andere ICE-Position dieses Datenforts. Nur zu Beginn eines Runs hier. Auch ungerezzt darfst du es so versetzen; decke es dann auf.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_033_mobile-barricade",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["wall"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 6,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 3,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_net_damage_one"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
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
        capabilityKey: capabilityKey("start_run_move_source_within_fort"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "move_self_to_different_position_on_same_fort",
        timing: "start_of_run_on_this_fort",
        cost: {
          kind: "credit",
          amount: 1,
        },
        target: "different_position_on_same_fort",
        revealIfUnrezzed: true,
        limit: "once_per_run_per_source",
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
        kind: "tactic_interpretation",
        signal: "damage.payoff",
        use: "damage.payoff.runner",
      },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
      {
        kind: "target_preference",
        purpose: "move_mobile_ice_within_current_fort",
        preferences: [
          "current_run_path_relevance",
          "adds_relevant_encounter_tax",
          "high_run_denial_payoff",
        ],
        avoid: ["avoid_revealing_high_value_hidden_ice_without_need"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_033_mobile-barricade",
      setId: "proteus",
      collectorNumber: "P033",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
