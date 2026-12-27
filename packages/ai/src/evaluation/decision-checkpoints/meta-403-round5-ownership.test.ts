import { expectedRunExecutor } from "../../test-fixtures/expected-plan-id.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const deckoutJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-deckout-maturity-d427.json",
    import.meta.url,
  ),
);
const deckoutContinuationJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-deckout-maturity-d428.json",
    import.meta.url,
  ),
);
const discardJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-discard-search-d125.json",
    import.meta.url,
  ),
);
const programJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-probe-program-safety-d32.json",
    import.meta.url,
  ),
);

type Capture = {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};
function choose(json: unknown) {
  const { input, runtime } = structuredClone(json) as Capture;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const result = chooseAiAction(input, { runnerTurnPlannerMode: "cutover" });
  const selected = input.legalActions.find(
    (a) => a.actionId === result.actionId,
  )!;
  expect(selected).toBeDefined();
  expect(selected.expiresAtStateVersion).toBe(input.playerView.stateVersion);
  expect(result.fallbackUsed).toBe(false);
  const plan = result.decisionDebug?.planFirstDecision;
  expect(plan?.selectedStep?.planInstanceId).toBe(
    plan?.selectedPlan?.instanceId,
  );
  return { input, result, selected, plan };
}

describe("meta 403 round 5 exact owner regressions", () => {
  it("keeps certified deckout score routes available under the actual score owner", () => {
    const { plan } = choose(deckoutJson);
    expect(plan?.portfolio).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          moduleId: "corp.score_agenda",
          viability: "ready",
          phase: "install_agenda",
        }),
      ]),
    );
  });

  it("installs a winning agenda on the next real click instead of the one-point agenda", () => {
    const { input, selected, plan } = choose(deckoutContinuationJson);
    expect(selected.type).toBe("install_card");
    const agenda = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === selected.source,
    )!;
    expect(
      agenda.agendaPoints! + input.playerView.own.agendaPoints,
    ).toBeGreaterThanOrEqual(input.playerView.agendaPointsToWin);
    expect(plan?.selectedPlan?.moduleId).toBe("corp.score_agenda");
  });

  it("does not give ordinary score admissions a last-draw survival claim when deck exhaustion is not near", () => {
    const capture = structuredClone(deckoutJson) as unknown as Capture;
    capture.input.playerView.own.stackOrRdCount = 20;
    const { input } = choose(capture);
    const scores = residentPlanPortfolioSnapshot(input)!.instances.filter(p => p.moduleId === "corp.score_agenda");
    expect(scores.length).toBeGreaterThan(0);
    expect(scores.some(p => (p.moduleState as any).signal.lastDrawScoreSurvival === true)).toBe(false);
  });

  it("retains its known breaker search while choosing the exact forced discard", () => {
    const { input, result, selected, plan } = choose(discardJson);
    expect(selected.type).toBe("resolve_choice");
    expect(plan?.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
    expect(result.selectedChoices?.choiceId).toBe(
      input.playerView.pendingChoice?.choiceId,
    );
    const search = input.playerView.own.gripOrHq.find(
      (card) => card.definitionId === 186,
    )!;
    const searchOption = input.playerView.pendingChoice!.options.find(
      (option) => option.value === search.instanceId,
    )!;
    expect(result.selectedChoices?.selectedOptionIds).not.toContain(
      searchOption.id,
    );
    expect(result.selectedChoices?.selectedOptionIds).toHaveLength(1);
    const selectedOptionIds = result.selectedChoices
      ?.selectedOptionIds as string[];
    expect(
      input.playerView.pendingChoice?.options.some(
        (o) => o.id === selectedOptionIds[0],
      ),
    ).toBe(true);
  });

  it("breaks the affordable program-trash subroutine inside the existing run executor", () => {
    const { input, selected, plan } = choose(programJson);
    expect(selected.type).toBe("break_subroutine");
    expect(selected.payload?.subroutineIndex).toBe(0);
    expect(plan?.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(plan?.leafExecutorInstanceId).toBe(
      expectedRunExecutor(input),
    );
  });

  it.each([false, true])(
    "funds the remaining ETR from the current reserve after a paid program-preservation break: %s",
    (paid) => {
      const capture = structuredClone(programJson) as unknown as Capture;
      // Pay the preceding program-preservation break. The newly revealed path
      // needs two credits and no remaining unknown-ICE reserve, even when paid.
      if (paid) capture.input.playerView.own.credits -= 2;
      capture.input.legalActions = capture.input.legalActions.filter(
        (a) =>
          a.type !== "break_subroutine" || a.payload?.subroutineIndex !== 0,
      );
      const continuation = capture.input.legalActions.find(
        (a) => a.type === "continue_run",
      )!;
      continuation.actionId =
        "r5.1";
      continuation.encounterSubroutineIds = ["1"];
      Object.assign(continuation.payload!, {
        unbrokenSubroutineCount: 1,
      });
      capture.input.playerView.legalActions = structuredClone(
        capture.input.legalActions,
      );
      const { selected, plan, result } = choose(capture);
      expect(selected.type).toBe("break_subroutine");
      expect(selected.payload?.subroutineIndex).toBe(1);
      expect(result.evidence).toEqual(
        expect.arrayContaining([
          "plan_action_assessment_evidence:runner_information_boundary_known_path_cost:2",
          "plan_action_assessment_evidence:runner_information_boundary_preserved_run_reserve:0",
          "plan_action_assessment_evidence:runner_information_boundary_known_encounter_fits_run_budget:true",
        ]),
      );
      expect(plan?.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    },
  );

  it("fails visibly if program preservation cannot bind the Engine's remaining subroutines", () => {
    const capture = structuredClone(programJson) as unknown as Capture;
    const continuation = capture.input.legalActions.find(
      (a) => a.type === "continue_run",
    )!;
    delete continuation.encounterSubroutineIds;
    expect(() => choose(capture)).toThrow("missing_action_semantics");
  });
});
