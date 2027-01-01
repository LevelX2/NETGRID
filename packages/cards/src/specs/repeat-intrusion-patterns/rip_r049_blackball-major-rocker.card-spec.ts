import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1261),
    title: "Blackball, Major Rocker",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of your turn, gain [1] for each rezzed node or upgrade.\nThe Corp may take an action and pay [5] to return Blackball, Major Rocker to the Runner's hand.",
    localizations: {
      de: {
        title: "Blackball, Rockstar",
        rulesText:
          "Erhalte zu Beginn deines Zuges [1] für jede gerezzte Node und jedes gerezzte Upgrade.\nDie Korp darf eine Aktion ausgeben und [5] zahlen, um „Blackball, Rockstar“ auf die Hand des Runners zurückzugeben.",
      },
      fr: {
        title: "Blackball, star du rock",
        rulesText:
          "Au début de votre tour, gagnez [1] par Node rezzé ou Extension rezzée.\nLa Corpo peut dépenser une action et payer [5] pour renvoyer Blackball, star du rock dans la main du Runner.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r049--blackball-rockstar--blackball-major-rocker",
        note: "RIP-R049; Runner Seite 7, Zeile 1, Spalte 1. Der öffentliche Board-Zustand zählt beim Effekt; die Korp zahlt für Rückgabe, nicht für Trash.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "rockerboy", "unique"],
      numeric: {
        installCost: 5,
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
    lifecycle: {
      start_of_runner_turn: [
        {
          effects: [
            {
              kind: "gain_credits",
              recipient: "controller",
              amount: 1,
              per: { of: "rezzed_corp_root_cards" },
              visibility: "public",
            },
          ],
        },
      ],
    },
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_return_resource_source"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_return_installed_runner_resource",
      timing: "corp_main",
      cost: { clicks: 1, credits: 5 },
      target: "source",
      trashCannotBePrevented: false,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r049",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R049",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
