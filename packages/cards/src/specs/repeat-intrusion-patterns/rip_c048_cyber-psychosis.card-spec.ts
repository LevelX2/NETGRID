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
      "Requires a tagged Runner with cybernetic hardware installed. Give them 1 Cyber-Psychosis counter.\nWhile they have one, roll at run start. Redirect to HQ on 1, R&D on 2. On 3, they jack out before encounters or access.\nRunner, 1 action: Trash a cybernetic hardware card to remove 1 such counter.",
    localizations: {
      de: {
        title: "Cyberpsychose",
        rulesText:
          "Nur gegen einen getaggten Runner mit installierter kybernetischer Hardware spielbar. Gib ihm 1 Cyberpsychosemarker.\nSolange er einen hat, würfle zu Runbeginn. Bei 1 führt der Run auf HQ, bei 2 auf F&E. Bei 3 muss er vor jeder Begegnung und jedem Zugriff abbrechen.\nRunner, 1 Aktion: Trashe eine kybernetische Hardwarekarte, um 1 solchen Marker zu entfernen.",
      },
      fr: {
        title: "Cyberpsychose",
        rulesText:
          "Ne jouez cette carte que si le Runner est tagué et a installé du matériel Cybernétique. Donnez-lui un pion Cyberpsychose.\nTant qu’il en a au moins un, lancez un dé au début de chacun de ses piratages : sur 1, redirigez-le vers le HQ ; sur 2, vers la R&D ; sur 3, le Runner se déconnecte avant toute rencontre ou tout accès.\nLe Runner peut dépenser une action et effacer un matériel Cybernétique pour retirer un pion.",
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
