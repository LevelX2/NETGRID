import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1288),
    title: "Public Knowledge",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain an action. Choose up to 5 of your installed cards that are face down and unrezzed. Offer to expose them.\nIf the Runner accepts, expose the chosen cards and gain [2] for each card exposed this way.",
    localizations: {
      de: {
        title: "Allgemein bekannt",
        rulesText:
          "Erhalte eine Aktion. Wähle bis zu 5 deiner installierten Karten, die verdeckt und ungerezzt sind. Biete an, sie zu exponieren.\nNimmt der Runner an, exponiere die gewählten Karten und erhalte [2] für jede so exponierte Karte.",
      },
      fr: {
        title: "De notoriété publique",
        rulesText:
          "Gagnez une action. Proposez d’exposer jusqu’à 5 cartes précises.\nSi le Runner accepte, exposez les cartes indiquées et gagnez [2] par carte ainsi exposée.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c051--allgemein-bekannt--public-knowledge",
        note: "Original-PDF S. 7, Zeile 1 Spalte 3. Gemeinsames Exponieren installierter verdeckter Korp-Karten. Nur wirklich exponierte Karten geben je zwei Credits; keine implizite Suche in anderen Zonen.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["asset"],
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
        kind: "on_play",
        capabilityKey: capabilityKey(
          "negotiate_exposures_for_per_card_credit_gain",
        ),
        addressability: ["action", "choice", "plan", "debug"],
        costs: "printed",
        effects: [
          {
            kind: "gain_actions",
            recipient: "controller",
            amount: 1,
            visibility: "public",
          },
          {
            kind: "negotiated_exchange",
            transfer: "bank_credits_per_exposure_to_initiator",
            consideration: "expose_installed_corp_cards",
            creditsPerExposure: 2,
            minimumTargets: 0,
            maximumTargets: 5,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "gain_credits" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c051",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C051",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
