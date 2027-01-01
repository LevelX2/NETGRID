import { visibleBreakerEncounterQuote } from "@netgrid/engine";
import { corpServerProtectionClaims } from "./corp-server-protection-reserve";
import {
  type AiDecisionInput,
  type ServerId,
  type VisibleCard,
} from "@netgrid/shared";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { requireVisibleAgendaPoints } from "../../runtime/visible-agenda-facts";
import { isFiniteNonNegativeInteger } from "../../runtime/exact-action-cost-facts";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import { hasFreePublicBreak } from "./visible-free-break";
import {
  hasBoundScoredFreeRezUnquotedStackInstallLoss,
  publicDirectCentralRuns,
  publicOffServerTargets,
  readCorpCentralAgendaExposure,
  readCorpCentralDefenseAgendaLoss,
} from "./corp-central-defense-facts-adapter";

// A score can settle one current protection claim in kind. Keep the
// normal and terminal-only ledgers distinct. Another ICE on the same
// server, a partial stop or a tax is not the promised protection.
export function scoredFreeRezCoversCentralReserve(
  input: AiDecisionInput,
  agendaId: string,
  reservedCredits: number,
  target: NonNullable<ReturnType<typeof fixedScoreRezTarget>>,
): boolean {
  const ordinary = corpServerProtectionClaims(input, agendaId, {
    centralOnly: true,
  });
  const claim = ordinary.claims[0];
  if (
    !claim ||
    ordinary.claims.length !== 1 ||
    ordinary.unknownServerIds.length ||
    claim.credits !== reservedCredits ||
    claim.effect ||
    claim.encounterPayment ||
    claim.iceIds.length !== 1
  )
    return false;
  const terminal = corpServerProtectionClaims(input, agendaId, {
    centralOnly: true,
    includeMaterialTax: true,
    terminalOnly: true,
  });
  if (
    terminal.unknownServerIds.length ||
    terminal.claims.some(
      (other) =>
        other.serverId !== claim.serverId ||
        other.credits !== claim.credits ||
        other.effect ||
        other.encounterPayment ||
        other.iceIds.length !== 1 ||
        other.iceIds[0] !== claim.iceIds[0],
    )
  )
    return false;
  return (
    target.iceInstanceId === claim.iceIds[0] &&
    target.serverId === claim.serverId &&
    target.credits === reservedCredits
  );
}

// This promise is specific to one fixed, cost-free option. Variable
// activation choices can depend on the cash left after the advances.
export function fixedScoreRezTarget(input: AiDecisionInput, agendaId: string) {
  const target = corpScoredAgendaFreeRezDefenseTarget(input, agendaId);
  const quote = target?.card.effectiveRezCostQuote;
  if (
    target?.selectedVariantId === "fixed" &&
    quote?.complete &&
    quote.baseCredits === quote.finalCredits &&
    quote.mandatoryAdditionalCosts.agendaPoints === 0
  )
    return {
      iceInstanceId: target.card.instanceId,
      serverId: quote.targetServerId,
      credits: quote.finalCredits,
    };
}

/** Defense owns the server allocation for a source-bound scored free-rez
 * effect. Score keeps the action and passes the exact target to its existing
 * continuation. Current agenda exposure precedes credits saved by the effect. */
