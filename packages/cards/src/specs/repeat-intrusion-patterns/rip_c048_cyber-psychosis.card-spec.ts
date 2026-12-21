import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1308),
    title: "Cyber-Psychosis",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if Runner is tagged and has installed cybernetic hardware. Give them a Cyber-Psychosis counter. While they have one or more, roll as they start each run: 1 redirects to HQ, 2 to R&D, 3 makes them jack out before any encounter or access. Runner may spend an action and trash one cybernetic hardware to remove one counter.",
    localizations: {
      de: {
        title: "Cyberpsychose",
        rulesText:
          "Spiele diese Karte nur gegen einen getaggten Runner mit installierter kybernetischer Hardware. Gib ihm 1 Cyberpsychosemarker. Solange er einen hat, würfle zu Beginn jedes Runs. Bei 1 führt der Run auf HQ, bei 2 auf F&E. Bei 3 muss er den Run vor jeder Begegnung und jedem Zugriff abbrechen.\nRunner, 1 Aktion: Trashe eine kybernetische Hardwarekarte, um 1 Cyberpsychosemarker zu entfernen.",
      },
      fr: {
        title: "Cyberpsychose",
        rulesText:
          "Ne jouez cette carte que si le Runner est tagué et a installé du matériel Cybernétique. Donnez-lui un pion Cyberpsychose. Tant qu’il en a au moins un, lancez un dé au début de chacun de ses piratages : sur 1, redirigez-le vers le HQ ; sur 2, vers la R&D ; sur 3, le Runner se déconnecte avant toute rencontre ou tout accès. Le Runner peut dépenser une action et effacer un matériel Cybernétique pour retirer un pion.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c048--netzpsychose--cyber-psychosis",
        note: "Original-PDF Korp S. 6, Z. 2, Sp. 4. Bei beliebig vielen Markern würfelt ein angekündigter Run genau einmal.",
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
    corpUtility: {
      capabilityKey: capabilityKey("corp_utility_grant_runner_cyber_psychosis"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "grant_runner_cyber_psychosis",
      minimumRunnerTags: 1,
      removalClickCost: 1,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "strategic_role", role: "punish_payoff" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c048",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C048",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
