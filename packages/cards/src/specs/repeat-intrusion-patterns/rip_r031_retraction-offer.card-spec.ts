import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1290),
    title: "Retraction Offer",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain an action. Offer to remove a Bad Publicity point from a Corp for a specific number of bits from that Corp's bit pool. If the Corp accepts, reduce its bits and increase your bits appropriately, and remove a Bad Publicity point from the Corp.",
    localizations: {
      de: {
        title: "Angebot zum Widerruf",
        rulesText:
          "Erhalte eine Aktion. Biete an, gegen eine bestimmte Anzahl Credits aus dem Vorrat einer Korp einen Punkt schlechte Publicity von ihr zu entfernen. Nimmt sie an, übertrage die vereinbarten Credits aus ihrem Vorrat in deinen und entferne einen Punkt schlechte Publicity von der Korp.",
      },
      fr: {
        title: "Offre de rétractation",
        rulesText:
          "Gagnez une action. Proposez de retirer à la Corpo un point de Mauvaise publicité contre un nombre déterminé de crédits de sa réserve. Si elle accepte, ajustez ses crédits et les vôtres en conséquence, puis retirez-lui un point de Mauvaise publicité.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r031--angebot-zum-widerruf--retraction-offer",
        note: "Original-PDF Runner S. 4, Zeile 2 Spalte 3. Ein vorhandener Publicity-Punkt und der Preis werden vor der Antwort gebunden. Annahme überträgt zuerst den Preis, dann geht genau ein Punkt verloren.",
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
          "negotiate_corp_payment_for_bad_publicity_removal",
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
            consideration: "remove_one_corp_bad_publicity",
            minimumTargets: 0,
            maximumTargets: 0,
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
      printingId: "repeat_intrusion_patterns_rip-r031",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R031",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