export function corpScoredAgendaFreeRezDefenseTarget(
  input: AiDecisionInput,
  sourceAgendaId: string,
):
  | Readonly<{
      card: VisibleCard;
      selectedVariantId: string;
      rezCredits: number;
      strategicComparison?: StrategicFreeRezComparison;
    }>
  | undefined {
  const sourceAgenda = input.playerView.servers
    .flatMap((server) => server.root)
    .find(
      (card) =>
        card.instanceId === sourceAgendaId &&
        card.known &&
        card.type === "agenda",
    );
  if (!sourceAgenda) missingDefenseNeed(input, "the exact scored agenda");
  const agendaPointsAfterScore =
    input.playerView.own.agendaPoints +
    requireVisibleAgendaPoints(input, sourceAgenda);
  if (!Number.isSafeInteger(agendaPointsAfterScore))
    missingDefenseNeed(
      input,
      "safely representable Corp agenda points after scoring",
    );
  const targets = input.playerView.servers
    .flatMap((server) =>
      server.ice.map((card) => ({ card, serverId: server.id })),
    )
    .filter(
      ({ card, serverId }) =>
        card.known === true &&
        card.type === "ice" &&
        card.rezzed === false &&
        typeof card.definitionId === "number" &&
        card.definitionId > 0 &&
        card.effectiveRezCostQuote?.context === "installed" &&
        card.effectiveRezCostQuote.cardId === card.instanceId &&
        card.effectiveRezCostQuote.targetServerId === serverId &&
        card.effectiveRezCostQuote.projectedServerId === serverId &&
        card.effectiveRezCostQuote.expiresAtStateVersion ===
          input.playerView.stateVersion &&
        card.effectiveRezCostQuote.complete === true &&
        isFiniteNonNegativeInteger(card.effectiveRezCostQuote.finalCredits) &&
        isFiniteNonNegativeInteger(
          card.effectiveRezCostQuote.mandatoryAdditionalCosts.agendaPoints,
        ) &&
        card.effectiveRezCostQuote.mandatoryAdditionalCosts.agendaPoints <=
          agendaPointsAfterScore,
    )
    .map(({ card, serverId }) => {
      const quote = card.effectiveRezCostQuote;
      if (quote?.complete !== true) return undefined;
      const selectedVariantId = corpScoredAgendaFreeRezVariantId(input, card);
      return selectedVariantId
        ? { card, selectedVariantId, rezCredits: quote.finalCredits, serverId }
        : undefined;
    })
    .filter(
      (
        target,
      ): target is Readonly<{
        card: VisibleCard;
        selectedVariantId: string;
        rezCredits: number;
        serverId: Exclude<ServerId, "new_remote">;
      }> => target !== undefined,
    );
  // Equal-server candidates share one allocation need. Comparing only their
  // savings does not require an invented HQ/R&D exposure projection.
  const serverIds = [...new Set(targets.map((target) => target.serverId))];
  if (serverIds.length > 1) {
    const invariantTarget = scoredFreeRezInvariantTarget(
      input,
      sourceAgendaId,
      targets,
      serverIds,
    );
    if (invariantTarget) return invariantTarget;
    const strategicTarget = scoredFreeRezStrategicTarget(
      input,
      sourceAgendaId,
      targets,
      serverIds,
    );
    if (strategicTarget) return strategicTarget;
  }
  const needs =
    serverIds.length > 1
      ? currentScoredAgendaServerDefenseNeeds(input, sourceAgendaId, serverIds)
      : undefined;
  return targets.sort(
    (left, right) =>
      (needs
        ? compareDefenseNeed(
            needs.get(right.serverId)!,
            needs.get(left.serverId)!,
          )
        : 0) ||
      right.rezCredits - left.rezCredits ||
      left.card.instanceId.localeCompare(right.card.instanceId),
  )[0];
}

type FreeRezTarget = Readonly<{
  card: VisibleCard;
  selectedVariantId: string;
  rezCredits: number;
  serverId: Exclude<ServerId, "new_remote">;
}>;

/** A single unquoted loss cannot change the primary/secondary ordering when
 * every competitor is exactly zero and saves strictly fewer credits. Do not
 * ascribe either zero or a guessed positive loss to the uncertain fort. */
