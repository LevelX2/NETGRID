import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1300),
    title: "Sev Lotrim, Crime Boss",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may play the top card of your trash as if it was in your hand. If you play a prep this way, remove it from the game.\n\nThe Corp may take an action and pay [6] to return Sev Lotrim to the Runner's hand.",
    localizations: {
      de: {
        title: "Sev Lotrim, Gangsterboss",
        rulesText:
          "Du darfst die oberste Karte deiner Ablage spielen, als wäre sie auf deiner Hand. Spielst du auf diese Weise eine Prep, entferne sie aus dem Spiel.\n\nDie Korp darf eine Aktion ausgeben und [6] zahlen, um Sev Lotrim auf die Hand des Runners zurückzugeben.",
      },
      fr: {
        title: "Sev Lotrim, parrain de la pègre",
        rulesText:
          "Vous pouvez jouer la première carte de votre tas comme si elle était dans votre main. Si vous jouez une Préparation de cette façon, retirez-la de la partie.\n\nLa Corpo peut dépenser une action et payer [6] pour renvoyer Sev Lotrim, parrain de la pègre dans la main du Runner.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r068--sev-lotrim-gangsterboss--sev-lotrim-crime-boss",
        note: "Original-PDF Runner S. 9, Zeile 1 Spalte 4. Spielen aus der Position oberster Heap weicht nur in Quelle und Prep-Zielzone ab; bestehende Voraussetzungen, Klicks, Preise, Auswahlziele und zulässige Installationsfolgen bleiben unverändert. Kein Griff in tiefere Positionen. Bezahlt zurückgeben ist kein Trash.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "fixer", "unique"],
      numeric: {
        installCost: 6,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerPlayTopOfHeap: { kind: "play_top_as_from_grip_exile_prep" },
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_return_sev_lotrim_source"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_return_installed_runner_resource",
      timing: "corp_main",
      cost: { clicks: 1, credits: 6 },
      target: "source",
      trashCannotBePrevented: false,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "build_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r068",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R068",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
