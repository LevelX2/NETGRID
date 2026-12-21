import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1289),
    title: "Hidden Information",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain an action. Offer to remove up to 3 specific virus counters from the Corp for a specific number of bits from the Corp's bit pool. If the Corp accepts, reduce its bits and increase your bits appropriately, and then remove the specified virus counters from the Corp.",
    localizations: {
      de: {
        title: "Verborgene Informationen",
        rulesText:
          "Erhalte eine Aktion. Biete an, gegen eine bestimmte Anzahl Credits aus dem Vorrat der Korp bis zu 3 bestimmte Virus-Counter von der Korp zu entfernen. Nimmt sie an, übertrage die vereinbarten Credits aus ihrem Vorrat in deinen und entferne dann die genannten Virus-Counter von der Korp.",
      },
      fr: {
        title: "Informations dissimulées",
        rulesText:
          "Gagnez une action. Proposez de retirer à la Corpo jusqu’à 3 pions Virus précis contre un nombre déterminé de crédits de sa réserve. Si la Corpo accepte, ajustez ses crédits et les vôtres en conséquence, puis retirez-lui les pions Virus indiqués.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r026--verborgene-informationen--hidden-information",
        note: "Original-PDF Runner S. 4, Zeile 1 Spalte 2. Nur Korp-Pool, Korp-Fort und installierte Korp-ICE als Virusträger. Preis und einzelne Counter-Vorkommen vor Antwort binden.",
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
    abilities: [
      {
        kind: "on_play",
        capabilityKey: capabilityKey(
          "negotiate_corp_payment_for_bound_virus_removal",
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
            transfer: "counterparty_credits_to_initiator",
            consideration: "remove_bound_corp_virus_counters",
            minimumTargets: 0,
            maximumTargets: 3,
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
      printingId: "repeat_intrusion_patterns_rip-r026",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R026",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