function scoredFreeRezInvariantTarget(
  input: AiDecisionInput,
  sourceAgendaId: string,
  targets: readonly FreeRezTarget[],
  serverIds: readonly string[],
): FreeRezTarget | undefined {
  const unknown = serverIds.filter(
    (id) =>
      (id === "hq" || id === "rd") &&
      readCorpCentralDefenseAgendaLoss(input, id) === undefined &&
      hasBoundScoredFreeRezUnquotedStackInstallLoss(input, id),
  );
  if (unknown.length !== 1) return undefined;
  // Only fully enumerated ordinary fixed, unmodified native no-cost targets
  // enter the dominance proof. Existing exact selection handles other cases.
  const unrezzed = input.playerView.servers.flatMap((server) =>
    server.ice.filter((card) => card.rezzed !== true),
  );
  if (
    !input.legalActions.some(
      (action) =>
        actionMatchesCurrentDecision(input, action) &&
        action.type === "score_agenda" &&
        action.source === sourceAgendaId &&
        action.payload?.cardId === sourceAgendaId,
    ) ||
    unrezzed.length !== targets.length ||
    new Set(unrezzed.map((card) => card.instanceId)).size !== unrezzed.length ||
    targets.some(({ card, selectedVariantId }) => {
      const quote = card.effectiveRezCostQuote;
      return (
        card.owner !== "corp" ||
        card.controller !== "corp" ||
        card.temporaryTurnRezLocked === true ||
        (card.counters?.bug ?? 0) !== 0 ||
        selectedVariantId !== "fixed" ||
        quote?.complete !== true ||
        quote.costKind !== "fixed" ||
        quote.mandatoryAdditionalCosts.agendaPoints !== 0 ||
        (quote.reductionSourceDefinitionIds?.length ?? 0) !== 0 ||
        (quote.increaseSourceDefinitionIds?.length ?? 0) !== 0 ||
        quote.baseCredits !== card.rezCost ||
        quote.finalCredits !== quote.baseCredits
      );
    })
  )
    return undefined;
  const [unquotedFort] = unknown;
  const otherForts = serverIds.filter((id) => id !== unquotedFort);
  const otherNeeds = currentScoredAgendaServerDefenseNeeds(
    input,
    sourceAgendaId,
    otherForts,
  );
  if (otherForts.some((id) => otherNeeds.get(id)?.numerator !== 0))
    return undefined;
  const candidate = targets
    .filter((target) => target.serverId === unquotedFort)
    .sort(
      (left, right) =>
        right.rezCredits - left.rezCredits ||
        left.card.instanceId.localeCompare(right.card.instanceId),
    )[0];
  return candidate &&
    targets.every(
      (target) =>
        target.serverId === unquotedFort ||
        target.rezCredits < candidate.rezCredits,
    )
    ? candidate
    : undefined;
}

type StrategicFreeRezComparison = Readonly<{
  reason:
    | "potential_central_layer_protection"
    | "preserved_regular_central_rez";
  uncertainServerId: "hq" | "rd";
  uncertainty: "public_in_run_stack_install_unquoted";
  conditionalExpectedPoints: number;
  conditionalMaximumPoints: number;
  creditsSaved: number;
  additionalAgendaPoints: number;
}>;

/** A separate bounded comparison of incremental free-rez benefit. The strict
 * exposure calculation and ordering-invariance proof still run first/stand
 * unchanged. Unknown access is not a probability. */
