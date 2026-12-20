import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(87),
    title: "Marionette",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "*Trash a program.\n*End the run.\n\nIf Runner passes Marionette, pay [1], or uninstall it and store it in HQ.",
    localizations: {
      fr: {
        title: "Marionnette",
        rulesText:
          "*Effacez un programme.\n*Mettez fin au piratage.\n\nSi le Runner franchit Marionnette, payez [1] ou désinstallez cette glace et remettez-la dans le HQ.",
      },
      de: {
        title: "Marionette",
        rulesText:
          "*Trashe ein Programm.\n*Beende den Run.\n\nPassiert der Runner Marionette, zahle [1] oder nimm es auf HQ zurück.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_029_marionette",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["killer", "sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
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
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_trash_program"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trash_program",
      },
      {
        capabilityKey: capabilityKey("subroutine_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("post_pass_pay_or_return_source_to_hq"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_return_passed_ice_to_hq",
        timing: "after_runner_passes_this_ice",
        mode: "required_pay_or_return",
        paymentAmount: 1,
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
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
      {
        kind: "risk_interpretation",
        risk: "self_bounce_or_maintenance_cost",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_029_marionette",
      setId: "proteus",
      collectorNumber: "P029",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
