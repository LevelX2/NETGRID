import { isRemoteServerId } from "@netgrid/shared";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { scoreRouteExposure } from "./score-route-risk";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import {
  quoteAgendaDefinitionSelfStealCreditCost,
  visibleRunnerNextTurnPreparationCreditGain,
} from "@netgrid/engine";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { randomBreakOrDamageRiskProfileForDefinitionId } from "../../actions/risk-action-projection";
import { corpGuaranteedOnPlayAdvancementCountersPerTarget } from "../../runtime/corp-canonical-card-facts";
import {
  assessBestFundedCorpScoreProtection,
  type CorpFundedRemoteAccessRiskNeed,
} from "../../runtime/corp-funded-score-protection";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { compareExactProbabilities } from "../../runtime/corp-score-protection-assessment";
import { isFiniteNonNegativeInteger } from "../../runtime/exact-action-cost-facts";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";
import { visibleCardIsAgenda } from "../../runtime/visible-action-facts";
import {
  requireVisibleAgendaAdvancementRequirement,
  requireVisibleAgendaPoints,
} from "../../runtime/visible-agenda-facts";

/** The emergency score owner may replace an asset behind funded ICE when
 * the imminent discard would give away the game in open Archives. Use the
 * score protection quote for the exact post-replacement root. */
export function corpForcedAgendaReplacementHasExactDefense(
  input: AiDecisionInput,
  serverId: string,
  need: CorpFundedRemoteAccessRiskNeed | undefined,
): boolean {
  const view = input.playerView;
  const archives = view.servers.find((server) => server.id === "archives");
  const baseline = need?.baseline;
  const preparationClicks = view.runnerNextTurnCreditClicks;
  const runnerRig = view.opponent.rig;
  if (
    archives?.ice.length !== 0 ||
    archives.statuses?.length ||
    view.own.gripOrHq.some(
      (agenda) =>
        view.opponent.agendaPoints + requireVisibleAgendaPoints(input, agenda) <
        view.agendaPointsToWin,
    ) ||
    need?.targetServerId !== serverId ||
    need.observedAtStateVersion !== view.stateVersion ||
    baseline?.knowledge !== "known" ||
    !baseline.preservesScoreCreditReserve ||
    !baseline.preservesHardClickReserve ||
    !runnerRig ||
    !isFiniteNonNegativeInteger(preparationClicks)
  ) {
    return false;
  }
  const unopposedRunnerCredits =
    view.opponent.credits +
    visibleRunnerNextTurnPreparationCreditGain(runnerRig, preparationClicks);
  const probability = baseline.protection.runnerAccessSuccessProbability;
  return (
    probability.numerator < probability.denominator ||
    baseline.protection.runnerCreditsRemainingOnBestAccessPath <
      unopposedRunnerCredits
  );
}

function isPlainStealableAgenda(
  input: AiDecisionInput,
  card: VisibleCard,
): boolean {
  if (!visibleCardIsAgenda(input, card) || !card.definitionId) return false;
  const spec = planningCardByDefinitionId(card.definitionId);
  return (
    spec !== undefined &&
    !spec.engine.selfStealCosts?.length &&
    !spec.engine.accessEffects?.some(
      (effect) =>
        effect.kind === "on_access" && effect.sourceZones.includes("installed"),
    )
  );
}

