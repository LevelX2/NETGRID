import { beatsHeldDraw } from "./corp-hand-outlook";
import type { AiDecisionInputWithDeckCapabilities } from "../runtime/ai-decision-input-types";
import {
  isMaterialCentralInstall,
  isMaterialHqFunding,
  isAgendaTransferLayer,
  isOpeningAgendaFort,
  isFortReuse,
} from "../plans/corp-strategic-offers";
import type { DrawComparison } from "./corp-draw-comparison";
import { provesRdPriorityChange } from "./corp-rd-priority-receipt";
import type { CorpRankingProbe } from "../runtime/corp-ranking-probe";
import type { CorpStrategyProbe } from "../plans/corp-strategy-probe";
import {
  beginCorpObservation,
  type CorpDecisionObservation,
  observedCorpProbe,
} from "../plans/corp-decision-observation";
import type { CorpDeckPreparation } from "./corp-deck-preparation";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import type { CorpPositionFeatures } from "./corp-position-features";
import type { CorpStudyBatch } from "./corp-agenda-recorder";
import type { AiSimulationSummary } from "./ai-simulation-summary";
import { traceAllocationOrders } from "./corp-allocation-audit";
import { observeAllocationValues } from "./corp-allocation-shadow";
import type { CorpProtectionOrderTrial } from "../plans/corp-protection-order";
import { corpAllocationRequests } from "./corp-allocation-requests";
import { corpPlanOffers } from "./corp-plan-offers";
import { traceCorpCreditUses } from "./corp-credit-uses";
import { corpOfferDeck, type CorpReviewedDeckAdvice } from "./corp-offer-deck";
import {
  inspectIceCompetition,
  requireCorpDomain,
} from "./corp-ice-competition";

type Input = AiDecisionInputWithDeckCapabilities;
type Ranking = NonNullable<CorpRankingProbe["before"]>;

import {
  readCorpIntent,
  handSupply,
  corpStrategyContext,
} from "../plans/corp-strategy-context";
export { readCorpIntent };

type Frame = {
  index: number;
  before: Ranking;
  intent: ReturnType<typeof readCorpIntent>;
  features: CorpPositionFeatures;
  hand: ReturnType<typeof handSupply>;
  probe: CorpStrategyProbe;
  observation?: CorpDecisionObservation;
  // A privileged post-action observation only. Never feed into the probe.
  iceInstall?: {
    source: string;
    action: string;
    version: number;
    installed: string | null;
    created?: string;
    draw: {
      version: number;
      step: string;
      action: string;
      target: string;
    } | null;
  };
};

// Freeze only current Corp information before discovery, independently of
// the later record of selection and execution.
export function createCorpOrderTrial(
  input: Input,
  before: Ranking,
  features: CorpPositionFeatures,
  preparation: CorpDeckPreparation,
  mode: CorpProtectionOrderTrial["mode"],
): CorpProtectionOrderTrial {
  if (
    input.ownDeckSnapshot?.deckHash !== preparation.binding.deckHash ||
    features.turnSerial !== input.playerView.turnSerial
  )
    throw Error("corp_order:deck_or_turn");
  const frame = {
    before,
    index: input.actionNumber,
    intent: readCorpIntent(input, before),
    hand: handSupply(input, preparation),
    features,
  };
  return {
    index: frame.index,
    decisionId: input.decisionId,
    version: before.stateVersion,
    mode,
    assess(allocation) {
      return corpAllocationRequests({
        ...frame,
        domain: { resources: { allocation } },
      }).map((request) => ({
        ...request,
        values: observeAllocationValues(request.input).proposed,
      }));
    },
  };
}

