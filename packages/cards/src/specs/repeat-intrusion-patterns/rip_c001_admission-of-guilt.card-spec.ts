import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1101),
    title: "Admission of Guilt",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You must expose Admission of Guilt when you install it. If Runner accesses Admission of Guilt, remove all Bad Publicity counters. If you score Admission of Guilt, gain 1 Bad Publicity counter.\nIf the Corp has 7 or more Bad Publicity points, it loses the game, even if it fulfills victory conditions at the same time.",
    localizations: {
      de: {
        title: "Schuldeingeständnis",
        rulesText:
          "Du musst diese Agenda bei der Installation exponieren. Greift der Runner auf sie zu, entferne alle Marker für schlechte Publicity. Wenn du diese Agenda wertest, erhältst du 1 Marker für schlechte Publicity.\nHat die Korp mindestens 7 Punkte schlechte Publicity, verliert sie die Partie, selbst wenn sie gleichzeitig die Siegbedingungen erfüllt.",
      },
      fr: {
        title: "Aveu de culpabilité",
        rulesText:
          "Vous devez exposer Aveu de culpabilité lorsque vous l’installez. Si le Runner y accède, retirez tous les pions de Mauvaise publicité. Si vous marquez Aveu de culpabilité, gagnez 1 pion de Mauvaise publicité.\nSi la Corpo a 7 points de Mauvaise publicité ou plus, elle perd la partie, même si elle remplit en même temps les conditions de victoire.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c001--schuldeingeständnis--admission-of-guilt",
        note: "RIP-C001; Original-PDF S. 1. Die bestehende globale Bad-Publicity-Niederlage hat Vorrang vor Agendapunkten.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray_ops", "bad_publicity"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 3,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [
      {
        kind: "expose_corp_root_on_install",
        visibility: "public",
      },
    ],
    accessEffects: [
      {
        capabilityKey: capabilityKey("access_clear_corp_bad_publicity"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed", "hq", "rd", "archives"],
        installedSourceActivation: "any_rez_state",
        revealIfAccessedFrom: ["rd"],
        visibility: "hidden_info_barrier",
        effects: [{ kind: "clear_corp_bad_publicity", visibility: "public" }],
      },
    ],
    lifecycle: {
      on_score: [
        { kind: "add_bad_publicity", amount: 1, visibility: "public" },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "corp_score_agenda" },
      {
        kind: "risk_interpretation",
        risk: "bad_publicity_loss_condition",
        severity: "high",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c001",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C001",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