/** Compare equally exposed emergency installs before giving credit for their score payoff. */
export function corpLessExposedEmergencyAgendaDominates(
  input: AiDecisionInput,
  lower: CorpScoreProjectSignal,
  higher: CorpScoreProjectSignal,
): boolean {
  const view = input.playerView;
  const target = higher.serverId;
  if (
    !target ||
    lower.serverId !== target ||
    view.own.gripOrHq.length !== view.own.maxHandSize + 1 ||
    !lower.conversion ||
    !higher.conversion ||
    lower.conversion.runnerStealPoints >= higher.conversion.runnerStealPoints ||
    lower.conversion.remainingAdvancementClicks !==
      higher.conversion.remainingAdvancementClicks ||
    lower.conversion.remainingScoreCredits !==
      higher.conversion.remainingScoreCredits
  ) {
    return false;
  }

  if (target !== "new_remote") {
    const server = view.servers.find(({ id }) => id === target);
    if (
      !isRemoteServerId(target) ||
      !server ||
      server.ice.length !== 0 ||
      server.root.length !== 0 ||
      server.statuses?.length
    ) {
      return false;
    }
  }

  const certifiedExposure = (project: CorpScoreProjectSignal) => {
    if (
      project.routeAssessment !== "corp_forced_agenda_discard_score_attempt" ||
      !project.feasible ||
      project.phase !== "install_agenda" ||
      project.sameTurnCloseout ||
      project.terminalScore ||
      project.actionIds?.length !== 1
    ) {
      return undefined;
    }
    const agenda = view.own.gripOrHq.find(
      (card) => card.instanceId === project.agendaInstanceId,
    );
    const action = input.legalActions.find(
      ({ actionId }) => actionId === project.actionIds?.[0],
    );
    if (
      !agenda ||
      !isPlainStealableAgenda(input, agenda) ||
      !actionMatchesCurrentDecision(input, action) ||
      action.type !== "install_card" ||
      action.source !== agenda.instanceId ||
      action.payload?.serverId !== target ||
      action.payload.placement !== "root" ||
      actionClickCost(action) !== 1 ||
      actionCreditCost(action) !== 0
    ) {
      return undefined;
    }
    const exposure = scoreRouteExposure(project, view.stateVersion);
    if (
      exposure.knowledge !== "known" ||
      compareExactProbabilities(exposure.probability, {
        numerator: 1,
        denominator: 1,
      }) !== 0
    ) {
      return undefined;
    }
    return exposure;
  };

  const smallerExposure = certifiedExposure(lower);
  const largerExposure = certifiedExposure(higher);
  return (
    smallerExposure !== undefined &&
    largerExposure !== undefined &&
    smallerExposure.runnerCreditsRemaining === largerExposure.runnerCreditsRemaining
  );
}

/**
 * An ordinary discard can be the safer response to an all-agenda hand.
 * Compare the exposed points with the existing funded central protection.
 */
