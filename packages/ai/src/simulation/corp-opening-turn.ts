import type {
  CorpDefenseInput,
  CorpDefenseTrial,
} from "../plans/corp-defense-turn-evaluation";
import type { AiSimulationConfig } from "./ai-simulation-config";
import type { AiSimulationSummary } from "./ai-simulation-summary";
import type { CorpStrategyBatch } from "./corp-strategy-recorder";
import type {
  CorpAllocationInput,
  CorpAllocationValues,
} from "../plans/corp-allocation-evaluation";
import type {
  CorpTurnInput,
  CorpTurnTrial,
} from "../plans/corp-turn-evaluation";
import { CorpTurnUnavailable, openingTrace } from "./corp-opening-projection";

export type OpeningTrace = ReturnType<typeof openingTrace>;
type Run = (
  config: AiSimulationConfig,
  trace: OpeningTrace,
) => AiSimulationSummary;
type Choice = "score" | "central";

function same(a: unknown, b: unknown, reason: string) {
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw Error("corp_turn:" + reason);
}

function receipt(
  trace: OpeningTrace,
  batch: CorpStrategyBatch,
  opening: CorpAllocationInput,
) {
  const window = batch.windows[0],
    d = window?.domain?.band.decision;
  if (window?.index !== 3 || !d?.deadline?.agenda || d.actions.length !== 1)
    throw new CorpTurnUnavailable("opening_binding");
  const offer = window.allocationRequests.find(
    (r) =>
      r.binding.project === d.project &&
      r.binding.need === d.need &&
      r.binding.scoreAction === d.scoreAction &&
      r.binding.centralAction === d.actions[0],
  );
  if (!offer) throw Error("corp_turn:missing_offer");
  same(offer.input, opening, "different_offer");
  const { route, binding, defense } = trace.finish(d.deadline.agenda);
  const plans = binding.map(({ action, version }, i) => {
    const w = batch.study.agendaWindows[i];
    if (
      w?.actionIndex !== 3 + i ||
      w.actionId !== action ||
      w.resolution.kind !== "plan" ||
      w.resolution.stateVersion !== version
    )
      throw new CorpTurnUnavailable("step_binding");
    return w.resolution;
  });
  return { route, binding, plans, offer, defense };
}

// Each preview owns an isolated match runtime. Only the opening task is
// varied. Even the second click is selected anew by the normal scheduler.
export function simulateOpeningTurn(
  settings: AiSimulationConfig,
  trial: CorpTurnTrial | CorpDefenseTrial,
  run: Run,
) {
  const {
    corpTurnTrial,
    corpDefenseTrial,
    corpStrategyExperiment,
    corpOrderTrial,
    corpProjectTrial,
    corpScoreTrial,
    corpStudyCapture,
    corpPositionCapture,
    corpStrategyCapture,
    diagnosticAppliedActionCapture,
    testOnlyDecisionCheckpointCapture,
    corpDeckPreparationCapture,
    ...base
  } = settings;
  if (
    Boolean(corpTurnTrial) === Boolean(corpDefenseTrial) ||
    (corpDefenseTrial !== undefined) !== "evaluateDefense" in trial ||
    corpStrategyExperiment ||
    corpOrderTrial ||
    corpProjectTrial ||
    corpScoreTrial ||
    corpStudyCapture ||
    corpPositionCapture ||
    base.aiDecisionRuntimeOptions ||
    (base.maxActions ?? 120) < 7 ||
    typeof ("evaluateDefense" in trial
      ? trial.evaluateDefense
      : trial.evaluate) !== "function" ||
    typeof trial.capture !== "function"
  )
    throw Error("corp_turn:config");
  function project(choice: Choice) {
    const trace = openingTrace(!!corpDefenseTrial);
    let opening: CorpAllocationInput | undefined,
      proof: ReturnType<typeof receipt> | undefined;
    const result = run(
      {
        ...base,
        maxActions: 7,
        corpStrategyExperiment: {
          mode: "opening",
          scope: "tasks",
          actionIndex: 3,
          evaluateOpening(pair) {
            if (opening) throw Error("corp_turn:repeat");
            opening = pair;
            return {
              central: Number(choice === "central"),
              score: Number(choice === "score"),
            };
          },
        },
        corpStrategyCapture(batch) {
          if (!opening) throw new CorpTurnUnavailable("no_pair");
          proof = receipt(trace, batch, opening);
        },
      },
      trace,
    );
    if (
      result.replayOk === false ||
      result.errors.length ||
      result.replayErrors.length ||
      result.actions !== 7 ||
      !proof
    )
      throw Error("corp_turn:preview");
    return proof;
  }
  const score = project("score"),
    central = project("central");
  same(score.offer, central.offer, "different_binding");
  const input: CorpTurnInput = {
    schema: "corp-opening-turn-v1",
    opening: score.offer.input,
    score: score.route,
    central: central.route,
  };
  function runnerWindow(): CorpDefenseInput {
    if (!score.defense || !central.defense)
      throw Error("corp_turn:missing_defense");
    return {
      schema: "corp-opening-defense-v1",
      turn: input,
      score: score.defense,
      central: central.defense,
    };
  }
  const trace = openingTrace(!!corpDefenseTrial);
  let values: CorpAllocationValues | undefined;
  return run(
    {
      ...base,
      ...(diagnosticAppliedActionCapture
        ? { diagnosticAppliedActionCapture }
        : {}),
      ...(testOnlyDecisionCheckpointCapture
        ? { testOnlyDecisionCheckpointCapture }
        : {}),
      ...(corpDeckPreparationCapture ? { corpDeckPreparationCapture } : {}),
      corpStrategyExperiment: {
        mode: "opening",
        scope: "tasks",
        actionIndex: 3,
        evaluateOpening(pair) {
          if (values) throw Error("corp_turn:repeat");
          same(pair, input.opening, "different_pair");
          values = structuredClone(
            "evaluateDefense" in trial
              ? trial.evaluateDefense(structuredClone(runnerWindow()))
              : trial.evaluate(structuredClone(input)),
          );
          return values;
        },
      },
      corpStrategyCapture(batch) {
        if (!values) throw Error("corp_turn:missing_choice");
        const confirmed = values.central > values.score ? "central" : "score";
        same(
          receipt(trace, batch, input.opening),
          confirmed === "central" ? central : score,
          "execution",
        );
        if ("evaluateDefense" in trial)
          trial.capture({ input: runnerWindow(), values, confirmed });
        else trial.capture({ input, values, confirmed });
        corpStrategyCapture?.(batch);
      },
    },
    trace,
  );
}
