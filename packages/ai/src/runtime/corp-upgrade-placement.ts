import { visibleInstalledRoot } from "./visible-server-cards";
import { isRemoteServerId } from "@netgrid/shared";
import type {
  AiDecisionInput,
  AiDecisionScoreComponent,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import { createAiHintsByCard } from "../ai-hints";
import { visibleCardDefinition } from "./card-definition-lookup";
import { corpSameFortAgendaDiscountProfiles } from "./corp-canonical-card-facts";
import { corpLocalAdvanceSupportPlacement } from "./corp-local-advance-support-placement";
import { rolesMatch } from "../role-match";
import type { SemanticRuntimeExclusion } from "./semantic-runtime-types";
import { isRemoteServerTarget } from "./server-target";

type VisibleCorpServer = AiDecisionInput["playerView"]["servers"][number];

export type CorpUpgradePlacementParams = {
  input: AiDecisionInput;
  action: LegalAction;
  roles: readonly string[];
  actionSemanticCandidate: ActionSemanticCandidate | undefined;
  sourceCard: VisibleCard | undefined;
  serverId: string | undefined;
  /** Actual Engine root-install choice; no synthetic install action. */
  installOptionId?: string;
};

const BASIC_INSTALL_SIGNALS = new Set([
  "install.card",
  "setup.install",
  "setup.coverage",
]);
const AI_HINTS_BY_CARD = createAiHintsByCard();

export type CorpUpgradePlacementAssessment = {
  recommendation: "allow" | "defer";
  reason:
    | "placement_has_current_value"
    | "ice_support_without_ice"
    | "agenda_difficulty_requires_remote_scoring_fort"
    | "agenda_difficulty_without_eligible_agenda"
    | "normal_advance_reward_without_eligible_target"
    | "region_replacement_without_marginal_value"
    | "region_replacement_adds_active_utility";
  candidateActiveUtility: string[];
  replacedActiveUtility: string[];
  marginalUtility: string[];
  evidence: string[];
};

export function corpUpgradePlacementAssessment(
  params: CorpUpgradePlacementParams,
): CorpUpgradePlacementAssessment | undefined {
  if (!isCurrentRootInstallation(params) || !sourceLooksLikeUpgrade(params)) {
    return undefined;
  }
  const signals = semanticSignals(params);
  const server = visibleServer(params.input, params.serverId);
  const localAdvanceSupport = corpLocalAdvanceSupportPlacement(
    params.input,
    params.sourceCard,
    server,
  );
  if (
    localAdvanceSupport &&
    localAdvanceSupport.eligibleTargetIds.length === 0 &&
    activeUpgradeUtility(
      signals,
      params.serverId,
      server,
      params.input,
      params.sourceCard,
    ).length === 0
  ) {
    return placementAssessment({
      recommendation: "defer",
      reason: "normal_advance_reward_without_eligible_target",
      evidence: [
        "placement_contract:normal_root_advance_requires_useful_same_fort_target",
        `server:${params.serverId ?? "none"}`,
      ],
    });
  }
  if (
    (signals.has("remote.agenda_difficulty_discount") ||
      signals.has("score.agenda_difficulty_discount")) &&
    !isRemoteServerTarget(params.serverId)
  ) {
    return placementAssessment({
      recommendation: "defer",
      reason: "agenda_difficulty_requires_remote_scoring_fort",
      evidence: [
        "placement_contract:agenda_difficulty_requires_remote_scoring_fort",
        `server:${params.serverId ?? "none"}`,
      ],
    });
  }
  if (hasIceSupportSignal(signals) && (server?.ice.length ?? 0) === 0) {
    return placementAssessment({
      recommendation: "defer",
      reason: "ice_support_without_ice",
      evidence: [
        "placement_contract:ice_support_requires_installed_ice",
        `server:${params.serverId ?? "none"}`,
      ],
    });
  }
  if (!hasEligibleRestrictedAgenda(params.input, params.sourceCard, server)) {
    return placementAssessment({
      recommendation: "defer",
      reason: "agenda_difficulty_without_eligible_agenda",
      evidence: [
        "placement_contract:restricted_discount_requires_current_eligible_agenda",
        `server:${params.serverId ?? "none"}`,
      ],
    });
  }
  if (replacesRegion(params)) {
    return regionReplacementAssessment(params, signals, server);
  }
  return placementAssessment({
    recommendation: "allow",
    reason: "placement_has_current_value",
    candidateActiveUtility: activeUpgradeUtility(
      signals,
      params.serverId,
      server,
      params.input,
      params.sourceCard,
    ),
    evidence: ["placement_contract:no_defer_condition"],
  });
}

export function corpUpgradePlacementExclusion(
  params: CorpUpgradePlacementParams,
): SemanticRuntimeExclusion | undefined {
  const assessment = corpUpgradePlacementAssessment(params);
  if (!assessment || assessment.recommendation === "allow") return undefined;
  return {
    key: `corp_upgrade_${assessment.reason}`,
    label:
      assessment.reason === "ice_support_without_ice"
        ? "Upgrade benötigt zuerst ICE"
        : assessment.reason === "agenda_difficulty_requires_remote_scoring_fort"
          ? "Agenda-Unterstützung benötigt einen Score-Remote"
          : assessment.reason === "agenda_difficulty_without_eligible_agenda"
            ? "Regionsrabatt benötigt eine passende Agenda"
            : assessment.reason ===
                "normal_advance_reward_without_eligible_target"
              ? "Entwicklungsunterstützung benötigt ein passendes örtliches Ziel"
              : "Regionsersatz ohne belegten Mehrwert",
    reason: assessment.evidence.join("|"),
  };
}

export function corpUpgradeInstallPlacementComponent(
  params: CorpUpgradePlacementParams,
): AiDecisionScoreComponent | undefined {
  if (!isCurrentRootInstallation(params)) {
    return undefined;
  }
  if (!sourceLooksLikeUpgrade(params)) return undefined;

  // Region replacement is governed by the placement contract. Applying the
  // generic upgrade score as well would mix semantic eligibility with ranking.
  if (replacesRegion(params)) {
    return undefined;
  }

  const signals = semanticSignals(params);
  const meaningfulSignals = [...signals].filter(
    (signal) => !BASIC_INSTALL_SIGNALS.has(signal),
  );
  const server = visibleServer(params.input, params.serverId);
  const evidence = baseEvidence(params, meaningfulSignals);
  const localAdvanceSupport = corpLocalAdvanceSupportPlacement(
    params.input,
    params.sourceCard,
    server,
  );
  if (
    localAdvanceSupport &&
    localAdvanceSupport.eligibleTargetIds.length === 0 &&
    activeUpgradeUtility(
      signals,
      params.serverId,
      server,
      params.input,
      params.sourceCard,
    ).length === 0
  ) {
    return {
      key: "corp_upgrade_install_placement_defer",
      label: "Entwicklungsunterstützung ohne örtlichen Nutzen",
      value: -1700,
      reason: [
        ...evidence,
        "defer_reason:normal_advance_reward_without_eligible_target",
      ].join("|"),
    };
  }

  if (
    signals.has("remote.agenda_difficulty_discount") ||
    signals.has("score.agenda_difficulty_discount")
  ) {
    return agendaDifficultyPlacementComponent(
      params.serverId,
      server,
      evidence,
      hasEligibleRestrictedAgenda(params.input, params.sourceCard, server),
    );
  }

  if (
    signals.has("remote.agenda_steal_tax") ||
    signals.has("remote_role:agenda_steal_tax") ||
    signals.has("access.agenda_steal_tax")
  ) {
    return agendaStealTaxPlacementComponent(
      params.serverId,
      server,
      signals.has("access.agenda_steal_tax"),
      evidence,
    );
  }

  if (
    params.actionSemanticCandidate?.cardContextFunctionalEffects?.some(
      (effect) =>
        effect.kind === "future_encounter_effect" &&
        effect.scope === "run_path" &&
        effect.target === "ice.corp_hq_runpath_insert" &&
        effect.timing === "successful_run",
    ) === true
  ) {
    return {
      key: "corp_upgrade_install_placement_defer",
      label: "Upgrade-Placement vertagen",
      value: -900,
      reason: [
        ...evidence,
        "defer_reason:future_encounter_support_requires_engine_certified_route",
      ].join("|"),
    };
  }

  if (signals.has("condition.during_hq_run")) {
    return hqOnlyPlacementComponent(params.serverId, evidence);
  }

  if (signals.has("access.corp_central_access_reduction")) {
    return centralAccessPlacementComponent(params.serverId, evidence);
  }

  if (signals.has("remote.capacity_support")) {
    return remoteCapacityPlacementComponent(params.serverId, server, evidence);
  }

  if (hasIceSupportSignal(signals)) {
    return iceSupportPlacementComponent(
      params.serverId,
      server,
      signals,
      evidence,
    );
  }

  if (
    params.actionSemanticCandidate !== undefined &&
    meaningfulSignals.length === 0
  ) {
    return {
      key: "corp_upgrade_install_placement_defer",
      label: "Upgrade-Placement vertagen",
      value: -900,
      reason: [...evidence, "defer_reason:no_upgrade_tactic_signal"].join("|"),
    };
  }

  return undefined;
}

function agendaStealTaxPlacementComponent(
  serverId: string | undefined,
  server: VisibleCorpServer | undefined,
  supportsCentralServers: boolean,
  evidence: string[],
): AiDecisionScoreComponent {
  if (supportsCentralServers && (serverId === "hq" || serverId === "rd")) {
    return {
      key: "corp_upgrade_install_placement_fit",
      label: "Upgrade-Zielserver passend",
      value: 1700,
      reason: [...evidence, "fit:central_agenda_steal_tax"].join("|"),
    };
  }
  if (!isRemoteServerTarget(serverId) || serverId === "new_remote") {
    return {
      key: "corp_upgrade_install_placement_mismatch",
      label: "Upgrade-Zielserver unpassend",
      value: -5200,
      reason: [
        ...evidence,
        "mismatch:agenda_steal_tax_requires_existing_remote",
      ].join("|"),
    };
  }
  if (serverHasScorelineRoot(server)) {
    return {
      key: "corp_upgrade_install_placement_fit",
      label: "Upgrade-Zielserver passend",
      value: 1900,
      reason: [
        ...evidence,
        "fit:agenda_steal_tax_active_scoreline_remote",
      ].join("|"),
    };
  }
  return {
    key: "corp_upgrade_install_placement_defer",
    label: "Upgrade-Placement vertagen",
    value: -2100,
    reason: [
      ...evidence,
      "defer_reason:no_visible_agenda_for_steal_tax",
      `server_found:${server !== undefined}`,
    ].join("|"),
  };
}

export function corpRegionReplacementComponent(
  params: CorpUpgradePlacementParams,
): AiDecisionScoreComponent | undefined {
  if (!replacesRegion(params)) return undefined;
  const assessment = corpUpgradePlacementAssessment(params);
  if (!assessment) return undefined;
  return {
    key:
      assessment.recommendation === "allow"
        ? "corp_upgrade_region_replacement_value"
        : "corp_upgrade_region_replacement_defer",
    label:
      assessment.recommendation === "allow"
        ? "Regionsersatz mit Mehrwert"
        : "Regionsersatz vertagen",
    value: 0,
    reason: assessment.evidence.join("|"),
  };
}

function agendaDifficultyPlacementComponent(
  serverId: string | undefined,
  server: VisibleCorpServer | undefined,
  evidence: string[],
  hasEligibleAgenda: boolean,
): AiDecisionScoreComponent {
  if (!isRemoteServerTarget(serverId)) {
    return {
      key: "corp_upgrade_install_placement_mismatch",
      label: "Upgrade-Zielserver unpassend",
      value: -5200,
      reason: [
        ...evidence,
        "mismatch:agenda_difficulty_requires_remote_scoring_fort",
      ].join("|"),
    };
  }

  if (!hasEligibleAgenda) {
    return {
      key: "corp_upgrade_install_placement_defer",
      label: "Regionsrabatt benötigt eine passende Agenda",
      value: -1700,
      reason: [
        ...evidence,
        "defer_reason:agenda_difficulty_without_eligible_agenda",
      ].join("|"),
    };
  }
  if (serverHasScorelineRoot(server)) {
    return {
      key: "corp_upgrade_install_placement_fit",
      label: "Upgrade-Zielserver passend",
      value: 1600,
      reason: [
        ...evidence,
        "fit:agenda_difficulty_active_scoreline_remote",
      ].join("|"),
    };
  }

  if (
    server !== undefined &&
    visibleInstalledRoot(server).length === 0 &&
    server.ice.length > 0
  ) {
    return {
      key: "corp_upgrade_install_placement_fit",
      label: "Upgrade-Zielserver passend",
      value: 850,
      reason: [
        ...evidence,
        "fit:agenda_difficulty_prepared_score_remote",
        `ice_count:${server.ice.length}`,
      ].join("|"),
    };
  }

  return {
    key: "corp_upgrade_install_placement_defer",
    label: "Upgrade-Placement vertagen",
    value: -1700,
    reason: [
      ...evidence,
      "defer_reason:no_scoring_remote_payoff",
      `server_found:${server !== undefined}`,
    ].join("|"),
  };
}

function hqOnlyPlacementComponent(
  serverId: string | undefined,
  evidence: string[],
): AiDecisionScoreComponent {
  if (serverId === "hq") {
    return {
      key: "corp_upgrade_install_placement_fit",
      label: "Upgrade-Zielserver passend",
      value: 1100,
      reason: [...evidence, "fit:hq_run_condition"].join("|"),
    };
  }
  return {
    key: "corp_upgrade_install_placement_mismatch",
    label: "Upgrade-Zielserver unpassend",
    value: -5000,
    reason: [...evidence, "mismatch:requires_hq_run"].join("|"),
  };
}

function centralAccessPlacementComponent(
  serverId: string | undefined,
  evidence: string[],
): AiDecisionScoreComponent {
  if (serverId === "hq" || serverId === "rd") {
    return {
      key: "corp_upgrade_install_placement_fit",
      label: "Upgrade-Zielserver passend",
      value: 1000,
      reason: [...evidence, "fit:central_access_reduction"].join("|"),
    };
  }
  return {
    key: "corp_upgrade_install_placement_mismatch",
    label: "Upgrade-Zielserver unpassend",
    value: -4800,
    reason: [...evidence, "mismatch:requires_hq_or_rd"].join("|"),
  };
}

function remoteCapacityPlacementComponent(
  serverId: string | undefined,
  server: VisibleCorpServer | undefined,
  evidence: string[],
): AiDecisionScoreComponent {
  if (!isRemoteServerTarget(serverId)) {
    return {
      key: "corp_upgrade_install_placement_mismatch",
      label: "Upgrade-Zielserver unpassend",
      value: -3600,
      reason: [...evidence, "mismatch:remote_capacity_on_central"].join("|"),
    };
  }
  if (
    server !== undefined &&
    (visibleInstalledRoot(server).length > 0 || server.ice.length > 0)
  ) {
    return {
      key: "corp_upgrade_install_placement_fit",
      label: "Upgrade-Zielserver passend",
      value: 650,
      reason: [
        ...evidence,
        "fit:remote_capacity_existing_remote_pipeline",
        `root_count:${visibleInstalledRoot(server).length}`,
        `ice_count:${server.ice.length}`,
      ].join("|"),
    };
  }
  return {
    key: "corp_upgrade_install_placement_defer",
    label: "Upgrade-Placement vertagen",
    value: -900,
    reason: [...evidence, "defer_reason:no_remote_capacity_payoff"].join("|"),
  };
}

function iceSupportPlacementComponent(
  serverId: string | undefined,
  server: VisibleCorpServer | undefined,
  signals: ReadonlySet<string>,
  evidence: string[],
): AiDecisionScoreComponent {
  if (serverId === undefined || serverId === "new_remote") {
    return {
      key: "corp_upgrade_install_placement_defer",
      label: "Upgrade-Placement vertagen",
      value: -900,
      reason: [...evidence, "defer_reason:no_existing_ice_fort"].join("|"),
    };
  }
  const requiresUnrezzedIce = hasRezSupportSignal(signals);
  const supportedIceCount =
    server?.ice.filter((ice) => !requiresUnrezzedIce || ice.rezzed !== true)
      .length ?? 0;
  if (supportedIceCount > 0) {
    return {
      key: "corp_upgrade_install_placement_fit",
      label: "Upgrade-Zielserver passend",
      value: 750 + Math.max(0, supportedIceCount - 1) * 50,
      reason: [
        ...evidence,
        requiresUnrezzedIce
          ? "fit:ice_rez_support_existing_unrezzed_ice"
          : "fit:ice_support_existing_ice",
        `supported_ice_count:${supportedIceCount}`,
      ].join("|"),
    };
  }
  return {
    key: "corp_upgrade_install_placement_defer",
    label: "Upgrade-Placement vertagen",
    value: -900,
    reason: [
      ...evidence,
      requiresUnrezzedIce && (server?.ice.length ?? 0) > 0
        ? "defer_reason:ice_rez_support_without_unrezzed_ice"
        : "defer_reason:ice_support_without_ice",
    ].join("|"),
  };
}

function regionReplacementAssessment(
  params: CorpUpgradePlacementParams,
  candidateSignals: ReadonlySet<string>,
  server: VisibleCorpServer | undefined,
): CorpUpgradePlacementAssessment {
  const replacedRegion = visibleInstalledRoot(server).find(
    (card) =>
      card.instanceId !== params.sourceCard?.instanceId && cardIsRegion(card),
  );
  const candidateActiveUtility = activeUpgradeUtility(
    candidateSignals,
    params.serverId,
    server,
    params.input,
    params.sourceCard,
  );
  const replacedActiveUtility = activeUpgradeUtility(
    signalsForVisibleCard(replacedRegion),
    params.serverId,
    server,
    params.input,
    replacedRegion,
  );
  const replacedUtility = new Set(replacedActiveUtility);
  const marginalUtility = candidateActiveUtility.filter(
    (utility) => !replacedUtility.has(utility),
  );
  const recommendation = marginalUtility.length > 0 ? "allow" : "defer";
  return placementAssessment({
    recommendation,
    reason:
      recommendation === "allow"
        ? "region_replacement_adds_active_utility"
        : "region_replacement_without_marginal_value",
    candidateActiveUtility,
    replacedActiveUtility,
    marginalUtility,
    evidence: [
      "region_replacement_warning:true",
      `card:${params.sourceCard?.definitionId ?? params.actionSemanticCandidate?.sourceDefinitionId ?? "unknown"}`,
      `server:${params.serverId ?? "none"}`,
      `replaced_region:${replacedRegion?.definitionId ?? "unknown"}`,
    ],
  });
}

function placementAssessment(params: {
  recommendation: CorpUpgradePlacementAssessment["recommendation"];
  reason: CorpUpgradePlacementAssessment["reason"];
  candidateActiveUtility?: string[];
  replacedActiveUtility?: string[];
  marginalUtility?: string[];
  evidence: string[];
}): CorpUpgradePlacementAssessment {
  const candidateActiveUtility = params.candidateActiveUtility ?? [];
  const replacedActiveUtility = params.replacedActiveUtility ?? [];
  const marginalUtility = params.marginalUtility ?? [];
  return {
    recommendation: params.recommendation,
    reason: params.reason,
    candidateActiveUtility,
    replacedActiveUtility,
    marginalUtility,
    evidence: [
      `placement_recommendation:${params.recommendation}`,
      `placement_reason:${params.reason}`,
      `candidate_active_utility:${candidateActiveUtility.join(",") || "none"}`,
      `replaced_active_utility:${replacedActiveUtility.join(",") || "none"}`,
      `marginal_utility:${marginalUtility.join(",") || "none"}`,
      ...params.evidence,
    ],
  };
}

function cardIsRegion(card: VisibleCard): boolean {
  const definition = visibleCardDefinition(card);
  return [...(card.subtypes ?? []), ...(definition?.subtypes ?? [])].some(
    (subtype) => normalizedToken(subtype) === "region",
  );
}

function signalsForVisibleCard(card: VisibleCard | undefined): Set<string> {
  if (!card?.definitionId) return new Set();
  const hint = AI_HINTS_BY_CARD.get(card.definitionId);
  if (!hint) return new Set();
  return new Set([
    ...(hint.functionSignals ?? []),
    ...(hint.effects ?? []).flatMap((effect) => [
      effect.kind,
      ...("target" in effect && typeof effect.target === "string"
        ? [effect.target]
        : []),
    ]),
    ...(hint.strategySupportPairs ?? []).flatMap((support) => [
      support.strategyId,
      support.role,
      ...support.evidence,
    ]),
    ...(hint.lineSupport ?? []),
  ]);
}

function activeUpgradeUtility(
  signals: ReadonlySet<string>,
  serverId: string | undefined,
  server: VisibleCorpServer | undefined,
  input: AiDecisionInput,
  sourceCard: VisibleCard | undefined,
): string[] {
  if (!serverId || !server) return [];
  const utility = new Set<string>();
  if (
    corpLocalAdvanceSupportPlacement(input, sourceCard, server)
      ?.eligibleTargetIds.length
  ) {
    utility.add("normal_root_advance_support");
  }
  const agendas = visibleInstalledRoot(server).filter(
    (card) =>
      card.known !== false &&
      (card.type === "agenda" ||
        visibleCardDefinition(card)?.type === "agenda"),
  );
  const agendaSubtypes = new Set(
    agendas
      .flatMap((card) => [
        ...(card.subtypes ?? []),
        ...(visibleCardDefinition(card)?.subtypes ?? []),
      ])
      .map(normalizedToken),
  );
  const specificDifficultySignals = [...signals].filter((signal) => {
    const match = /^score\.([a-z0-9_]+)_difficulty_discount$/.exec(signal);
    return Boolean(match && match[1] !== "agenda");
  });
  for (const signal of specificDifficultySignals) {
    const category = signal.slice(
      "score.".length,
      -"_difficulty_discount".length,
    );
    if (agendas.length > 0 && agendaSubtypes.has(category)) utility.add(signal);
  }
  if (
    agendas.length > 0 &&
    specificDifficultySignals.length === 0 &&
    (signals.has("score.agenda_difficulty_discount") ||
      signals.has("remote.agenda_difficulty_discount"))
  ) {
    utility.add("score.agenda_difficulty_discount");
  }
  if (
    agendas.length > 0 &&
    (signals.has("remote.agenda_steal_tax") ||
      signals.has("remote_role:agenda_steal_tax"))
  ) {
    utility.add("remote.agenda_steal_tax");
  }
  if (
    agendas.length === 0 &&
    isRemoteServerId(serverId) &&
    server.ice.length > 0 &&
    hasEligibleRestrictedAgenda(input, sourceCard, server) &&
    (signals.has("score.agenda_difficulty_discount") ||
      signals.has("remote.agenda_difficulty_discount"))
  ) {
    utility.add("prepared_score_remote_support");
  }
  if (
    server.ice.some(
      (ice) => !hasRezSupportSignal(signals) || ice.rezzed !== true,
    ) &&
    [...signals].some(
      (signal) =>
        signal.startsWith("ice.corp_") ||
        signal === "run.corp_pay_or_end_run" ||
        signal.startsWith("tax.runner_") ||
        signal === "remote.scoring_protection",
    )
  ) {
    utility.add("ice_supported_run_defense");
  }
  if (
    (serverId === "hq" || serverId === "rd") &&
    signals.has("access.corp_central_access_reduction")
  ) {
    utility.add("central_access_reduction");
  }
  if (
    (serverId === "hq" || serverId === "rd") &&
    signals.has("access.agenda_steal_tax")
  ) {
    utility.add("central_agenda_steal_tax");
  }
  if (
    isRemoteServerId(serverId) &&
    (visibleInstalledRoot(server).length > 0 || server.ice.length > 0) &&
    signals.has("remote.capacity_support")
  ) {
    utility.add("remote_capacity_support");
  }
  return [...utility].sort();
}

function hasEligibleRestrictedAgenda(
  input: AiDecisionInput,
  sourceCard: VisibleCard | undefined,
  server: VisibleCorpServer | undefined,
): boolean {
  const profiles = corpSameFortAgendaDiscountProfiles(sourceCard?.definitionId);
  if (
    profiles.length === 0 ||
    profiles.some((profile) => profile.requiredSubtype === undefined)
  )
    return true;
  if (!server) return false;
  const compatible = (card: VisibleCard): boolean => {
    if (card.known !== true || card.type !== "agenda") return false;
    const subtypes = new Set(
      [
        ...(card.subtypes ?? []),
        ...(visibleCardDefinition(card)?.subtypes ?? []),
      ].map(normalizedToken),
    );
    return profiles.some((profile) =>
      subtypes.has(normalizedToken(profile.requiredSubtype!)),
    );
  };
  if (visibleInstalledRoot(server).some(compatible)) return true;
  if (!isRemoteServerId(server.id) || server.ice.length === 0) return false;
  return (input.playerView.own.gripOrHq ?? []).some(
    (card) =>
      compatible(card) &&
      input.legalActions.some(
        (action) =>
          actionMatchesCurrentDecision(input, action) &&
          action.type === "install_card" &&
          action.source === card.instanceId &&
          action.payload?.cardId === card.instanceId &&
          action.payload?.serverId === server.id &&
          action.payload?.placement === "root",
      ),
  );
}

function normalizedToken(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("en-US")
    // Each run of separators already becomes a single underscore.
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function sourceLooksLikeUpgrade(params: CorpUpgradePlacementParams): boolean {
  const definition = params.sourceCard
    ? visibleCardDefinition(params.sourceCard)
    : undefined;
  const payloadCardType =
    typeof params.action.payload?.cardType === "string"
      ? params.action.payload.cardType
      : typeof params.action.payload?.targetCardType === "string"
        ? params.action.payload.targetCardType
        : undefined;
  return (
    params.sourceCard?.type === "upgrade" ||
    definition?.type === "upgrade" ||
    payloadCardType === "upgrade" ||
    rolesMatch(params.roles, ["upgrade"])
  );
}

function semanticSignals(
  params: CorpUpgradePlacementParams,
): ReadonlySet<string> {
  const candidate = params.actionSemanticCandidate;
  const hint =
    params.sourceCard?.definitionId === undefined
      ? undefined
      : AI_HINTS_BY_CARD.get(params.sourceCard.definitionId);
  if (!candidate)
    return new Set([
      ...(hint?.functionSignals ?? []),
      ...(hint?.planRoles ?? []),
      ...(hint?.effects ?? []).flatMap((e) => [
        e.kind,
        ...(typeof e.target === "string" ? [e.target] : []),
      ]),
    ]);
  return new Set([
    ...candidate.cardContextSignals,
    ...candidate.actionTacticSignals,
    ...(candidate.compatibilitySignals ?? []),
    ...(candidate.cardContextFunctionalEffects ?? []).flatMap((effect) => [
      effect.kind,
      ...(typeof effect.target === "string" ? [effect.target] : []),
    ]),
    ...(candidate.functionalEffects ?? []).flatMap((effect) => [
      effect.kind,
      ...(typeof effect.target === "string" ? [effect.target] : []),
    ]),
    ...candidate.strategySupport.flatMap((support) => [
      support.strategyId,
      support.role,
      ...support.evidence.split("|").filter((entry) => entry.length > 0),
    ]),
  ]);
}

function isCurrentRootInstallation(
  params: CorpUpgradePlacementParams,
): boolean {
  if (params.installOptionId === undefined)
    return (
      params.action.type === "install_card" &&
      params.action.payload?.placement === "root"
    );
  const choice = params.input.playerView.pendingChoice;
  const option = choice?.options.find((o) => o.id === params.installOptionId);
  return (
    params.action.type === "resolve_choice" &&
    choice?.side === "corp" &&
    choice.stateVersion === params.input.playerView.stateVersion &&
    params.action.choiceRequirements?.some(
      (r) => r.choiceId === choice.choiceId,
    ) === true &&
    option?.value === params.sourceCard?.instanceId &&
    option?.metadata?.targetServerId === params.serverId
  );
}
function replacesRegion(params: CorpUpgradePlacementParams): boolean {
  return params.installOptionId === undefined
    ? params.action.payload?.regionReplacementWarning === true
    : (params.input.playerView.pendingChoice?.options.find(
        (o) => o.id === params.installOptionId,
      )?.metadata?.secondaryAmount ?? 0) > 0;
}

function hasIceSupportSignal(signals: ReadonlySet<string>): boolean {
  return [...signals].some(
    (signal) =>
      signal.startsWith("ice.corp_") ||
      signal === "run.corp_pay_or_end_run" ||
      signal === "ice.corp_strength_support" ||
      signal === "ice.corp_rez_discount" ||
      signal === "ice.corp_install_discount" ||
      signal === "ice.corp_ice_swap",
  );
}

function hasRezSupportSignal(signals: ReadonlySet<string>): boolean {
  return (
    signals.has("ice.corp_rez_discount") ||
    signals.has("ice.corp_temporary_rez")
  );
}

function visibleServer(
  input: AiDecisionInput,
  serverId: string | undefined,
): VisibleCorpServer | undefined {
  if (serverId === undefined || serverId === "new_remote") return undefined;
  return input.playerView.servers.find((server) => server.id === serverId);
}

function serverHasScorelineRoot(
  server: VisibleCorpServer | undefined,
): boolean {
  return (
    visibleInstalledRoot(server).some(
      (card) =>
        card.known === true &&
        (card.type === "agenda" ||
          visibleCardDefinition(card)?.type === "agenda"),
    ) === true
  );
}

function baseEvidence(
  params: CorpUpgradePlacementParams,
  meaningfulSignals: readonly string[],
): string[] {
  const definition = params.sourceCard
    ? visibleCardDefinition(params.sourceCard)
    : undefined;
  const sourceDefinitionId =
    params.sourceCard?.definitionId ??
    params.actionSemanticCandidate?.sourceDefinitionId ??
    "unknown";
  return [
    "upgrade_install_placement:true",
    `card:${sourceDefinitionId}`,
    `server:${params.serverId ?? "none"}`,
    `source_type:${params.sourceCard?.type ?? definition?.type ?? "unknown"}`,
    `signals:${meaningfulSignals.length > 0 ? meaningfulSignals.join(",") : "none"}`,
  ];
}