export function corpForcedAgendaDiscardHasSaferTerminalAlternative(
  input: AiDecisionInput,
  agenda: VisibleCard,
): boolean {
  const view = input.playerView;
  const preparationClicks = view.runnerNextTurnCreditClicks;
  const runnerRig = view.opponent.rig;
  const hand = view.own.gripOrHq;
  if (
    !isPlainStealableAgenda(input, agenda) ||
    view.opponent.agendaPoints + requireVisibleAgendaPoints(input, agenda) <
      view.agendaPointsToWin ||
    hand.length !== view.own.maxHandSize + 1 ||
    !hand.every((card) => visibleCardIsAgenda(input, card)) ||
    !runnerRig ||
    !isFiniteNonNegativeInteger(preparationClicks) ||
    preparationClicks === 0 ||
    view.servers.some(
      (server) =>
        isRemoteServerId(server.id) &&
        server.root.some((card) => !card.known || card.type === "agenda"),
    )
  )
    return false;

  const archives = view.own.heapOrArchives;
  if (archives.some((card) => !card.known || !card.definitionId)) return false;
  const archivesPoints = archives.reduce(
    (total, card) =>
      total +
      (card.type === "agenda" ? requireVisibleAgendaPoints(input, card) : 0),
    0,
  );
  const safestDiscard = Math.min(
    ...hand.map((card) => requireVisibleAgendaPoints(input, card)),
  );
  if (
    view.opponent.agendaPoints + archivesPoints + safestDiscard >=
    view.agendaPointsToWin
  )
    return false;

  const runnerCredits =
    view.opponent.credits +
    visibleRunnerNextTurnPreparationCreditGain(runnerRig, preparationClicks);
  const runnerPublicPreparedBreakers =
    visibleRunnerHeapBreakerPreparations(input);
  const centralQuotes = (["hq", "rd"] as const).map((targetServerId) => {
    const server = view.servers.find((entry) => entry.id === targetServerId);
    if (!server) return undefined;
    return assessBestFundedCorpScoreProtection({
      serverIce: server.ice,
      serverRoot: server.root,
      runnerRig,
      runnerSetAside: view.specialZones?.setAside ?? [],
      runnerPublicPreparedBreakers,
      runnerCredits,
      runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
      runnerCreditPoolHorizon: "next_runner_turn",
      targetServerId,
      observedAtStateVersion: view.stateVersion,
      availableCorpCredits: view.own.credits,
      availableCorpClicks: 0,
      availableCorpAgendaPoints: view.own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
  });
  const [hq, rd] = centralQuotes;
  return (
    hq?.knowledge === "known" &&
    rd?.knowledge === "known" &&
    hq.protection.runnerAccessSuccessProbability.numerator === 0 &&
    rd.protection.runnerAccessSuccessProbability.numerator === 0 &&
    hq.totalSelectedRezCost + rd.totalSelectedRezCost <= view.own.credits &&
    hq.totalSelectedAgendaPointCost + rd.totalSelectedAgendaPointCost <=
      view.own.agendaPoints
  );
}

/** A narrow exact exposure bound for the emergency installation exception.
 * A bare one-agenda remote consumes a base run. A pair with one paid ICE path
 * needs an exact, affordable defense comparison and two reserved run clicks. */
export function corpFloodInstallCreatesCombinedTerminalExposure(
  input: AiDecisionInput,
  agenda: VisibleCard,
  serverId: string | undefined,
  installActionId: string,
): boolean {
  const view = input.playerView;
  // The Engine already reserves one run in this public next-turn click budget.
  const otherRunSlots = view.runnerNextTurnCreditClicks;
  const install = input.legalActions.find(
    (action) => action.actionId === installActionId,
  );
  if (
    input.side !== "corp" ||
    !serverId ||
    !actionMatchesCurrentDecision(input, install) ||
    install.type !== "install_card" ||
    install.source !== agenda.instanceId ||
    install.payload?.serverId !== serverId ||
    install.payload?.placement !== "root" ||
    !isFiniteNonNegativeInteger(otherRunSlots) ||
    otherRunSlots === 0 ||
    !visibleCardIsAgenda(input, agenda) ||
    !agenda.definitionId
  )
    return false;
  if (serverId !== "new_remote") {
    const target = view.servers.find((server) => server.id === serverId);
    if (
      !target ||
      target.ice.length !== 0 ||
      target.root.length !== 0 ||
      target.statuses?.some((status) => status.kind === "run_prohibited")
    )
      return false;
  }

  const otherOpenAgendaPoints = view.servers
    .flatMap((server) => {
      if (
        server.id === serverId ||
        !isRemoteServerId(server.id) ||
        server.ice.length !== 0 ||
        server.statuses?.some((status) => status.kind === "run_prohibited") ||
        server.root.length !== 1
      )
        return [];
      const exposed = server.root[0]!;
      return isPlainStealableAgenda(input, exposed)
        ? [requireVisibleAgendaPoints(input, exposed)]
        : [];
    })
    .sort((left, right) => right - left)
    .slice(0, otherRunSlots);
  const pointsAfterNewAgenda =
    view.opponent.agendaPoints + requireVisibleAgendaPoints(input, agenda);
  return (
    (isPlainStealableAgenda(input, agenda) &&
      otherOpenAgendaPoints.length > 0 &&
      pointsAfterNewAgenda +
        otherOpenAgendaPoints.reduce((total, points) => total + points, 0) >=
        view.agendaPointsToWin) ||
    paidRemoteCompletesFloodExposure(
      input,
      agenda,
      install,
      serverId,
      pointsAfterNewAgenda,
      otherRunSlots - 1,
    )
  );
}

function paidRemoteCompletesFloodExposure(
  input: AiDecisionInput,
  agenda: VisibleCard,
  install: LegalAction,
  targetServerId: string,
  pointsAfterNewAgenda: number,
  runnerPreparationClicks: number,
): boolean {
  const view = input.playerView;
  const publicRig = view.opponent.rig;
  if (
    !publicRig ||
    actionClickCost(install) !== 1 ||
    actionCreditCost(install) !== 0
  )
    return false;
  const remainingCorpClicks = view.own.clicks - 1;
  if (remainingCorpClicks < 0 || remainingCorpClicks > 1) return false;
  const runnerRig = publicRig.filter(
    (card) =>
      randomBreakOrDamageRiskProfileForDefinitionId(card.definitionId) ===
      undefined,
  );
  const preparedCredits =
    view.opponent.credits +
    visibleRunnerNextTurnPreparationCreditGain(
      publicRig,
      runnerPreparationClicks,
    );

  return view.servers.some((server) => {
    const existing = server.root[0];
    if (
      server.id === targetServerId ||
      !isRemoteServerId(server.id) ||
      server.statuses?.some((status) => status.kind === "run_prohibited") ||
      server.root.length !== 1 ||
      !existing ||
      !isPlainStealableAgenda(input, existing) ||
      pointsAfterNewAgenda + requireVisibleAgendaPoints(input, existing) <
        view.agendaPointsToWin ||
      server.ice.length === 0 ||
      !server.ice.every((ice) => hasOnlyCertifiedRunStops(input, ice))
    )
      return false;

    const remainingAdvances =
      requireVisibleAgendaAdvancementRequirement(input, existing) -
      (existing.advancementCounters ?? 0);
    const availableCorpCredits = fundedUnchangedRemoteCredits(
      input,
      remainingCorpClicks,
      existing,
      server.id,
      remainingAdvances,
    );
    if (availableCorpCredits === undefined) return false;
    // The self-cost quote uses only the access zone, shared by both remotes.
    const bareStealCredits = certifiedBareStealCredits(
      input,
      agenda,
      server.id,
    );
    if (bareStealCredits === undefined || preparedCredits < bareStealCredits)
      return false;
    const access = assessBestFundedCorpScoreProtection({
      serverIce: server.ice,
      serverRoot: server.root,
      runnerRig,
      runnerSetAside: view.specialZones?.setAside ?? [],
      // Reserve the second steal's liquid price before quoting the first run.
      runnerCredits: preparedCredits - bareStealCredits,
      runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
      runnerCreditPoolHorizon: "next_runner_turn",
      targetServerId: server.id,
      observedAtStateVersion: view.stateVersion,
      availableCorpCredits,
      availableCorpClicks: remainingCorpClicks,
      availableCorpAgendaPoints: view.own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
    return (
      access.knowledge === "known" &&
      compareExactProbabilities(
        access.protection.runnerAccessSuccessProbability,
        { numerator: 1, denominator: 1 },
      ) === 0
    );
  });
}

function certifiedBareStealCredits(
  input: AiDecisionInput,
  agenda: VisibleCard,
  installedServerId: string,
): number | undefined {
  if (!agenda.definitionId) return undefined;
  const spec = planningCardByDefinitionId(agenda.definitionId);
  if (!spec) return undefined;
  const effects =
    spec.engine.accessEffects?.filter(
      (effect) =>
        effect.kind === "on_access" &&
        effect.sourceZones.includes("installed") &&
        !effect.ignoreIfAccessedFrom?.includes("installed"),
    ) ?? [];
  if (effects.length > 0) {
    const effect = effects[0]!;
    const damage = effect.effects[0];
    if (
      effects.length !== 1 ||
      effect.condition ||
      effect.cost ||
      effect.effects.length !== 1 ||
      damage?.kind !== "damage" ||
      damage.recipient !== "runner" ||
      damage.damageType === "core" ||
      !isFiniteNonNegativeInteger(damage.amount)
    )
      return undefined;
    const projected = projectKnownCorpCardAccessEffect({
      input,
      sourceDefinitionId: agenda.definitionId,
      sourceCard: { ...agenda, rezzed: false },
    });
    if (projected.status !== "complete" || !projected.damage?.runnerSurvivable)
      return undefined;
  }
  return quoteAgendaDefinitionSelfStealCreditCost(
    agenda.definitionId,
    installedServerId,
  );
}

/** Permit only plain ETR ICE for this proof. The protection calculator can
 * ignore side effects for other callers, but two-run survival cannot. */
function hasOnlyCertifiedRunStops(
  input: AiDecisionInput,
  ice: VisibleCard,
): boolean {
  if (!ice.known || !ice.definitionId) return false;
  const post = ice.effectivePostRezRunQuote;
  const effective = ice.rezzed
    ? ice.effectiveRunQuote
    : post?.complete &&
        post.expiresAtStateVersion === input.playerView.stateVersion
      ? post.effectiveRunQuote
      : undefined;
  if (effective) {
    return (
      effective.iceInstanceId === ice.instanceId &&
      effective.iceDefinitionId === ice.definitionId &&
      !effective.conditionalEncounterEffects?.length &&
      effective.subroutines.length > 0 &&
      effective.subroutines.every(
        (subroutine) => subroutine.type === "end_the_run",
      )
    );
  }
  const rez = ice.effectiveRezCostQuote;
  // The shared Defense solver quotes both subtype modes from this exact
  // Engine price binding and the same canonical subroutines.
  const subroutines = planningCardFactsByDefinitionId(ice.definitionId)?.subroutines;
  return (
    !ice.rezzed &&
    post?.complete === false &&
    post.reason === "variable_rez_choice_required" &&
    rez?.complete === true &&
    rez.expiresAtStateVersion === input.playerView.stateVersion &&
    rez.variableParameter?.kind === "alternate_subtype" &&
    !!subroutines?.length &&
    subroutines.every((subroutine) => subroutine.type === "end_the_run")
  );
}

function fundedUnchangedRemoteCredits(
  input: AiDecisionInput,
  remainingClicks: number,
  existing: VisibleCard,
  existingServerId: string,
  remainingAdvances: number,
): number | undefined {
  if (!isFiniteNonNegativeInteger(remainingAdvances) || remainingAdvances === 0)
    return undefined;
  const affordable = input.legalActions.filter(
    (action) =>
      actionMatchesCurrentDecision(input, action) &&
      actionClickCost(action) <= remainingClicks,
  );
  const basicCredit = (action: LegalAction) =>
    action.type === "gain_credit" &&
    action.source === "basic_action" &&
    action.payload?.gainCreditsAmount === 1;
  for (const action of affordable) {
    if (
      basicCredit(action) ||
      action.type === "end_turn" ||
      (action.type === "draw_card" && action.source === "basic_action")
    )
      continue;
    const source = input.playerView.own.gripOrHq.find(
      (card) => card.instanceId === action.source,
    );
    if (
      action.type === "install_card" &&
      source &&
      visibleCardIsAgenda(input, source) &&
      action.payload?.placement === "root" &&
      action.payload.serverId !== existingServerId &&
      action.payload.rootReplacement === undefined
    )
      continue;
    if (
      action.type === "advance_card" &&
      action.source === existing.instanceId &&
      remainingAdvances > 1
    )
      continue;
    const placed = corpGuaranteedOnPlayAdvancementCountersPerTarget(
      source?.definitionId,
    );
    if (
      action.type === "play_operation" &&
      placed > 0 &&
      placed < remainingAdvances
    )
      continue;
    return undefined;
  }
  return input.playerView.own.credits + (affordable.some(basicCredit) ? 1 : 0);
}