function scoredFreeRezStrategicTarget(
  input: AiDecisionInput,
  sourceAgendaId: string,
  targets: readonly FreeRezTarget[],
  serverIds: readonly string[],
):
  | (FreeRezTarget & { strategicComparison: StrategicFreeRezComparison })
  | undefined {
  const view = input.playerView;
  const unknown = serverIds.filter(
    (id): id is "hq" | "rd" =>
      (id === "hq" || id === "rd") &&
      readCorpCentralDefenseAgendaLoss(input, id) === undefined &&
      hasBoundScoredFreeRezUnquotedStackInstallLoss(input, id),
  );
  if (unknown.length !== 1) return;
  const central = unknown[0]!;
  const exposure = readCorpCentralAgendaExposure(input, central);
  const rig = view.opponent.rig;
  const fort = view.servers.find((s) => s.id === central);
  const unrezzed = view.servers.flatMap((s) => s.ice.filter((c) => !c.rezzed));
  if (
    !fort ||
    !rig ||
    !exposure ||
    exposure.expectedPoints <= 0 ||
    exposure.maximumPoints <= 0 ||
    unrezzed.length !== targets.length ||
    new Set(unrezzed.map((c) => c.instanceId)).size !== unrezzed.length ||
    !input.legalActions.some(
      (a) =>
        actionMatchesCurrentDecision(input, a) &&
        a.type === "score_agenda" &&
        a.source === sourceAgendaId &&
        a.payload?.cardId === sourceAgendaId,
    ) ||
    publicDirectCentralRuns(rig, central).length !== 0 ||
    view.servers.some((s) =>
      publicOffServerTargets(rig, s.id).includes(central),
    ) ||
    targets.some((t) => !ordinaryStrategicFreeRezQuote(input, t))
  )
    return;
  const otherForts = serverIds.filter((id) => id !== central);
  const otherNeeds = currentScoredAgendaServerDefenseNeeds(
    input,
    sourceAgendaId,
    otherForts,
  );
  if (otherForts.some((id) => otherNeeds.get(id)?.numerator !== 0)) return;
  const centralTargets = targets.filter((t) => t.serverId === central);
  const describe = (
    target: FreeRezTarget,
    reason: StrategicFreeRezComparison["reason"],
  ) => ({
    ...target,
    strategicComparison: {
      reason,
      uncertainServerId: central,
      uncertainty: "public_in_run_stack_install_unquoted" as const,
      conditionalExpectedPoints: exposure.expectedPoints,
      conditionalMaximumPoints: exposure.maximumPoints,
      creditsSaved: target.rezCredits,
      additionalAgendaPoints: target.card.effectiveRezCostQuote!.complete
        ? target.card.effectiveRezCostQuote!.mandatoryAdditionalCosts
            .agendaPoints
        : 0,
    },
  });
  // An additional outer breaker-lock can protect the immediately following,
  // already active ETR. Prefer that bounded material opportunity at the only
  // exposed target, not a rival's nominal larger savings without exposure.
  if (centralTargets.length === 1) {
    const target = centralTargets[0]!;
    const post = ordinaryStrategicFreeRezQuote(input, target)!;
    const i = fort.ice.findIndex(
      (c) => c.instanceId === target.card.instanceId,
    );
    const next = fort.ice[i - 1];
    if (
      target.rezCredits > 0 &&
      target.card.effectiveRezCostQuote!.complete &&
      target.card.effectiveRezCostQuote!.mandatoryAdditionalCosts
        .agendaPoints === 0 &&
      i === fort.ice.length - 1 &&
      post.effectiveRunQuote.iceGeometry?.kind === "installed" &&
      post.effectiveRunQuote.iceGeometry.outerIceCount === 0 &&
      post.effectiveRunQuote.subroutines.some(
        (s) => s.unbrokenRunEffect?.preventsFutureBreaking === true,
      ) &&
      !hasFreePublicBreak(target.card, post.effectiveRunQuote, rig) &&
      next?.rezzed === true &&
      next.effectiveRunQuote?.iceInstanceId === next.instanceId &&
      next.effectiveRunQuote.iceDefinitionId === next.definitionId &&
      next.effectiveRunQuote.subroutines.some((s) => s.type === "end_the_run")
    )
      return describe(target, "potential_central_layer_protection");
  }
  // When the direct visible path is already stopped, an ordinary zero-price
  // fixed layer can still be rezzed at its own approach. The actual unknown
  // stack-install path remains open; this *conditional direct-path* assessment
  // excludes only that alternative, never treats the real stack as empty.
  if (
    !centralTargets.length ||
    centralTargets.some(
      (t) =>
        t.rezCredits !== 0 ||
        !t.card.effectiveRezCostQuote!.complete ||
        t.card.effectiveRezCostQuote!.mandatoryAdditionalCosts.agendaPoints !==
          0 ||
        !ordinaryStrategicFreeRezQuote(input, t)?.creditGainOnRez ||
        t.card.maintenance,
    )
  )
    return;
  const direct = assessCorpScoreProtection({
    serverIce: fort.ice,
    serverRoot: fort.root,
    runnerRig: rig,
    runnerCredits: view.opponent.credits,
    runnerDeckCount: 0,
    maximumRunnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
  });
  if (
    direct.knowledge !== "known" ||
    direct.runnerAccessSuccessProbability.numerator !== 0
  )
    return;
  // A verified, zero-cost end-turn transition and sufficient current funds
  // for every quoted ICE mean the earlier payout does not fund a known gap.
  const end = input.legalActions.find(
    (a) =>
      a.type === "end_turn" &&
      a.source === "game_rule" &&
      actionMatchesCurrentDecision(input, a),
  );
  const completion = end?.corpTurnCompletionQuote;
  if (
    view.own.clicks !== 0 ||
    input.legalActions.length !== 2 ||
    !end ||
    !completion ||
    completion.actionId !== end.actionId ||
    completion.stateVersion !== view.stateVersion ||
    completion.transition !== "runner_turn_start" ||
    completion.creditsPaid !== 0 ||
    completion.payoutOnly !== undefined ||
    !Number.isSafeInteger(view.own.credits) ||
    view.own.credits < 0 ||
    view.servers.some(
      (s) =>
        s.id !== "archives" &&
        s.root.some(
          (c) => c.instanceId !== sourceAgendaId && c.rezzed !== true,
        ),
    ) ||
    targets.some(
      (t) =>
        !t.card.effectiveRezCostQuote!.complete ||
        t.card.effectiveRezCostQuote!.mandatoryAdditionalCosts.agendaPoints !==
          0,
    ) ||
    targets.reduce((n, t) => n + t.rezCredits, 0) > view.own.credits
  )
    return;
  const rivals = targets.filter(
    (t) => t.serverId !== central && t.rezCredits > 0,
  );
  if (rivals.length !== 1) return;
  const target = rivals[0]!;
  const post = ordinaryStrategicFreeRezQuote(input, target)!;
  if (
    !post.effectiveRunQuote.subroutines.some((s) => s.type === "end_the_run") ||
    hasFreePublicBreak(target.card, post.effectiveRunQuote, rig)
  )
    return;
  return describe(target, "preserved_regular_central_rez");
}

