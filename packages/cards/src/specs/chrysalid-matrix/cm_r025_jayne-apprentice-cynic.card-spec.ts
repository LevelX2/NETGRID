import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const run = capabilityKey("resource_sacrifice_remote_run_no_access_trash");
const prevention = capabilityKey("damage_prevention_sources_damage_prevention");
const inspection = capabilityKey("successful_hq_run_inspect_all_hq");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1062),
    title: "Jayne, Apprentice Cynic",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Trash an installed resource: Gain an action which you may use only to make a run on a subsidiary data fort, during which you may not trash any cards you access. Use this ability only during your turn, and only once per turn.\nT: Prevent any amount of meat damage.\nA, [2]: Look at all cards stored in HQ. Use this ability only if you made a successful run on HQ this turn.",
    capabilityText: [
      {
        capabilityKey: run,
        actionLabel: "Trash a resource to gain a subsidiary-fort run action",
      },
      {
        capabilityKey: prevention,
        actionLabel: "Trash Jayne to prevent meat damage",
      },
      {
        capabilityKey: inspection,
        actionLabel: "Look privately at all cards in HQ",
      },
    ],
    localizations: {
      de: {
        title: "Jayne, angehende Zynikerin",
        rulesText:
          "Trashe eine installierte Ressource: Erhalte eine Aktion, die du nur für einen Run auf ein Neben-Datenfort nutzen darfst. Während dieses Runs darfst du keine Karten trashen, auf die du zugreifst. Nutze diese Fähigkeit nur in deinem Zug und nur einmal pro Zug.\nT: Verhindere beliebig viel Fleischschaden.\nA, [2]: Sieh dir alle im HQ gespeicherten Karten an. Nutze diese Fähigkeit nur, wenn du in diesem Zug einen erfolgreichen Run auf HQ durchgeführt hast.",
        capabilityText: [
          {
            capabilityKey: run,
            actionLabel:
              "Ressource trashen und zusätzliche Aktion für ein Neben-Datenfort erhalten",
          },
          {
            capabilityKey: prevention,
            actionLabel: "Jayne trashen, um Fleischschaden zu verhindern",
          },
          {
            capabilityKey: inspection,
            actionLabel: "Alle HQ-Karten privat ansehen",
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
          "docs/spoiler/chrysalid-matrix.md#cm-r025--jayne-angehende-zynikerin--jayne-apprentice-cynic (Chrysalid Matrix 1.1e2, Runner S. 3, Z. 3, Sp. 1)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["connection"],
      numeric: {
        installCost: 4,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerUtilityLongtail: {
      capabilityKey: run,
      addressability: ["plan", "action", "quote", "debug"],
      kind: "resource_sacrifice_remote_run_no_access_trash",
      cost: { kind: "trash_installed_resource", amount: 1, allowsSource: true },
      activation: "once_per_own_turn",
      target: "subsidiary_fort",
      visibility: "public",
    },
    damagePreventionSources: [
      {
        capabilityKey: prevention,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["meat"],
        amount: "all",
        amountMode: "up_to",
        cost: { kind: "trash_source" },
        priority: 130,
        visibility: "public",
      },
    ],
    abilities: [
      {
        capabilityKey: inspection,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 2 },
        ],
        condition: {
          kind: "runner_made_successful_run_on_server_this_turn",
          server: "hq",
        },
        effects: [
          {
            kind: "private_look",
            zone: "hq",
            count: "all",
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "run_pressure" },
      { kind: "plan_role", role: "pressure_hq" },
      { kind: "plan_role", role: "survive_meat_damage" },
      { kind: "plan_role", role: "information" },
      {
        kind: "risk_interpretation",
        risk: "installed_card_trash_cost",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r025",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R025",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
