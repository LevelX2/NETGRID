import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1260),
    title: "ZZ37 Speed Chip Prototype",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you install ZZ37 Speed Chip Prototype, gain [1] and put [1] from the bank on this card.\nUse this credit only to pay for using killers during runs. If spent, replace it from the bank at the start of your next turn.\nIf any of your programs or hardware leaves play, trash this card.",
    localizations: {
      de: {
        title: "ZZ37-Speedchip-Prototyp",
        rulesText:
          "Erhalte bei der Installation dieser Hardware [1] und lege [1] aus der Bank darauf.\nNutze diesen Credit nur für den Einsatz von Killern während eines Runs. Verwendest du ihn, ersetze ihn zu Beginn deines nächsten Zuges aus der Bank.\nVerlässt eines deiner Programme oder eine deiner Hardwarekarten das Spiel, trashe diese Hardware.",
      },
      fr: {
        title: "Prototype de puce accélératrice ZZ37",
        rulesText:
          "Gagnez [1] lorsque vous installez Prototype de puce accélératrice ZZ37. À son installation, placez-y [1] de la banque.\nN’utilisez ce crédit que pour payer l’utilisation de Tueurs pendant les piratages. Si vous le dépensez, remplacez-le depuis la banque au début de votre prochain tour.\nSi un de vos programmes ou matériels quitte le jeu, effacez Prototype de puce accélératrice ZZ37.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r046--zz37-speedchip-prototyp--zz37-speed-chip-prototype",
        note: "RIP-R046; Runner Seite 6, Zeile 2, Spalte 2. Gedruckter Abgang wie bei RIP-R045. Rechnerische App-ID 1223 ist durch Spot Check belegt; 1260 bewahrt die RIP-Druckbindung.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["chip"],
      numeric: {
        installCost: 0,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
      recurringCredits: 1,
    },
    lifecycle: {
      on_install: [
        {
          kind: "gain_credits",
          recipient: "controller",
          amount: 1,
          visibility: "public",
        },
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 1,
          visibility: "public",
        },
      ],
      on_other_runner_installation_leaves: {
        watchedTypes: ["program", "hardware"],
        effect: "trash_source",
        visibility: "public",
      },
    },
    restrictedHostedCreditSource: {
      capacity: 1,
      counterType: "bit",
      usableFor: ["using_killer_during_run"],
      refresh: {
        timing: "start_of_runner_turn",
        mode: "refill_to_capacity_if_used",
      },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "killer_credit_support" },
      { kind: "plan_role", role: "sentry_breaker_support" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r046",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R046",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
