import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const capability = capabilityKey("reinstall_the_same_program_then_gain_tag");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1201),
    title: "Electronic Registration",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“You’re now registered as anonymous.”",
    rulesText:
      "Return an installed program to your hand and immediately reinstall it at no cost. The Corp gives you a tag.",
    capabilityText: [
      {
        capabilityKey: capability,
        actionLabel: "Reinstall the same program for free, then take a tag",
      },
    ],
    localizations: {
      de: {
        title: "Elektronische Registrierung",
        flavorText: "„Sie sind jetzt als anonym registriert.“",
        rulesText:
          "Nimm ein installiertes Programm zurück auf die Hand und installiere es sofort kostenlos erneut. Die Korp gibt dir einen Tag.",
        capabilityText: [
          {
            capabilityKey: capability,
            actionLabel:
              "Dasselbe Programm kostenlos neu installieren, danach einen Tag erhalten",
          },
        ],
      },
      fr: {
        title: "Enregistrement électronique",
        flavorText: "« Vous voilà inscrit comme anonyme. »",
        rulesText:
          "Reprenez en main un programme installé et réinstallez-le immédiatement sans frais. La Corpo vous donne 1 tag.",
        capabilityText: [
          {
            capabilityKey: capability,
            actionLabel:
              "Réinstaller gratuitement le même programme, puis recevoir un tag",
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
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r024--elektronische-registrierung--electronic-registration",
        note: "RIP-R024, PDF S. 3. Echte Rücknahme mit Leave-Play und Neueinbau derselben Karte. Der normale Tag-Präventionsweg folgt auf die Installation.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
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
    runnerEventTargetedEffect: {
      capabilityKey: capability,
      addressability: ["plan", "action", "quote", "debug"],
      kind: "return_and_reinstall_same_program",
      timing: "owner_main_outside_run",
      installCost: "free",
      additionalActions: 0,
      tagsAfterInstall: 1,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r024",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R024",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
