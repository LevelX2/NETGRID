import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1287),
    title: "Corporate Bribery",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain an action. Choose up to 2 installed non-agenda cards and offer the Runner one of your agenda points.\nIf the Runner accepts, transfer that point to them, remove the chosen cards from the game and expose them.",
    localizations: {
      de: {
        title: "Bestechung durch den Konzern",
        rulesText:
          "Erhalte eine Aktion. Wähle bis zu 2 installierte Karten, die keine Agendas sind, und biete dem Runner einen deiner Agendapunkte an.\nNimmt er an, übertrage ihm den Punkt, entferne die gewählten Karten aus dem Spiel und exponiere sie.",
      },
      fr: {
        title: "Corruption d’entreprise",
        rulesText:
          "Gagnez une action. Offrez au Runner un de vos points d’Agenda.\nS’il accepte, réduisez vos points d’Agenda et augmentez les siens en conséquence. Vous pouvez alors retirer de la partie jusqu’à 2 cartes qui ne sont pas des Agendas. Exposez toutes les cartes ainsi retirées de la partie.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c046--bestechung-durch-den-konzern--corporate-bribery",
        note: "Original-PDF S. 6, Zeile 2 Spalte 2. Der Agendapunkt und 0–2 verschiedene Nichtagenden im Spiel werden vor der Antwort gebunden; bei Annahme erst den Punkt übertragen, dann entfernen und exponieren, anschließend den Sieg prüfen.",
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
          "negotiate_agenda_point_for_nonagenda_exile",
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
            transfer: "initiator_agenda_point_to_responder",
            consideration: "remove_installed_non_agenda",
            minimumTargets: 0,
            maximumTargets: 2,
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
      printingId: "repeat_intrusion_patterns_rip-c046",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C046",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
