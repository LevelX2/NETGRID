import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1264),
    title: "Gwen Pyro, Media Personality",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "The Corp must pay [2], in addition to normal costs, to play an operation while Gwen Pyro, Media Personality is in play.\nThe Corp may take an action and pay [6] to return Gwen Pyro, Media Personality to the Runner's hand.",
    localizations: {
      de: {
        title: "Gwen Pyro, Medienstar",
        rulesText:
          "Solange Gwen Pyro im Spiel ist, muss die Korp zum Spielen einer Operation zusätzlich zu den normalen Kosten [2] zahlen.\nDie Korp darf eine Aktion ausgeben und [6] zahlen, um „Gwen Pyro, Medienstar“ auf die Hand des Runners zurückzugeben.",
      },
      fr: {
        title: "Gwen Pyro, vedette des médias",
        rulesText:
          "Tant que Gwen Pyro, vedette des médias est en jeu, la Corpo doit payer [2] en plus des coûts normaux pour jouer une opération.\nLa Corpo peut dépenser une action et payer [6] pour renvoyer Gwen Pyro, vedette des médias dans la main du Runner.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r056--gwen-pyro-medienstar--gwen-pyro-media-personality",
        note: "RIP-R056; Runner Seite 7, Zeile 2, Spalte 4. Nur Operationskosten, auch bei X; das Geld geht nicht an den Runner. Die Zahlung endet bei Verlassen des Spiels.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "media", "unique"],
      numeric: {
        installCost: 6,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "runner" },
    runnerCorpOperationSurcharge: {
      capabilityKey: capabilityKey("extra_credits_play_corp_operations"),
      addressability: ["plan", "debug"],
      kind: "additional_credits_to_play_corp_operation",
      credits: 2,
      visibility: "public",
    },
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_return_resource_source"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_return_installed_runner_resource",
      timing: "corp_main",
      cost: { clicks: 1, credits: 6 },
      target: "source",
      trashCannotBePrevented: false,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r056",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R056",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
