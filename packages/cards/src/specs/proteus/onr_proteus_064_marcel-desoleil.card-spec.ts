import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(122),
    title: "Marcel DeSoleil",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[2], Trash the top two cards stored in R&D: Repeat one subroutine on a piece of ice on this fort, until the end of the run. Treat the copy of the subroutine as if it appeared immediately after the original subroutine. Use this ability only during a run.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("during_run_trash_rd_and_copy_subroutine"),
        actionLabel: "Trash the top two R&D cards to copy a subroutine",
      },
    ],
    localizations: {
      fr: {
        title: "Marcel DeSoleil",
        rulesText:
          "[2], effacez les deux cartes du dessus de la R&D : dupliquez une routine d’une glace de ce fort jusqu’à la fin du piratage. Traitez la copie comme si elle se trouvait immédiatement après la routine d’origine. N’utilisez cette capacité que pendant un piratage.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "during_run_trash_rd_and_copy_subroutine",
            ),
            actionLabel:
              "Effacer les deux cartes du dessus de la R&D pour dupliquer une routine",
          },
        ],
      },
      de: {
        title: "Marcel DeSoleil",
        rulesText:
          "[2], trashe die obersten zwei Karten von F&E: Kopiere bis zum Ende des Runs eine Subroutine eines ICE an diesem Datenfort. Die Kopie steht direkt hinter dem Original. Nur während eines Runs.",

        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "during_run_trash_rd_and_copy_subroutine",
            ),
            actionLabel: "Subroutine kopieren",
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
        reference: "onr_proteus_064_marcel-desoleil",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["sysop"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("during_run_trash_rd_and_copy_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_during_run",
        costs: [
          {
            kind: "credit",
            amount: 2,
          },
          {
            kind: "trash_corp_rd_top",
            amount: 2,
          },
        ],
        effects: [
          {
            kind: "copy_same_fort_ice_subroutine_for_run",
            target: "chosen_same_fort_ice_subroutine",
            append: "immediately_after_original",
            cleanup: "run_end",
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
        role: "build_scoring_remote",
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
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "ice_subroutine_repeat_support",
        evidenceProfile: "ice_subroutine_repeat_support",
        confidence: "high",
        rationale: "Repeats an ICE subroutine; R&D trash is the cost risk.",
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "low",
      },
      {
        kind: "risk_interpretation",
        risk: "rd_top_two_card_sacrifice",
        severity: "high",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey("during_run_trash_rd_and_copy_subroutine"),
        annotations: [
          {
            kind: "target_preference",
            purpose: "repeat_subroutine_on_fort_ice",
            preferences: [
              "repeat_high_damage_subroutine",
              "repeat_program_trash_subroutine",
              "repeat_hardware_trash_subroutine",
              "repeat_dangerous_tag_subroutine",
              "repeat_end_the_run_subroutine",
              "adds_relevant_encounter_tax",
            ],
            avoid: ["insufficient_post_payment_reserve"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_064_marcel-desoleil",
      setId: "proteus",
      collectorNumber: "P064",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
