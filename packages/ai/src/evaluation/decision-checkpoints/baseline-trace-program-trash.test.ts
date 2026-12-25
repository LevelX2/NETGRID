import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import type { TraceRulesProfile } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  fortFixture,
  encounter,
  apply,
  offered,
} from "../../../../../tests/maintenance-window/fort-strength-relay/fixture";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { selectedCorpProgramTrashChoiceOptionIds } from "../../runtime/corp-program-trash-choice";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
function native(profile: TraceRulesProfile = "modern_open") {
  const f = fortFixture([631, 227], 458);
  f.state.traceRulesProfile = profile;
  let state = encounter(f);
  state = apply(
    state,
    offered(state, "runner", (action) => action.type === "continue_run"),
  );
  for (const side of ["corp", "runner"] as const) {
    const action = offered(
      state,
      side,
      (action) => action.type === "resolve_choice",
    );
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [side === "corp" ? "bid_1" : "bid_0"],
      },
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
  }
  return { state, input: nativeInput(state, "corp") };
}
afterEach(resetResidentPlanPortfolioMemory);
it.each(["classic_blind", "modern_open"] as const)(
  "resolves the native completed-run program-trash Trace %s in Defense",
  (profile) => {
    const { state, input } = native(profile);
    expect(input.playerView.run).toBeUndefined();
    expect(input.playerView.trace?.phase).toBe("trace_success_program_trash");
    const nativeChoice = state.pendingChoice!;
    const nativeTargets = new Map(
      nativeChoice.options.map((option) => {
        if (typeof option.value !== "string" ||
            !state.runner.rig.programs.includes(option.value))
          throw Error("Expected native installed program target");
        const ref = state.cardInstances[option.value]?.publicInstallation;
        if (!ref) throw Error("Missing public installation reference");
        expect(option.id).toBe(`card_${option.value}`);
        return [option.id, { id: option.value, ref }] as const;
      }),
    );
    expect(nativeTargets.size).toBe(2);
    expect(new Set([...nativeTargets.values()].map(({ ref }) => ref)).size).toBe(2);
    const ownOffers = getLegalActions(state, "corp");
    expect(
      input.legalActions.map(
        ({ actionId, expiresAtStateVersion, choiceRequirements }) => ({
          actionId,
          expiresAtStateVersion,
          choiceRequirements,
        }),
      ),
    ).toEqual(
      ownOffers.map(
        ({ actionId, expiresAtStateVersion, choiceRequirements }) => ({
          actionId,
          expiresAtStateVersion,
          choiceRequirements: choiceRequirements?.map((requirement) => ({
            ...requirement,
            optionIds: requirement.optionIds.map((id) => {
              const target = nativeTargets.get(id);
              if (!target) throw Error("Missing bound native option");
              return `card_${target.ref}`;
            }),
          })),
        }),
      ),
    );
    for (const { id } of nativeTargets.values())
      expect(JSON.stringify({view: input.playerView, offers: input.legalActions})).not.toContain(`"${id}"`);
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    expect(decision.actionId).toBe(currentOffer(input, "resolve_choice").actionId);
    const pf = decision.decisionDebug!.planFirstDecision!;
    expect(pf.lane).toBe("plan");
    expect(pf.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(pf.selectedStep?.planInstanceId).toBe(pf.leafExecutorInstanceId);
    expect(pf.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: pf.leafExecutorInstanceId,
    });
    const selectedOptionIds = decision.selectedChoices!.selectedOptionIds;
    if (
      !Array.isArray(selectedOptionIds) ||
      selectedOptionIds.length !== 1 ||
      typeof selectedOptionIds[0] !== "string"
    )
      throw Error("Exactly one bound program target required");
    const selectedOption = input.playerView.pendingChoice!.options.find(
      (o) => o.id === selectedOptionIds[0],
    );
    if (!selectedOption) throw Error("Missing selected public target");
    const mapped = [...nativeTargets.values()].filter(
      ({ ref }) => ref === selectedOption.value,
    );
    expect(mapped).toHaveLength(1);
    const target = mapped[0]!.id;
    expect(selectedOption.id).toBe(`card_${mapped[0]!.ref}`);
    const run = () => {
      const result = applyAction(structuredClone(state), {
        matchId: state.matchId,
        side: "corp",
        actionId: decision.actionId!,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: decision.selectedChoices!,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw Error("Native trace continuation rejected");
      expect(result.state.run).toBeUndefined();
      expect(result.state.trace).toBeUndefined();
      expect(result.state.pendingChoice).toBeUndefined();
      expect(result.state.runner.heap).toContain(target);
      expect(result.state.runner.rig.programs).not.toContain(target);
      const replay = replayEvents(
        state,
        result.state.eventLog.slice(state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashGameState(replay.state)).toBe(hashGameState(result.state));
      return hashGameState(result.state);
    };
    expect(run()).toBe(run());
  },
);

it.each([
  "missing_trace",
  "trace_phase",
  "trace_id",
  "trace_source",
  "trace_definition",
  "choice_origin",
  "source_quote",
  "subroutine",
  "choice_state",
  "action_state",
  "option_binding",
])("rejects corrupted native Trace facts: %s", (kind) => {
  const { input } = native();
  const trace = input.playerView.trace!;
  const choice = input.playerView.pendingChoice!;
  const source = input.playerView.servers
    .flatMap((s) => s.ice)
    .find((c) => c.instanceId === trace.sourceCardInstanceId)!;
  if (kind === "missing_trace") delete input.playerView.trace;
  if (kind === "trace_phase") trace.phase = "runner_bid";
  if (kind === "trace_id") trace.traceId++;
  if (kind === "trace_source") trace.sourceCardInstanceId += "_wrong";
  if (kind === "trace_definition")
    trace.sourceDefinitionId = syntheticCardDefinitionId("wrong-trace-source");
  if (kind === "choice_origin")
    choice.source = choice.source.replace(/:trace_success$/, ":encounter");
  if (kind === "source_quote") delete source.effectiveRunQuote;
  if (kind === "subroutine")
    source.effectiveRunQuote!.subroutines[0]!.id += "_wrong";
  if (kind === "choice_state") choice.stateVersion--;
  if (kind === "action_state") input.legalActions[0]!.expiresAtStateVersion--;
  if (kind === "option_binding")
    input.legalActions[0]!.choiceRequirements![0]!.optionIds[0] = "card_wrong";
  expect(() => chooseAiAction(input)).toThrow(PlanResolutionFailure);
});
it.each(["executor", "state", "origin", "target"])(
  "rejects a damaged bound program-trash resolution: %s",
  (kind) => {
    const { input } = native();
    const decision = chooseAiAction(input);
    const portfolio = structuredClone(residentPlanPortfolioSnapshot(input)!);
    const executor = portfolio.instances.find(
      (i) => i.instanceId === portfolio.executorInstanceId,
    )!;
    const state = executor.moduleState as {
      signals: CorpGenericDefenseSignal[];
    };
    const resolution = state.signals.find(
      (s) => s.choiceResolution?.kind === "program_trash",
    )!.choiceResolution!;
    if (resolution.kind !== "program_trash")
      throw Error("Defense program target required");
    if (kind === "executor") portfolio.executorInstanceId = "missing_executor";
    if (kind === "state") resolution.sourceStateVersion--;
    if (kind === "origin") resolution.origin = { kind: "encounter", runId: 92 };
    if (kind === "target") resolution.targetCardInstanceId = "missing_program";
    const choice = input.playerView.pendingChoice!;
    expect(() =>
      selectedCorpProgramTrashChoiceOptionIds(
        input,
        input.legalActions[0]!,
        choice,
        choice.options,
        portfolio,
      ),
    ).toThrow(PlanResolutionFailure);
    expect(decision.selectedChoices!.selectedOptionIds).toHaveLength(1);
  },
);
it("payload resolution preserves the owner-selected program without reranking", () => {
  const { input } = native();
  const decision = chooseAiAction(input);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const choice = input.playerView.pendingChoice!;
  input.playerView.opponent.rig!.forEach((card) => {
    card.counters = { power: 999 };
  });
  expect(
    selectedCorpProgramTrashChoiceOptionIds(
      input,
      input.legalActions[0]!,
      choice,
      choice.options,
      portfolio,
    ),
  ).toEqual(decision.selectedChoices!.selectedOptionIds);
});
