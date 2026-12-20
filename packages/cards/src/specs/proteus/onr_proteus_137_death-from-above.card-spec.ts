import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(195),
    title: "Death from Above",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[T]: Immediately after a successful run on a subsidiary data fort, before access, trash all cards in that fort’s root at no cost, even if they cannot normally be trashed.\n\n(Hidden resources are installed face down and enter the heap face up.)",
    localizations: {
      fr: {
        title: "La mort venue d’en haut",
        rulesText:
          "[T]: Effacez gratuitement toutes les cartes à la racine d’un fort de données secondaire, même celles qui ne peuvent normalement pas être effacées. N’utilisez cette capacité qu’immédiatement après un piratage réussi de ce fort, avant d’accéder aux cartes.\n\n(Les ressources cachées sont installées face cachée et arrivent dans le tas face visible.)",
      },
      de: {
        title: "Tod von oben",
        rulesText:
          "[T]: Unmittelbar nach einem erfolgreichen Run auf ein Neben-Datenfort, vor dem Zugriff: Trashe kostenlos alle Karten in dessen Root, auch normalerweise untrashbare.\n\n(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_137_death-from-above",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["hidden", "sabotage"],
      numeric: {
        installCost: 0,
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
    successfulRunFollowups: [
      {
        capabilityKey: capabilityKey(
          "remote_success_reveal_trash_source_and_fort",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "successful_run_before_access_effect",
        timing: "immediately_after_successful_run_before_access",
        server: "remote",
        source: "installed_hidden_runner_resource",
        cost: {
          kind: "reveal_and_trash_source",
        },
        effect: {
          kind: "trash_remote_fort",
          include: "root",
        },
        visibility: "hidden_info_barrier",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "remote_scoring_denial",
      },
      {
        kind: "strategic_role",
        role: "punish_payoff",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "runner.remote_trash",
      },
      {
        kind: "line_support",
        lineKey: "runner.remote_contest",
        support: "supports",
      },
      {
        kind: "line_support",
        lineKey: "runner.remote_trash",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_137_death-from-above",
      setId: "proteus",
      collectorNumber: "P137",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