function changes(previous: Frame | undefined, current: Frame) {
  if (!previous) return ["first_main"];
  const f = current.features,
    p = previous.features,
    reasons: string[] = [];
  if (previous.features.turnSerial !== f.turnSerial) reasons.push("new_turn");
  if (previous.intent.active !== current.intent.active)
    reasons.push("active_direction");
  if (previous.before.leader !== current.before.leader) reasons.push("ranking");
  reasons.push(...pressureChanges(p, f));
  if (
    p.visibleBreakers !== f.visibleBreakers ||
    p.visibleRigCards !== f.visibleRigCards ||
    p.runnerInstalls !== f.runnerInstalls
  )
    reasons.push("visible_rig");
  if (p.runnerPoints !== f.runnerPoints || p.corpPoints !== f.corpPoints)
    reasons.push("score");
  if (p.runnerCredits !== f.runnerCredits) reasons.push("runner_credits");
  if (
    p.corpCredits !== f.corpCredits ||
    p.installRezOnlyCredits !== f.installRezOnlyCredits
  )
    reasons.push("corp_credits");
  if (
    previous.probe.central &&
    current.probe.central &&
    previous.probe.central.target !== current.probe.central.target
  )
    reasons.push("central_target");
  const projectKeys = (f: Frame) =>
    f.probe.final?.map((p) => [p.project, p.phase, p.feasible]);
  if (
    previous.probe.final &&
    current.probe.final &&
    JSON.stringify(projectKeys(previous)) !==
      JSON.stringify(projectKeys(current))
  )
    reasons.push("project_changed");
  if (JSON.stringify(previous.hand) !== JSON.stringify(current.hand))
    reasons.push("hand_supply");
  if (previous.intent.reserve.satisfied !== current.intent.reserve.satisfied)
    reasons.push("reserve");
  if (
    p.ice !== f.ice ||
    p.rezzedIce !== f.rezzedIce ||
    p.remoteForts !== f.remoteForts ||
    p.installedAgendas !== f.installedAgendas
  )
    reasons.push("board");
  return reasons;
}

export function pressureChanges(
  p: CorpPositionFeatures,
  f: CorpPositionFeatures,
) {
  const changes: string[] = [];
  if (
    p.centralPressureEvents !== f.centralPressureEvents ||
    p.remotePressureEvents !== f.remotePressureEvents
  )
    changes.push("observed_pressure");
  if (
    p.hqPressure !== f.hqPressure ||
    p.rdPressure !== f.rdPressure ||
    p.remotePressure !== f.remotePressure
  )
    changes.push("pressure_estimate");
  return changes;
}

