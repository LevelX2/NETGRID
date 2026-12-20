import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1028),
    title: "Gargoyle",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ Do 1 Net damage.\n→ End the run.\n[1]: Move Gargoyle to the outermost position of any other data fort that contains a rezzed wall. Use this ability only at the start of a run. You may use this ability even if Gargoyle is unrezzed, in which case you reveal it.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "move_source_ice_to_rezzed_wall_fort_at_run_start",
        ),
        actionLabel: "Move Gargoyle to a fort with a rezzed Wall",
      },
    ],
    localizations: {
      fr: {
        title: "Gargouille",
        rulesText:
          "→ Infligez 1 dégât réseau.\n→ Mettez fin au piratage.\n[1]: Déplacez Gargouille à la position la plus extérieure de n’importe quel autre fort de données contenant un Mur rezzé. N’utilisez cette capacité qu’au début d’un piratage. Vous pouvez l’utiliser même si Gargouille n’est pas rezzée ; révélez-la alors.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("move_source_ice_to_rezzed_wall_fort_at_run_start"),
            actionLabel: "Déplacer Gargouille vers un fort doté d’un Mur rezzé",
          },
        ],
      },
      de: {
        title: "Wasserspeier",
        rulesText:
          "→ Verursache 1 Netzwerkschaden.\n→ Beende den Run.\n[1]: Verschiebe den Wasserspeier an die äußerste Position eines beliebigen anderen Datenforts mit einer gerezzten Wall. Nutze diese Fähigkeit nur zu Beginn eines Runs. Du darfst sie auch nutzen, wenn der Wasserspeier ungerezzt ist. Enthülle ihn in diesem Fall.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "move_source_ice_to_rezzed_wall_fort_at_run_start",
            ),
            actionLabel: "Wasserspeier an Fort mit gerezzter Wall verschieben",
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
          "docs/spoiler/chrysalid-matrix.md#cm-c028--wasserspeier--gargoyle (Chrysalid Matrix 1.1e2, Korp S. 4, Zeile 1, Spalte 1)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry", "ap", "sword"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 6,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 2 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_net_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: 1,
        preventable: true,
      },
      {
        capabilityKey: capabilityKey("subroutine_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
    fortRunWindows: [
      {
        capabilityKey: capabilityKey(
          "move_source_ice_to_rezzed_wall_fort_at_run_start",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "move_source_ice_to_rezzed_wall_fort_at_run_start",
        timing: "run_start_before_first_approach",
        costs: [{ kind: "credit", amount: 1 }],
        target: "other_fort_with_rezzed_wall",
        revealSourceIfUnrezzed: true,
        visibility: "hidden_info_barrier",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_remote" },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c028",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C028",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