/** Current fixed normal and post-rez binding; unlike the stricter invariant
 * proof, agenda-point costs are retained as a distinct non-waived expense. */
function ordinaryStrategicFreeRezQuote(
  input: AiDecisionInput,
  target: FreeRezTarget,
) {
  const { card, selectedVariantId, serverId } = target;
  const cost = card.effectiveRezCostQuote,
    post = card.effectivePostRezRunQuote;
  if (
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    card.rezzed !== false ||
    card.maintenance ||
    card.temporaryTurnRezLocked === true ||
    (card.counters?.bug ?? 0) !== 0 ||
    selectedVariantId !== "fixed" ||
    cost?.complete !== true ||
    cost.costKind !== "fixed" ||
    cost.baseCredits !== card.rezCost ||
    cost.finalCredits !== cost.baseCredits ||
    (cost.reductionSourceDefinitionIds?.length ?? 0) !== 0 ||
    (cost.increaseSourceDefinitionIds?.length ?? 0) !== 0 ||
    post?.complete !== true ||
    post.context !== "installed_post_rez" ||
    post.cardId !== card.instanceId ||
    post.iceDefinitionId !== card.definitionId ||
    post.targetServerId !== serverId ||
    post.projectedServerId !== serverId ||
    post.expiresAtStateVersion !== input.playerView.stateVersion ||
    post.effectiveRunQuote.iceInstanceId !== card.instanceId ||
    post.effectiveRunQuote.iceDefinitionId !== card.definitionId ||
    post.paidEncounterDefense !== undefined ||
    !Array.isArray(post.effectiveRunQuote.subroutines)
  )
    return;
  const gain = post.creditGainOnRez;
  if (
    gain &&
    (!isFiniteNonNegativeInteger(gain.creditGain) ||
      gain.creditsBefore !== input.playerView.own.credits - cost.finalCredits ||
      gain.creditsAfter !== gain.creditsBefore + gain.creditGain)
  )
    return;
  return post;
}