function completeFrame(
  frame: Frame,
  previous: Frame | undefined,
  study: CorpStudyBatch,
  i: number,
) {
  const { index, before, intent, features, hand, probe } = frame;
  const window = study.agendaWindows[i];
  if (
    !window ||
    window.actionIndex !== index ||
    before.stateVersion !== window.stateVersion ||
    features.turnSerial !== window.turnSerial
  )
    throw Error("corp_strategy:unconfirmed_window");
  const causes = changes(previous, frame);
  const base = {
    index,
    before,
    intent,
    features,
    hand,
    changes: causes,
    ...(frame.observation ? { observation: frame.observation } : {}),
    ...(frame.iceInstall ? { iceInstall: frame.iceInstall } : {}),
  };
  if (window.resolution.kind === "engine_window")
    return {
      ...base,
      kind: "engine_window" as const,
      domain: null,
      planOffers: null,
      allocationRequests: [],
      comparison: null,
    };
  const domain = requireCorpDomain(probe);
  const allocationRequests = corpAllocationRequests({ ...base, domain });
  const comparison = inspectIceCompetition(domain, window);
  const kind =
    window.selection !== "direct"
      ? "randomized"
      : window.actionType === "end_turn"
        ? "turn_end"
        : window.resolution.continuation || window.retained
          ? "committed"
          : ["P0", "P1", "P2", "P3"].includes(comparison.winner.priority)
            ? "priority"
            : "plan";
  const sequence = domain.search.sequence;
  if (sequence) {
    const winner = comparison.winner;
    if (
      sequence.prior.index + 1 !== index ||
      sequence.prior.version + 1 !== before.stateVersion ||
      sequence.action !== window.resolution.actionId ||
      (window.selection === "direct" && sequence.action !== window.actionId) ||
      sequence.selected !== winner.candidate ||
      window.resolution.stepId !== winner.step ||
      window.resolution.planId !== winner.plan ||
      (sequence.reason === "keep_protected_window" &&
        (kind !== "plan" ||
          winner.rootPlan !== sequence.prior.root ||
          winner.rootKey !== sequence.prior.project ||
          winner.module !== "corp.score_agenda"))
    )
      throw Error("corp_project:sequence_execution");
  }
  const choice = domain.search.strategicChoice;
  if (choice) {
    const link = choice.bindings[choice.selected],
      winner = comparison.winner;
    const changed = choice.selected !== choice.reference;
    const central =
      choice.centralDefense &&
      kind === "priority" &&
      winner.priority === "P3" &&
      winner.module === "corp.defend_servers" &&
      choice.competition &&
      choice.options.length >= 2 &&
      choice.bindings.every((b) => b.priority === "P3") &&
      choice.options.every(isMaterialCentralInstall);
    const transfer =
      choice.hqTransfer &&
      window.selection === "direct" &&
      winner.module ===
        (isFortReuse(choice.options[choice.selected]!)
          ? "corp.score_agenda"
          : "corp.defend_servers") &&
      winner.priority === link?.priority &&
      choice.competition &&
      choice.options[choice.reference]?.site === "hq" &&
      choice.options.every(
        (o, i) =>
          (choice.bindings[i]?.priority === "P3" &&
            (isMaterialCentralInstall(o) ||
              (i === choice.reference && isMaterialHqFunding(o)))) ||
          (choice.bindings[i]?.priority === "P4" && isAgendaTransferLayer(o)) ||
          (["P5", "P6"].includes(choice.bindings[i]!.priority) &&
            isOpeningAgendaFort(o)) ||
          (["P3", "P4"].includes(choice.bindings[i]!.priority) &&
            isFortReuse(o)),
      ) &&
      (!(
        isAgendaTransferLayer(choice.options[choice.selected]!) ||
        isFortReuse(choice.options[choice.selected]!)
      ) ||
        choice.competition.rows?.find((r) => r.index === choice.selected)
          ?.hqTransfer === "secured");
    const race =
      changed &&
      provesRdPriorityChange(choice) &&
      winner.priority === link?.priority &&
      winner.module ===
        (choice.protectedFortPrices?.followUp
          ? "corp.score_agenda"
          : "corp.defend_servers");
    // A soft continuation and a free defense choice both retain their
    // real execution class even after a new independent comparison.
    const reviewed =
      choice.independentComparison &&
      !choice.block &&
      !!choice.competition &&
      (kind === "priority" || kind === "committed") &&
      window.selection === "direct" &&
      link?.priority === winner.priority &&
      choice.actionReviews?.some(
        (row) =>
          row.action === window.actionId && row.slots.includes(choice.selected),
      );
    const comparable = choice.hqTransfer
      ? transfer
      : kind === "plan" || central || race || reviewed;
    if (
      !link ||
      choice.index !== index ||
      choice.version !== before.stateVersion ||
      (changed &&
        ((choice.block && !race) ||
          !comparable ||
          (!race &&
            !choice.values &&
            choice.competition?.reason !== "change" &&
            !(
              choice.competition?.reason === "conditional_draw" &&
              (("drawOrder" in choice.competition &&
                choice.competition.drawOrder?.preferred &&
                choice.competition.drawOrder.draw === choice.selected &&
                window.actionType === "draw_card") ||
                ("drawReview" in choice.competition &&
                  choice.competition.drawReview?.preferred === choice.selected &&
                  choice.competition.drawReview.draws.some(
                    (d) =>
                      d.index === choice.selected && d.action === window.actionId,
                  ) &&
                  (window.actionType === "draw_card" ||
                    window.actionType === "play_operation")))
            )) ||
          window.selection !== "direct")) ||
      (choice.values && !comparable) ||
      (choice.competition?.reason === "change" &&
        (!changed ||
          choice.competition.leaders.length !== 1 ||
          choice.competition.leaders[0] !== choice.selected ||
          !choice.competition.rows?.some((r) => r.index === choice.selected) ||
          (!choice.competition.rows.some((r) => r.index === choice.reference) &&
            !("drawReview" in choice.competition &&
              beatsHeldDraw(
                choice.competition.drawReview,
                choice.reference,
                choice.competition.leaders,
                choice.competition.rows,
              ))))) ||
      (comparable &&
        (link.candidate !== winner.candidate ||
          link.root !== winner.rootPlan ||
          link.plan !== window.resolution.planId ||
          winner.step !== window.resolution.stepId ||
          link.need !== winner.need ||
          link.action !== window.actionId))
    )
      throw Error("corp_strategy:execution");
  }
  const trial = domain.search.projectTrial;
  if (trial) {
    const link = trial.selected === "finance" ? trial.finance : trial.install;
    const winner = comparison.winner;
    if (
      kind !== "plan" ||
      trial.index !== index ||
      trial.version !== before.stateVersion ||
      link.action !== window.actionId ||
      link.candidate !== winner.candidate ||
      link.root !== winner.rootPlan ||
      link.need !== winner.need ||
      window.resolution.stepId !== winner.step ||
      window.resolution.planId !== winner.plan
    )
      throw Error("corp_project:execution");
  }
  const planOffers = corpPlanOffers(domain, before.stateVersion, index);
  return { ...base, kind, domain, planOffers, allocationRequests, comparison };
}

