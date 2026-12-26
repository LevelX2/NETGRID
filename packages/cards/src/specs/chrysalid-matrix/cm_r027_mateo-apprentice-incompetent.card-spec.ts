import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const run = capabilityKey("trash_hardware_bank_nontrace_damage_restricted_run");
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1064),
    title: "Mateo, Apprentice Incompetent",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain [1] at the start of each of your turns.\nIf Mateo, Apprentice Incompetent leaves play, suffer 1 brain and 1 meat damage.\nTrash a piece of hardware: Gain an action to make a run, during which you cannot break any subroutines that do damage as part of their effect, except for tracing subroutines. Use this ability only during your turn, and only once per turn.",
    capabilityText: [{ capabilityKey: run, actionLabel: "Trash a hardware to gain a run action" }],
    localizations: {
      fr: {
        title: "Mateo, apprenti incapable",
        rulesText:
          "Gagnez [1] au début de chacun de vos tours.\nSi Mateo, apprenti incapable quitte le jeu, subissez 1 dégât cérébral et 1 dégât physique.\nEffacez une carte Matériel : Gagnez une action pour effectuer un piratage. Pendant ce piratage, vous ne pouvez neutraliser aucune routine dont l’effet inflige des dégâts, sauf les routines de Trace. N’utilisez cette capacité que pendant votre tour et une seule fois par tour.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trash_hardware_bank_nontrace_damage_restricted_run"),
            actionLabel: "Effacer du matériel pour gagner une action de piratage",
          },
        ],
      },
      de: {
        title: "Mateo, angehender Versager",
        rulesText:
          "Erhalte zu Beginn jedes deiner Züge [1].\nVerlässt Mateo das Spiel, erleide 1 Hirnschaden und 1 Fleischschaden.\nTrashe eine Hardwarekarte: Erhalte eine Aktion für einen Run. Während dieses Runs kannst du keine Subroutinen brechen, die als Teil ihres Effekts Schaden verursachen. Trace-Subroutinen sind davon ausgenommen. Nutze diese Fähigkeit nur in deinem Zug und nur einmal pro Zug.",
        capabilityText: [{ capabilityKey: run, actionLabel: "Hardware für eine Run-Aktion trashen" }],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [{
      source: "card_text",
      reference: "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf#page=3",
      note: "CM-R027, Runner page 3 row 3 column 3; DE/EN source from docs/spoiler/chrysalid-matrix.md.",
    }],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["connection"],
      numeric: {
        installCost: 5, memoryCost: null, rezCost: null, trashCost: null,
        advancementRequirement: null, agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      start_of_runner_turn: [{
        simultaneousResolution: { kind: "order_independent_between_copies" },
        effects: [{ kind: "gain_credits", recipient: "controller", amount: 1, visibility: "public" }],
      }],
      on_own_runner_installation_departure_damage: {
        simultaneousResolution: { kind: "order_independent_between_copies" },
        packets: [{ damageType: "core", amount: 1 }, { damageType: "meat", amount: 1 }],
        visibility: "public",
      },
    },
    runnerUtilityLongtail: {
      kind: "hardware_trash_restricted_run",
      capabilityKey: run,
      addressability: ["plan", "action", "quote", "debug"],
      restriction: "cannot_break_nontrace_damage_subroutines",
      limit: "once_during_own_turn",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "recover_economy" },
      { kind: "tactic_interpretation", signal: "economy.card", use: "economy.card" },
    ],
    capabilities: [],
  },
  printings: [{
    schemaVersion: "printing-spec-v1",
    printingId: "chrysalid_matrix_cm-r027",
    setId: "chrysalid-matrix",
    collectorNumber: "CM-R027",
    rarity: "rare",
  }],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
