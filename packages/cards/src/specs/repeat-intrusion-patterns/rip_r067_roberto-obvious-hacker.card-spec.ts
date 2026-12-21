import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const corpTrash = capabilityKey("corp_trash_roberto_source");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1315),
    title: "Roberto, Obvious Hacker",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain [1] at the start of each of your turns. Reduce your base link by 2. You may not break a trace subroutine.\n\nThe Corp may trash Roberto, Obvious Hacker by taking an action to spend [2].",
    capabilityText: [{ capabilityKey: corpTrash, actionLabel: "Trash Roberto" }],
    localizations: {
      de: {
        title: "Roberto, unübersehbarer Hacker",
        rulesText:
          "Erhalte zu Beginn jedes deiner Züge [1]. Senke deinen Basis-Link um 2. Du darfst keine Trace-Subroutine brechen.\n\nDie Korp darf eine Aktion ausgeben und [2] zahlen, um Roberto zu trashen.",
        capabilityText: [{ capabilityKey: corpTrash, actionLabel: "Roberto trashen" }],
      },
      fr: {
        title: "Roberto, pirate peu discret",
        rulesText:
          "Gagnez [1] au début de chacun de vos tours. Réduisez votre Lien de base de 2. Vous ne pouvez neutraliser aucune routine de Trace.\n\nLa Corpo peut effacer Roberto, pirate peu discret en dépensant une action et [2].",
        capabilityText: [
          { capabilityKey: corpTrash, actionLabel: "Effacer cette ressource" },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "docs/spoiler/repeat-intrusion-patterns.md#rip-r067--roberto-unübersehbarer-hacker--roberto-obvious-hacker",
        note: "RIP-R067; kuratierter Spoiler, Runner-PDF S. 9, Zeile 1, Spalte 3. Basis-Link wird vor den Trace-Boni, mindestens auf 0, reduziert. Das Bruchverbot erfasst echte Trace-Subroutinen unabhängig von der ICE-Quelle, nicht deren Verhinderung." },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "netrunner"],
      numeric: {
        installCost: 2,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      start_of_runner_turn: [{
        simultaneousResolution: { kind: "order_independent_between_copies" },
        effects: [{ kind: "gain_credits", recipient: "controller", amount: 1, visibility: "public" }],
      }],
    },
    runnerUtilityLongtail: {
      kind: "reduce_runner_base_link_and_prohibit_trace_break",
      capabilityKey: capabilityKey("restrict_runner_trace_break_and_base_link"),
      addressability: ["plan", "debug"],
      baseLinkReduction: 2,
      visibility: "public",
    },
    corpTrashInstalledRunnerSource: {
      capabilityKey: corpTrash,
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_trash_installed_runner_resource",
      timing: "corp_main",
      cost: { clicks: 1, credits: 2 },
      target: "source",
      trashCannotBePrevented: false,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "recover_economy" }],
    capabilities: [],
  },
  printings: [{
    schemaVersion: "printing-spec-v1",
    printingId: "repeat_intrusion_patterns_rip-r067",
    setId: "repeat-intrusion-patterns",
    collectorNumber: "RIP-R067",
    rarity: "common",
  }],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
