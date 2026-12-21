import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1250),
    title: "Auditor",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you install this ICE from HQ with a normal install action, you may choose any position for it on the chosen fort.\n→ Do 1 Net damage.\n→ End the run if at least 1 subroutine resolved during the encounter associated with the last ICE passage completed in this run before this encounter began.\nPassing unrezzed ICE or bypassing ICE counts as a passage with no resolved subroutines.",
    localizations: {
      fr: {
        title: "Auditeur",
        rulesText:
          "Lorsque vous installez cette glace depuis le HQ au moyen d’une action d’installation normale, vous pouvez choisir n’importe quelle position sur le fort choisi.\n→ Infligez 1 dégât réseau.\n→ Mettez fin au piratage si au moins 1 routine s’est résolue lors de la rencontre du dernier franchissement de glace achevé dans ce piratage avant la rencontre actuelle.\nFranchir une glace non rezzée ou la contourner compte comme un franchissement sans routine résolue.",
      },
      de: {
        title: "Revisor",
        rulesText:
          "Wenn du dieses ICE mit einer normalen Installationsaktion aus HQ installierst, darfst du seine Position am gewählten Fort frei wählen.\n→ Verursache 1 Netzwerkschaden.\n→ Beende den Run, falls bei der letzten ICE-Passage dieses Runs vor Beginn dieser Begegnung mindestens 1 Subroutine während der zugehörigen Begegnung ausgeführt wurde.\nUngerezztes oder umgangenes ICE zählt als Passage ohne ausgeführte Subroutine.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-6595d8fc-5535-4942-9f15-faf6d4acb717:65cee7f06969aaee6b837073ded69ecb95e1f6f14c457c6172815df7c4c22d78",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sentry", "ap"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 4 },
    },
    installCapabilities: [
      {
        kind: "choose_position_on_normal_hq_install",
        visibility: "public",
      },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("printed_net_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: 1,
        preventable: true,
      },
      {
        capabilityKey: capabilityKey("printed_last_passage_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run_if_last_passage_resolved",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c73",
      setId: "maintenance-window",
      collectorNumber: "MW-C73",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
