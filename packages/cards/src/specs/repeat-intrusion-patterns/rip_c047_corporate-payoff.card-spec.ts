import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1286),
    title: "Corporate Payoff",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain an action. Offer the Runner any number of credits from your pool. If the Runner accepts, transfer those credits to the Runner, remove 1 non-agenda card from the game, and expose that card.",
    localizations: {
      de: {
        title: "Schmiergeld",
        rulesText:
          "Erhalte eine Aktion. Biete dem Runner beliebig viele Credits aus deinem Vorrat an. Nimmt der Runner an, übertrage diese Credits an ihn, entferne 1 Nichtagenda-Karte aus dem Spiel und exponiere sie.",
      },
      fr: {
        title: "Pot-de-vin",
        rulesText:
          "Gagnez une action. Offrez au Runner un nombre quelconque de crédits de votre réserve. S’il accepte, transférez-lui ces crédits, retirez de la partie 1 carte qui n’est pas un Agenda et exposez cette carte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c047--schmiergeld--corporate-payoff",
        note: "Original-PDF S. 6, Zeile 2 Spalte 3. Abwicklung auf eine Karte im Spiel beider Seiten beschränkt; keine implizite Suche in verdeckten Zonen. Betrag und Ziel sind vor der Antwort gebunden. Null ist ein zulässiger Angebotsbetrag.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray_ops"],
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
          "negotiate_credit_transfer_for_nonagenda_exile",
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
            transfer: "initiator_credits_to_responder",
            consideration: "remove_installed_non_agenda",
            minimumTargets: 1,
            maximumTargets: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "hardware_pressure" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c047",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C047",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