type Transition = {
  index: number;
  stateVersion: number;
  previous: string | null;
  active: string;
  trigger: Ranking["trigger"];
  status: ReturnType<typeof readCorpIntent>["transition"];
  reason: string;
};

// Keep subsequent observations separate from facts available at decision
// time. A new search or a different plan name alone cannot prove completion.
function followBindings(
  windows: ReturnType<typeof completeFrame>[],
  study: CorpStudyBatch,
) {
  const links: { from: number; to: number; event: string }[] = [];
  const last = new Map<string, number>();
  const firstPlans: number[] = [];
  let firstTurn: number | undefined;
  for (const [i, w] of windows.entries()) {
    const resolution = study.agendaWindows[i]!.resolution;
    if (!w.domain || resolution.kind !== "plan") continue;
    const { previous, current, predecessor } = w.domain.binding;
    const from = previous === null ? undefined : last.get(previous);
    if (previous !== null && from !== undefined) {
      links.push({
        from,
        to: w.index,
        event:
          resolution.replan ??
          (current === previous
            ? "continued"
            : predecessor === previous
              ? "successor"
              : "replaced"),
      });
      last.delete(previous);
    }
    last.set(current, w.index);
    if (w.kind === "plan" && w.features.turnSerial !== firstTurn) {
      firstPlans.push(w.index);
      firstTurn = w.features.turnSerial;
    }
  }
  return { firstPlans, links };
}

