import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1150),
    title: "Net-Psychosis",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if Runner is tagged and made at least 2 runs last turn. Give Runner 1 Net-Psychosis counter. At the end of Runner’s turn, if they made fewer runs than they have Net-Psychosis counters, do 1 unpreventable meat damage. Runner may spend an action to trash a program and remove 1 Net-Psychosis counter.",
    localizations: {
      de: {
        title: "Netzpsychose",
        rulesText:
          "Spiele diese Karte nur, wenn der Runner getaggt ist und in seinem letzten Zug mindestens 2 Runs durchgeführt hat. Gib ihm 1 Netzpsychosemarker. Hat er in seinem Zug weniger Runs durchgeführt, als er Netzpsychosemarker hat, erleidet er am Zugende 1 unverhinderbaren Fleischschaden.\nRunner, 1 Aktion: Trashe ein Programm, um 1 Netzpsychosemarker zu entfernen.",
      },
      fr: {
        title: "Psychose réseau",
        rulesText:
          "Ne jouez cette carte que si le Runner est tagué et a effectué au moins 2 piratages à son dernier tour. Donnez-lui 1 pion Psychose réseau. À la fin du tour du Runner, s’il a effectué moins de piratages qu’il n’a de pions Psychose réseau, infligez-lui 1 dégât physique qui ne peut pas être prévenu. Le Runner peut dépenser une action pour effacer un programme et retirer 1 pion Psychose réseau.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c050--netzpsychose--net-psychosis",
        note: "RIP-C050, Original-PDF S. 7, Zeile 1 Spalte 2. Öffentlicher Spielerstatus, begonnene Runs, genau ein unverhinderbarer Schadenspunkt pro nicht erfülltem Zug und ein Marker pro bezahlter Programmentsorgung.",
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
      capabilityKey: capabilityKey("corp_utility_grant_runner_run_quota"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "grant_runner_run_quota",
      minimumRunnerTags: 1,
      minimumRunsLastTurn: 2,
      damageAmount: 1,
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
      printingId: "repeat_intrusion_patterns_rip-c050",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C050",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
