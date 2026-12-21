import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(76),
    title: "Datacomb",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "*End the run.\n\nIf Runner passes Datacomb, pay [1], or uninstall it and store it in HQ.",
    localizations: {
      fr: {
        title: "Alvéoles de données",
        rulesText:
          "*Mettez fin au piratage.\n\nSi le Runner franchit « Alvéoles de données », payez [1] ou désinstallez cette carte et remettez-la dans le HQ.",
      },
      de: {
        title: "Datenwabe",
        rulesText:
          "*Beende den Run.\n\nPassiert der Runner Datacomb, zahle [1] oder nimm es auf HQ zurück.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_018_datacomb",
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
        rezCost: 4,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 4,
      },
    },
    printedSubroutines: [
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
        kind: "strategic_role",
        role: "defensive_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "risk_interpretation",
        risk: "self_bounce_or_maintenance_cost",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_018_datacomb",
      setId: "proteus",
      collectorNumber: "P018",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
