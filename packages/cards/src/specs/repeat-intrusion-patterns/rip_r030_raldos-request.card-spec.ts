import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1207),
    title: "Raldo's Request",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run on HQ. If the run is successful, do not access cards. Instead, the Corp must show you all cards stored in HQ. You may trash any operation stored in HQ at a cost of [1] per card.",
    localizations: {
      de: {
        title: "Raldos Bitte",
        rulesText:
          "Führe einen Run auf HQ durch. Ist er erfolgreich, greife auf keine Karten zu. Stattdessen muss dir die Korp alle im HQ gespeicherten Karten zeigen. Du darfst beliebige im HQ gespeicherte Operationen für [1] pro Karte trashen.",
      },
      fr: {
        title: "La requête de Raldo",
        rulesText:
          "Effectuez un piratage contre le HQ. S’il réussit, n’accédez à aucune carte. À la place, la Corpo doit vous montrer toutes les cartes stockées dans le HQ. Vous pouvez effacer des opérations stockées dans le HQ pour [1] par carte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r030--raldos-bitte--raldos-request",
        note: "RIP-R030, PDF S. 4. Alle im HQ gespeicherten Karten werden nur dem Runner gezeigt. Kein Zugriff auf HQ-Hand, Upgrades oder Agenden. Der Runner kann null oder mehr Operationen für je einen Credit tatsächlich trashen.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sabotage"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("make_hq_run_review_and_trash_operations"),
        addressability: ["action", "plan", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "central_server", server: "hq" },
            successfulRunAccessReplacement: "private_hq_operation_review",
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r030",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R030",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
