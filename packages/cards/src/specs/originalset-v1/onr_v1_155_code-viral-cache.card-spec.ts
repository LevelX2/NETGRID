import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(367),
    title: "Code Viral Cache",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install only if you made a successful run on HQ this turn.\n\nIf the Corp forgoes actions to lose Virus counters, two counters of your choice are not removed.\n\nThe Corp may spend 1 action and [5] to trash Code Viral Cache. This trash cannot be prevented.",
    localizations: {
      fr: {
        title: "Cache de code viral",
        rulesText:
          "Ne jouez cette carte que si vous avez réussi un piratage du HQ ce tour-ci.\n\nSi la Corpo renonce à des actions pour retirer des pions Virus, deux pions de votre choix ne sont pas retirés.\n\nLa Corpo peut effacer Cache de code viral en dépensant 1 action et en payant [5]. Cet effacement ne peut pas être prévenu.",
      },
      de: {
        title: "Viruscode-Cache",
        rulesText:
          "Installiere diese Karte nur nach einem erfolgreichen HQ-Run in diesem Zug.\n\nSetzt die Korp Aktionen aus, um Virus-Counter zu entfernen, bleiben zwei Counter deiner Wahl liegen.\n\nDie Korp darf diese Karte mit einer Aktion und [5] trashen. Dieser Trash kann nicht verhindert werden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_155_code-viral-cache",
      },
      {
        source: "project_ruling",
        reference:
          "docs/architecture/deck-library/format-validation.md#quellengebundene-regeln",
        note: "Classic rule revision classic-2026-12-06, sourced from TRQ 9: https://www.arasaka.de/content/articles/trq/trq09/article1.html. Format restrictions and general errata remain distinct.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 1,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    installCapabilities: [
      {
        kind: "runner_made_successful_run_on_server_this_turn",
        server: "hq",
        visibility: "public",
      },
    ],
    hiddenReplacementLongtail: {
      capabilityKey: capabilityKey(
        "hidden_replacement_longtail_purge_replacement_with_runner_virus_counter_cleanup",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "purge_replacement_with_runner_virus_counter_cleanup",
      visibility: "hidden_info_barrier",
    },
    corpTrashInstalledRunnerSource: {
      trashCannotBePrevented: true,
      capabilityKey: capabilityKey(
        "corp_trash_installed_runner_source_corp_trash_installed_runner_resource",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_trash_installed_runner_resource",
      timing: "corp_main",
      cost: {
        clicks: 1,
        credits: 5,
      },
      target: "source",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "protect_virus_counters",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "hidden_replacement_longtail_purge_replacement_with_runner_virus_counter_cleanup",
        ),
        annotations: [
          {
            kind: "target_preference",
            purpose: "preserve_two_high_value_virus_counters",
            preferences: [
              "virus_counter_enables_current_plan",
              "virus_counter_near_activation_threshold",
              "virus_counter_high_access_or_damage_payoff",
            ],
            avoid: ["replaceable_or_inactive_virus_counter"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_155_code-viral-cache",
      setId: "originalset-v1",
      collectorNumber: "155",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
