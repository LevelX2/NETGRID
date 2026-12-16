import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const income = capabilityKey("gain_credits_after_unscored_agenda_access");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1276),
    title: "Remote Video Interface",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: income,
        actionLabel: "Gain 5 credits",
      },
    ],
    rulesText:
      "A: Gain [5] if you accessed an agenda this turn, but didn't score it. You may access an agenda but not score it while Remote Video Interface is installed.",
    localizations: {
      de: {
        title: "Video-Fernschnittstelle",
        capabilityText: [
          {
            capabilityKey: income,
            actionLabel: "Erhalte 5 Credits",
          },
        ],
        rulesText:
          "A: Erhalte [5], wenn du in diesem Zug auf eine Agenda zugegriffen, sie aber nicht gestohlen hast. Solange diese Hardware installiert ist, darfst du auf eine Agenda zugreifen, ohne sie zu stehlen.",
      },
      fr: {
        title: "Interface vidéo à distance",
        capabilityText: [
          {
            capabilityKey: income,
            actionLabel: "Gagner 5 crédits",
          },
        ],
        rulesText:
          "A : Gagnez [5] si vous avez accédé à un projet ce tour-ci sans le marquer. Tant que cette interface est installée, vous pouvez accéder à un projet sans le marquer.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r043--video-fernschnittstelle--remote-video-interface",
        note: "Original-PDF S. 6, Zeile 1, Spalte 3. Rechnerische App-ID 1220 ist belegt. Eine ungewertete Agenda ist eine Zugbedingung, kein Verbrauch und kein Einmal-Limit. Der Verzicht ist freiwillig; normale Kosten bleiben bestehen.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerAgendaStealOptional: { kind: "allow_runner_to_decline_agenda_steal" },
    abilities: [
      {
        capabilityKey: income,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "action", amount: 1 }],
        condition: { kind: "runner_accessed_unscored_agenda_this_turn" },
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 5,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r043",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R043",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