function corpScoredAgendaFreeRezVariantId(
  input: AiDecisionInput,
  ice: VisibleCard,
): string | undefined {
  const quote = ice.effectiveRezCostQuote;
  if (quote?.complete !== true) return undefined;
  if (quote.costKind === "fixed") return "fixed";
  const parameter = quote.variableParameter;
  if (parameter.kind === "alternate_subtype") {
    const baseBreakable = corpScoredAgendaIceSubtypeIsBreakable(
      input,
      ice,
      parameter.baseSubtypes,
    );
    const alternateBreakable = corpScoredAgendaIceSubtypeIsBreakable(
      input,
      ice,
      parameter.alternateSubtypes,
    );
    const alternateAdditionalCost =
      parameter.alternateSubtypesFinalCredits -
      parameter.baseSubtypesFinalCredits;
    return baseBreakable &&
      !alternateBreakable &&
      isFiniteNonNegativeInteger(alternateAdditionalCost) &&
      alternateAdditionalCost <= input.playerView.own.credits
      ? "alternate_subtype:alternate"
      : "alternate_subtype:base";
  }
  if (parameter.kind === "x_counters") {
    const minAdditionalCredits =
      parameter.minValueFinalCredits - quote.finalCredits;
    return isFiniteNonNegativeInteger(minAdditionalCredits) &&
      minAdditionalCredits <= input.playerView.own.credits
      ? `x_counters:${parameter.minValue}`
      : undefined;
  }
  if (parameter.kind === "paid_end_the_run_subroutines") {
    const minimumAdditionalCost =
      parameter.minSubroutinesFinalCredits - quote.finalCredits;
    const firstEndTheRunAdditionalCost =
      parameter.firstEndTheRunFinalCredits - quote.finalCredits;
    if (
      !isFiniteNonNegativeInteger(minimumAdditionalCost) ||
      minimumAdditionalCost > input.playerView.own.credits
    ) {
      return undefined;
    }
    const selectedSubroutineCount =
      isFiniteNonNegativeInteger(firstEndTheRunAdditionalCost) &&
      firstEndTheRunAdditionalCost <= input.playerView.own.credits
        ? parameter.firstEndTheRunSubroutineCount
        : parameter.minSubroutines;
    return isFiniteNonNegativeInteger(selectedSubroutineCount)
      ? `paid_end_the_run_subroutines:${selectedSubroutineCount}`
      : undefined;
  }
  if (
    !isFiniteNonNegativeInteger(parameter.additionalCreditsPerValue) ||
    parameter.additionalCreditsPerValue <= 0 ||
    !isFiniteNonNegativeInteger(parameter.minValue) ||
    !isFiniteNonNegativeInteger(parameter.maxValue) ||
    parameter.minValue > parameter.maxValue
  ) {
    return undefined;
  }
  const affordableValue = Math.floor(
    input.playerView.own.credits / parameter.additionalCreditsPerValue,
  );
  if (affordableValue < parameter.minValue) return undefined;
  return `x_strength:${Math.max(
    parameter.minValue,
    Math.min(parameter.maxValue, affordableValue),
  )}`;
}

function corpScoredAgendaIceSubtypeIsBreakable(
  input: AiDecisionInput,
  ice: VisibleCard,
  subtypes: readonly string[],
): boolean {
  if (!ice.definitionId) return false;
  const definition = planningCardFactsByDefinitionId(ice.definitionId);
  const subroutines = (definition?.subroutines ?? []).map((subroutine) => ({
    id: subroutine.id,
    type: subroutine.type,
    ...(subroutine.breakTags
      ? { breakTags: subroutine.breakTags.slice() }
      : {}),
  }));
  return (input.playerView.opponent.rig ?? []).some((breaker) => {
    if (!breaker.definitionId || breaker.known === false) return false;
    const quote = visibleBreakerEncounterQuote({
      breakerDefinitionId: breaker.definitionId,
      breakerInstanceId: breaker.instanceId,
      breakerStrength: breaker.strength ?? 0,
      ...(breaker.selectedTargetCardId
        ? { selectedTargetCardId: breaker.selectedTargetCardId }
        : {}),
      ...(breaker.selectedSubtype
        ? { selectedSubtype: breaker.selectedSubtype }
        : {}),
      ...(breaker.randomRunStrengthState
        ? { randomRunStrengthState: breaker.randomRunStrengthState }
        : {}),
      iceDefinitionId: ice.definitionId!,
      iceGeometry: ice.effectiveRunQuote?.iceGeometry,
      iceInstanceId: ice.instanceId,
      iceSubtypes: subtypes,
      subroutines,
    });
    return quote?.coverageStatus === "full";
  });
}