export function createCorpStrategyRecorder(
  preparation: CorpDeckPreparation,
  advice?: CorpReviewedDeckAdvice,
  experiment?: import("../plans/corp-strategy-choice").CorpStrategyExperiment,
  details?: "reference" | "plan_competition",
) {
  const offerDeck = corpOfferDeck(preparation, advice);
  const drawComparisons: DrawComparison[] | undefined =
    experiment?.mode === "evaluate" &&
    experiment.drawFunding &&
    experiment.explainDecisions
      ? []
      : undefined;
  const frames: Frame[] = [],
    transitions: Transition[] = [];
  let closed = false;
  return {
    recordIce(index: number, receipt: NonNullable<Frame["iceInstall"]>) {
      const frame = frames.at(-1);
      if (frame?.index !== index || !frame.observation || frame.iceInstall)
        throw Error("corp_strategy:ice_observation");
      frame.iceInstall = receipt;
    },
    recordDrawComparison: drawComparisons
      ? (row: DrawComparison) => {
          drawComparisons.push(row);
        }
      : undefined,
    beforeChoice(
      input: Input,
      ranking: CorpRankingProbe,
      measurement?: { probe: CorpAgendaProbe; features: CorpPositionFeatures },
      competition?: ReturnType<
        typeof import("./corp-plan-competition").preparePlanCompetition
      >,
    ) {
      if (
        closed ||
        !ranking.before ||
        input.ownDeckSnapshot?.deckHash !== preparation.binding.deckHash
      )
        throw Error("corp_strategy:invalid_observation");
      const before = ranking.before,
        index = input.actionNumber;
      const intent = readCorpIntent(input, before);
      // A reaction may change the next turn's starting intent. Never turn
      // a choice/rez into a separate strategic training example.
      if (!measurement) {
        if (before.trigger || before.previous?.strategy !== intent.active)
          transitions.push({
            index,
            stateVersion: before.stateVersion,
            previous: before.previous?.strategy ?? null,
            active: intent.active,
            trigger: before.trigger,
            status: intent.transition,
            reason: intent.reason,
          });
        return;
      }
      if (measurement.probe.strategy || (frames.at(-1)?.index ?? -1) >= index)
        throw Error("corp_strategy:duplicate_observation");
      const observation =
        details ||
        ((experiment?.mode === "evaluate" || experiment?.mode === "observe") &&
          experiment.explainDecisions)
          ? beginCorpObservation(input)
          : undefined;
      if (observation && details) {
        if (details === "plan_competition" && !competition) {
          observation.procedure = "ice_destination";
          measurement.probe.iceObservation = observation;
        } else {
          observation.procedure = details;
        }
      }
      const probe = observation ? observedCorpProbe(observation) : {};
      measurement.probe.strategy = probe;
      const hand = handSupply(input, preparation);
      frames.push({
        before,
        intent,
        index,
        features: measurement.features,
        hand,
        probe,
        ...(observation ? { observation } : {}),
      });
      // A reference request describes the ordinary winner without a scorer.
      // An ICE trial must never acquire a second portfolio comparison.
      if (experiment || competition || details === "reference") {
        return {
          ...corpStrategyContext(
            input,
            preparation,
            offerDeck,
            measurement.features,
            hand,
            intent,
          ),
          ...(observation ? { observation } : {}),
          ...competition,
          ...(experiment?.scope ? { scope: experiment.scope } : {}),
          ...(experiment?.mode === "opening" && experiment.actionIndex === index
            ? {
                protectionTrial: {
                  mode: "opening" as const,
                  index,
                  decisionId: input.decisionId,
                  version: before.stateVersion,
                  evaluate: experiment.evaluateOpening,
                  assess(allocation) {
                    return corpAllocationRequests({
                      before,
                      intent,
                      index,
                      features: measurement.features,
                      hand,
                      domain: { resources: { allocation } },
                    }).map((q) => ({ ...q, values: null }));
                  },
                },
              }
            : {}),
          ...(experiment?.mode === "protection" &&
          experiment.actionIndex === index
            ? {
                protectionTrial: {
                  index,
                  decisionId: input.decisionId,
                  version: before.stateVersion,
                  evaluate: experiment.evaluateProtection,
                },
              }
            : {}),
          ...(experiment?.mode === "evaluate" &&
          (experiment.actionIndex === undefined ||
            experiment.actionIndex === index)
            ? { evaluate: experiment.evaluate }
            : {}),
        } satisfies import("../plans/corp-strategy-choice").CorpStrategyRequest;
      }
    },
    finish(
      summary: AiSimulationSummary,
      study: CorpStudyBatch,
      reviews?: readonly import("../plans/corp-position-plan").CorpPlanReview[],
      iceDestinations?: readonly import("./corp-ice-destination-trace").IceDestinationRecord[],
      planExecutions?: readonly import("./corp-plan-competition").PlanExecution[],
    ) {
      if (
        closed ||
        study.source.corpDeckHash !== preparation.binding.deckHash ||
        study.finalStateHash !== summary.finalStateHash ||
        study.source.formatId !== preparation.binding.format ||
        study.source.formatRevision !== preparation.binding.formatRevision ||
        study.source.rulesRevision !== preparation.binding.rulesVersion
      )
        throw Error("corp_strategy:study_binding");
      closed = true;
      const main = summary.actionSequence.flatMap((a, i) =>
        a.side === "corp" &&
        a.timingPoint === "corp_action.main" &&
        a.actionType !== "resolve_choice"
          ? [i]
          : [],
      );
      if (
        main.length !== frames.length ||
        main.length !== study.agendaWindows.length ||
        frames.some(
          (f, i) =>
            f.index !== main[i] ||
            summary.actionSequence[f.index]?.stateHashAfter !==
              study.agendaWindows[i]?.stateHashAfter,
        ) ||
        transitions.some(
          (t) =>
            summary.actionSequence[t.index]?.side !== "corp" ||
            summary.actionSequence[t.index]?.stateVersionBefore !==
              t.stateVersion,
        )
      )
        throw Error("corp_strategy:incomplete_sequence");
      const windows = frames.map((frame, i) =>
        completeFrame(frame, frames[i - 1], study, i),
      );
      if (details) {
        for (const w of windows) {
          if (!w.domain) continue;
          const procedure = w.observation?.procedure;
          if (procedure === "ice_priority") {
            if (
              !w.observation?.icePriority ||
              w.domain.search.strategicChoice ||
              w.domain.band.decision?.iceDestination ||
              w.features.clicks !== 2
            )
              throw Error("corp_strategy:ice_priority");
          } else if (procedure === "ice_destination") {
            if (
              w.domain.search.strategicChoice ||
              w.features.clicks !== 2 ||
              !w.domain.band.decision?.iceDestination ||
              !iceDestinations?.some(
                (d) =>
                  d.index === w.index && d.version === w.before.stateVersion,
              )
            )
              throw Error("corp_strategy:missing_ice_destination");
          } else if (!w.domain.search.strategicChoice)
            throw Error("corp_strategy:missing_comparison");
        }
      }
      if (experiment) {
        if (experiment.mode === "protection" || experiment.mode === "opening") {
          const idx = windows.findIndex(
            (w) => w.index === experiment.actionIndex,
          );
          const frame = windows[idx]?.domain,
            decision = frame?.band.decision;
          const values = decision?.taskValues;
          const opening = experiment.mode === "opening";
          if (
            !decision ||
            !values ||
            decision.reason !==
              (opening ? "opening_choice" : "ordinary_reference")
          )
            throw Error("corp_protection:unavailable_task");
          const executed = study.agendaWindows[idx]?.actionId;
          const choice = frame.search.strategicChoice;
          if (
            !executed ||
            windows[idx]?.kind !==
              (opening && values.central > values.score
                ? "priority"
                : "plan") ||
            !choice ||
            choice.options[choice.selected]?.provider !== "defense" ||
            choice.bindings[choice.selected]?.action !== executed ||
            (values.central > values.score
              ? decision.kind !== "generic" ||
                !decision.actions.includes(executed) ||
                executed === decision.scoreAction
              : decision.kind !== "score" || executed !== decision.scoreAction)
          )
            throw Error("corp_protection:unconfirmed_task");
        }
        for (const w of windows)
          if (w.domain && !w.domain.search.strategicChoice)
            throw Error("corp_strategy:missing_comparison");
        if (
          experiment.mode === "evaluate" &&
          experiment.actionIndex !== undefined &&
          !windows.find((w) => w.index === experiment.actionIndex)?.domain
            ?.search.strategicChoice?.values
        )
          throw Error("corp_strategy:unavailable_choice");
        if (
          experiment.mode === "evaluate" &&
          experiment.measuredAt !== undefined &&
          !windows.find((w) => w.index === experiment.measuredAt)?.domain
            ?.search.strategicChoice?.measuredTrial
        )
          throw Error("corp_measured:unavailable_choice");
        if (
          experiment.mode === "evaluate" &&
          experiment.endingsAt !== undefined &&
          !windows.find((w) => w.index === experiment.endingsAt)?.domain?.search
            .strategicChoice?.paths?.measured
        )
          throw Error("corp_endings:unavailable_choice");
        if (
          experiment.mode === "evaluate" &&
          experiment.agendaAfterIceAt !== undefined &&
          !windows.find((w) => w.index === experiment.agendaAfterIceAt)?.domain
            ?.search.strategicChoice?.agendaAfterIce?.length
        )
          throw Error("corp_agenda_followup:unavailable_choice");
      }
      return {
        schema: "corp-strategy-v8" as const,
        ...(drawComparisons ? { drawComparisons } : {}),
        ...(iceDestinations ? { iceDestinations } : {}),
        ...(planExecutions ? { planExecutions } : {}),
        ...(reviews ? { positionReviews: structuredClone(reviews) } : {}),
        allocations: traceAllocationOrders(windows, study.agendaWindows),
        offerDeck,
        preparation,
        study,
        windows,
        transitions,
        creditUses: traceCorpCreditUses(windows, study.agendaWindows),
        ...followBindings(windows, study),
      };
    },
  };
}
export type CorpStrategyBatch = ReturnType<
  ReturnType<typeof createCorpStrategyRecorder>["finish"]
>;
