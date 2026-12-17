import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const reduced = capabilityKey("run_reduce_encountered_ice_strength");
const baseZero = capabilityKey("run_zero_base_strength_of_selected_ice_type");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1281),
    title: "Arasaka License",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A, [2]: Make a run. Encountered ICE gets −1 strength.\nA, A, [2]: Choose code gate or wall and make a run. ICE of that type has base strength 0 during the run.\nIf the Corp trashes this license, it may trash two icebreakers for free.\nOnly one license can be in play. You cannot install one while another is in play.",
    capabilityText: [
      {
        capabilityKey: reduced,
        actionLabel: "Run with encountered ICE at −1 strength",
      },
      {
        capabilityKey: baseZero,
        actionLabel: "Run with chosen ICE type at base strength 0",
      },
    ],
    localizations: {
      de: {
        title: "Arasaka-Lizenz",
        rulesText:
          "A, [2]: Führe einen Run durch. Begegnetes ICE hat −1 Stärke.\nA, A, [2]: Wähle Code Gate oder Wall und führe einen Run durch. ICE dieses Typs hat dabei Grundstärke 0.\nTrasht die Korp diese Lizenz, darf sie zwei Icebreaker kostenlos trashen.\nNur eine Lizenz darf im Spiel sein. Du kannst keine weitere installieren.",
        capabilityText: [
          {
            capabilityKey: reduced,
            actionLabel: "Run mit −1 Stärke für begegnetes ICE",
          },
          {
            capabilityKey: baseZero,
            actionLabel: "Run mit Grundstärke 0 für den gewählten ICE-Typ",
          },
        ],
      },
      fr: {
        title: "Licence Arasaka",
        rulesText:
          "A, [2] : Lancez un piratage. Les glaces rencontrées pendant ce piratage ont −1 en force.\n\nA, A, [2] : Choisissez un type de glace : verrou ou mur. Lancez un piratage. Les glaces du type choisi ont une force de base de 0 pendant ce piratage.\n\nSi la Corpo détruit la licence Arasaka, elle peut détruire gratuitement deux brise-glaces.\n\nUne seule licence peut être en jeu. Vous ne pouvez pas jouer de licence si vous en avez déjà une en jeu.",
        capabilityText: [
          {
            capabilityKey: reduced,
            actionLabel: "Pirater avec −1 en force pour les glaces rencontrées",
          },
          {
            capabilityKey: baseZero,
            actionLabel:
              "Pirater avec une force de base de 0 pour le type de glace choisi",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r048--arasaka-lizenz--arasaka-license",
        note: "Original-PDF S. 6, Zeile 2, Spalte 4. Rechnerische ID 1225 ist belegt. Nur eine installierte Lizenz, keine automatische Ersetzung; Grundstärke 0 lässt übrige Modifikatoren stehen. Folgetrash erfordert tatsächlichen Korp-Trash der installierten Quelle.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["license"],
      numeric: {
        installCost: 5,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerLicenseCorpTrash: { kind: "corp_may_trash_two_icebreakers" },
    abilities: [
      {
        capabilityKey: reduced,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 2 },
        ],
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            encounterIceStrengthDelta: -1,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: baseZero,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 2 },
          { kind: "credit", amount: 2 },
        ],
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            setEncounterIceBaseStrengthToZeroForChosenSubtype: true,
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
      printingId: "repeat_intrusion_patterns_rip-r048",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R048",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