type DefenseNeed = Readonly<{ numerator: number; denominator: number }>;

export function compareDefenseNeed(
  left: DefenseNeed,
  right: DefenseNeed,
): number {
  const delta =
    BigInt(left.numerator) * BigInt(right.denominator) -
    BigInt(right.numerator) * BigInt(left.denominator);
  return delta < 0n ? -1 : delta > 0n ? 1 : 0;
}

export function currentScoredAgendaServerDefenseNeeds(
  input: AiDecisionInput,
  sourceAgendaId: string,
  serverIds: readonly string[],
): ReadonlyMap<string, DefenseNeed> {
  const needs = new Map<string, DefenseNeed>();
  for (const id of serverIds) {
    if (id === "hq" || id === "rd") {
      // The exact loss of a central without any reachable agenda points is
      // zero even if a public ability leaves its access path unquoted.
      if (readCorpCentralAgendaExposure(input, id)?.maximumPoints === 0) {
        needs.set(id, { numerator: 0, denominator: 1 });
        continue;
      }
      const loss = readCorpCentralDefenseAgendaLoss(input, id);
      if (!loss)
        missingDefenseNeed(
          input,
          "current central access, inventory or visible run-path facts for " +
            id,
        );
      needs.set(id, loss);
      continue;
    }
    const server = input.playerView.servers.find(
      (candidate) => candidate.id === id,
    );
    if (!server) missingDefenseNeed(input, "current target server identity");
    const cards =
      id === "archives" ? input.playerView.own.heapOrArchives : server.root;
    let agendaPoints = 0;
    for (const card of cards) {
      if (card.instanceId === sourceAgendaId || card.type !== "agenda")
        continue;
      const points = card.agendaPoints;
      if (
        !card.known ||
        !Number.isSafeInteger(points) ||
        (points ?? -1) < 0 ||
        !Number.isSafeInteger(agendaPoints + points!)
      ) {
        missingDefenseNeed(input, "exact remaining own agenda-point exposure");
      }
      agendaPoints += points!;
    }
    if (agendaPoints === 0) {
      needs.set(id, { numerator: 0, denominator: 1 });
      continue;
    }
    if (!input.playerView.opponent.rig)
      missingDefenseNeed(input, "the current public Runner rig");
    const assessment = assessCorpScoreProtection({
      serverIce: server.ice,
      serverRoot:
        id === "archives"
          ? []
          : server.root.filter((card) => card.instanceId !== sourceAgendaId),
      runnerRig: input.playerView.opponent.rig!,
      runnerCredits: input.playerView.opponent.credits,
      runnerDeckCount: input.playerView.opponent.deckCount,
      ...(input.playerView.opponent.memoryUsed !== undefined
        ? { runnerMemoryUsed: input.playerView.opponent.memoryUsed }
        : {}),
      ...(input.playerView.opponent.memoryLimit !== undefined
        ? { runnerMemoryLimit: input.playerView.opponent.memoryLimit }
        : {}),
      maximumRunnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
    });
    if (assessment.knowledge !== "known") {
      missingDefenseNeed(
        input,
        "current visible remote access assessment: " + assessment.unknownReason,
      );
    }
    const probability = assessment.runnerAccessSuccessProbability;
    const numerator = agendaPoints * probability.numerator;
    if (!Number.isSafeInteger(numerator))
      missingDefenseNeed(input, "safely representable expected agenda loss");
    needs.set(id, { numerator, denominator: probability.denominator });
  }
  return needs;
}

function missingDefenseNeed(input: AiDecisionInput, cause: string): never {
  throw new PlanResolutionFailure("missing_plan_module_coverage", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((action) => action.type),
    owner: "plan_module",
    removalCondition:
      "The Defense-owned scored free-rez allocation requires " + cause + ".",
  });
}
