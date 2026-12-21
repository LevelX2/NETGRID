import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(691),
    title: "Mule",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When this encounter begins, you may put 1 wear counter on Mule. If you do, add the following subroutine before its other subroutines for this encounter: “→ Trash 1 face-up installed Runner program of your choice.”\n→ The Runner loses 2 credits, or all remaining credits if fewer.\n→ End the run.",
    localizations: {
      fr: {
        title: "Mule",
        rulesText:
          "Au début de cette rencontre, vous pouvez placer 1 marqueur de tension sur Mule. Si vous le faites, ajoutez la routine suivante avant ses autres routines pour cette rencontre : « → Effacez 1 programme du Runner installé face visible, à votre choix. »\n→ Le Runner perd 2 crédits, ou tous ses crédits restants s’il en a moins.\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Maultier",
        rulesText:
          "Bei Begegnungsbeginn darfst du 1 Verschleißmarker auf Maultier legen. Wenn du das tust, füge für diese Begegnung vor seinen übrigen Subroutinen hinzu: „→ Trashe 1 offen installiertes Runnerprogramm deiner Wahl.“\n→ Der Runner verliert 2 Credits, soweit vorhanden.\n→ Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-a20376c0-7ec5-4126-836a-8ea1085e6b58:62ae328f0a93da797305d13f61222499d8ea9d75371afa569bb1a497862fac63",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sentry", "killer"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 4 },
    },
    iceEncounter: {
      capabilityKey: capabilityKey("encounter_counter_subroutine"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "optional_counter_for_subroutine",
      counterType: "strain",
      amount: 1,
      counterEffect: {
        kind: "ice_strength",
        amountPerCounter: -1,
        minimumStrength: 0,
      },
      position: "before_existing",
      subroutine: {
        kind: "trash_installed_program",
        programTarget: "faceup_runner_controlled_programs",
        visibility: "public",
      },
      visibility: "public",
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_runner_lose_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_lose_credits",
        amount: 2,
      },
      {
        capabilityKey: capabilityKey("subroutine_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      { kind: "plan_role", role: "protect_remote" },
      { kind: "strategic_role", role: "tax_tool" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c35",
      setId: "maintenance-window",
      collectorNumber: "MW-C35",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
