import { afterEach, expect, it } from "vitest";
import { chooseCorpAction, chooseRunnerAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { currentEncounterCompleteSubroutineIndexes } from "./current-encounter";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { AiDecisionInput, GameState, Side } from "@netgrid/shared";
import {
  apply,
  encounter,
  openModes,
  prepareNativeRunnerRun,
  offer,
  choose,
} from "../../../../tests/maintenance-window/modal-ice/fixture";

afterEach(resetResidentPlanPortfolioMemory);
function payOption<T extends { id: string }>(options: readonly T[]): T {
  const option = options.find((entry) => entry.id === "pay");
  if (!option) throw Error("missing printed-subroutine pay option");
  return option;
}

function nativeInput(state: GameState, side: Side) {
  const counts = new Map<number, number>();
  for (const instance of Object.values(state.cardInstances).filter(
    (instance) => instance.owner === side,
  ))
    counts.set(
      instance.definitionId,
      (counts.get(instance.definitionId) ?? 0) + 1,
    );
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: `modal-${side}`,
      side,
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
it.each([
  [0, "normal"],
  [1, "maintenance"],
  [3, "maintenance"],
  [4, "normal"],
  [5, "normal"],
] as const)(
  "Iris' actual Defense executor selects %s credits / %s and applies exactly one mode",
  (credits, optionId) => {
    const { state: before, source } = encounter(659, credits);
    const state = openModes(before),
      original = hashState(state),
      input = nativeInput(state, "corp");
    const d = chooseCorpAction(input);
    expect(hashState(state)).toBe(original);
    expect(d.fallbackUsed).toBe(false);
    expect(d.timeoutUsed).toBe(false);
    expect(d.selectedChoices?.selectedOptionIds).toEqual([optionId]);
    const debug = d.decisionDebug!.planFirstDecision!;
    expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(debug.selectedStep?.planInstanceId).toBe(
      debug.selectedPlan?.instanceId,
    );
    expect(debug.route).toMatchObject({
      actionId: d.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: debug.selectedStep!.planInstanceId,
      stepId: debug.selectedStep!.stepId,
    });
    const a = getLegalActions(state, "corp").find(
      (a) => a.actionId === d.actionId,
    )!;
    const after = apply(state, a, d.selectedChoices);
    expect(after.cardInstances[source]!.maintenance === true).toBe(
      optionId === "maintenance",
    );
    expect(after.pendingChoice?.side).toBe("runner");
    expect(payOption(after.pendingChoice!.options).metadata?.creditCost).toBe(
      optionId === "maintenance" ? 4 : 1,
    );
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  },
);
it.each([
  [false, false, "normal"],
  [true, false, "normal"],
  [true, true, "normal"],
] as const)(
  "Argus preserves its repeated tax with automatic success %s and final failure response %s",
  (crash, transmitter, optionId) => {
    const { state: before, source } = encounter(658, 5, {
      crash,
      transmitter,
      traceRulesProfile: "modern_open",
    });
    const state = openModes(before),
      input = nativeInput(state, "corp"),
      d = chooseCorpAction(input);
    const trace = getPlayerView(state, "corp").pendingChoice!.options.find(
      (option) => option.id === "maintenance",
    )!.subroutineModeQuote!.outcomeQuote!.trace!;
    expect(trace.automaticSuccess).toBe(crash);
    // Automatic success does not make the source shutdown profitable. These
    // boards retain further Runner actions and no following stopping ICE.
    if (crash && !transmitter) expect(trace.guaranteedSuccessBid).toBe(0);
    expect(d.fallbackUsed).toBe(false);
    expect(d.timeoutUsed).toBe(false);
    expect(d.selectedChoices?.selectedOptionIds).toEqual([optionId]);
    expect(d.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId).toBe(
      "corp.defend_servers",
    );
    const a = getLegalActions(state, "corp").find(
      (a) => a.actionId === d.actionId,
    )!;
    const after = apply(state, a, d.selectedChoices);
    expect(after.cardInstances[source]!.maintenance).not.toBe(true);
    expect(after.trace).toBeUndefined();
    expect(after.runner.credits).toBe(4);
  },
);

function actualRunnerModeWindow(
  id: 658 | 659,
  credits: number,
  options: { crash?: boolean; transmitter?: boolean } = {},
) {
  const f = prepareNativeRunnerRun(id, credits, options),
    before = nativeInput(f.state, "runner"),
    first = chooseRunnerAction(before);
  expect(first.fallbackUsed).toBe(false);
  expect(first.timeoutUsed).toBe(false);
  const start = getLegalActions(f.state, "runner").find(
    (action) => action.actionId === first.actionId,
  )!;
  expect(
    start.type === "start_run" || start.payload?.runnerEventRun === true,
  ).toBe(true);
  expect(start.payload?.serverId).toBe(f.serverId);
  const initial = residentPlanPortfolioSnapshot(before)!;
  let state = apply(f.state, start, first.selectedChoices);
  expect(state.run?.attackedServerId).toBe(f.serverId);
  for (
    let n = 0;
    n < 8 && state.pendingChoice?.source !== "printed_subroutine.mode";
    n++
  ) {
    const side = state.pendingChoice?.side ?? state.activeSide;
    if (side === "corp")
      state = apply(
        state,
        offer(state, "corp", "rez_ice", (action) => action.source === f.source),
      );
    else {
      const input = nativeInput(state, "runner"),
        d = chooseRunnerAction(input);
      expect(d.fallbackUsed).toBe(false);
      expect(d.timeoutUsed).toBe(false);
      const a = getLegalActions(state, "runner").find(
        (action) => action.actionId === d.actionId,
      )!;
      state = apply(state, a, d.selectedChoices);
    }
  }
  expect(state.pendingChoice?.source).toBe("printed_subroutine.mode");
  return { f, state, initial };
}

it.each([
  ["normal", 5, "pay"],
  ["maintenance", 5, "pay"],
  ["maintenance", 3, "end_run"],
] as const)(
  "Runner's genuine run owner resolves Iris %s at %s credits as %s",
  (mode, credits, option) => {
    const fixture = actualRunnerModeWindow(659, credits);
    const before = fixture.state,
      state = choose(before, mode),
      input = nativeInput(state, "runner"),
      previous = residentPlanPortfolioSnapshot(input)!;
    expect(input.legalActions.map((action) => action.type)).toEqual([
      "resolve_choice",
    ]);
    expect(
      payOption(input.playerView.pendingChoice!.options).subroutineModeQuote!
        .encounterRemainingSubroutineIds,
    ).toEqual([]);
    expect(currentEncounterCompleteSubroutineIndexes(input)).toEqual(new Set());
    const d = chooseRunnerAction(input);
    expect(d.fallbackUsed).toBe(false);
    expect(d.timeoutUsed).toBe(false);
    expect(d.selectedChoices?.selectedOptionIds).toEqual([option]);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(portfolio.rootForegroundInstanceId).toBe(
      previous.rootForegroundInstanceId,
    );
    expect(portfolio.executorInstanceId).toBe(previous.executorInstanceId);
    expect(
      portfolio.instances.find(
        (instance) => instance.instanceId === portfolio.executorInstanceId,
      )?.moduleId,
    ).toBe("runner.contest_remote");
    const a = getLegalActions(state, "runner").find(
      (action) => action.actionId === d.actionId,
    )!;
    const after = apply(state, a, d.selectedChoices);
    expect(!!after.run).toBe(option === "pay");
    expect(after.runner.credits).toBe(
      option === "pay" ? credits - (mode === "normal" ? 1 : 4) : credits,
    );
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  },
);
const paymentMutations: [string, (input: AiDecisionInput) => void][] = [
  [
    "missing remaining packet",
    (input) => {
      delete payOption(input.playerView.pendingChoice!.options).subroutineModeQuote!
        .encounterRemainingSubroutineIds;
    },
  ],
  [
    "foreign remaining subroutine",
    (input) => {
      payOption(input.playerView.pendingChoice!.options).subroutineModeQuote!.encounterRemainingSubroutineIds =
        ["foreign"];
    },
  ],
  [
    "stale quote",
    (input) => {
      payOption(input.playerView.pendingChoice!.options).subroutineModeQuote!
        .stateVersion++;
    },
  ],
  [
    "foreign run",
    (input) => {
      payOption(input.playerView.pendingChoice!.options).subroutineModeQuote!.runId++;
    },
  ],
  [
    "foreign source",
    (input) => {
      payOption(input.playerView.pendingChoice!.options).subroutineModeQuote!.sourceCardInstanceId =
        "foreign";
    },
  ],
  [
    "stale action",
    (input) => {
      input.legalActions[0]!.expiresAtStateVersion++;
    },
  ],
];
it.each(paymentMutations)(
  "rejects a committed payment's %s instead of assuming no remaining encounter",
  (_, mutate) => {
    const state = choose(openModes(encounter(659, 5).state), "normal");
    const input = nativeInput(state, "runner");
    expect(currentEncounterCompleteSubroutineIndexes(input)).toEqual(new Set());
    mutate(input);
    expect(() => currentEncounterCompleteSubroutineIndexes(input)).toThrow(
      expect.objectContaining({ name: "PlanResolutionFailure" }),
    );
  },
);
it("keeps Encoder's still-open subroutine after Iris payment and rejects a duplicate of that valid ID", () => {
  const before = openModes(encounter(659, 5, { encoder: true }).state);
  let state = choose(before, "normal");
  const input = nativeInput(state, "runner");
  const packet =
    input.playerView.run!.encounteredIce!.effectiveRunQuote!.subroutines;
  expect(packet.map((subroutine) => subroutine.type)).toEqual([
    "choose_mode",
    "end_the_run",
  ]);
  const remainingId = packet[1]!.id;
  expect(
    payOption(input.playerView.pendingChoice!.options).subroutineModeQuote!
      .encounterRemainingSubroutineIds,
  ).toEqual([remainingId]);
  expect(currentEncounterCompleteSubroutineIndexes(input)).toEqual(
    new Set([1]),
  );
  const duplicate = structuredClone(input);
  payOption(duplicate.playerView.pendingChoice!.options).subroutineModeQuote!.encounterRemainingSubroutineIds =
    [remainingId, remainingId];
  expect(() => currentEncounterCompleteSubroutineIndexes(duplicate)).toThrow(
    expect.objectContaining({ code: "window_origin_missing" }),
  );
  state = choose(state, "pay");
  expect(state.runner.credits).toBe(4);
  const continuing = offer(
    state,
    "runner",
    "continue_run",
    (action) => action.payload?.encounterContinue === true,
  );
  expect(continuing.encounterRemainingSubroutineIds).toEqual([remainingId]);
  state = apply(state, continuing);
  expect(state.run).toBeUndefined();
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});
it("the actual Runner root uses Phantom at Argus' trace start under Crash Space", () => {
  const f = actualRunnerModeWindow(658, 8, { crash: true, transmitter: true });
  const before = f.state,
    state = choose(before, "maintenance"),
    input = nativeInput(state, "runner"),
    previous = residentPlanPortfolioSnapshot(input)!;
  const d = chooseRunnerAction(input);
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  const a = getLegalActions(state, "runner").find(
    (action) => action.actionId === d.actionId,
  )!;
  const after = apply(state, a, d.selectedChoices);
  expect(after.trace).toBeUndefined();
  expect(after.runner.tags).toBe(0);
  expect(after.runner.credits).toBe(8);
  expect(after.cardInstances[f.f.source]!.maintenance).toBe(true);
  expect(residentPlanPortfolioSnapshot(input)?.rootForegroundInstanceId).toBe(
    previous.rootForegroundInstanceId,
  );
});
it("real native actors conserve both automatic trace bids without calling bounded loss a fixed amount", () => {
  const f = actualRunnerModeWindow(658, 8, { crash: true }),
    before = f.state;
  // This is the automatic bid-execution contract. The real offered mode is
  // deliberately opened by the controller; its economic selection is covered
  // separately by the actual Defense-policy and mode-valuation native cases.
  let state = choose(before, "maintenance");
  expect(nativeInput(state, "corp").playerView.trace?.bidEffect).toBe(
    "automatic_success_bounded_credit_loss",
  );
  for (const side of ["corp", "runner"] as const) {
    const input = nativeInput(state, side),
      d = side === "corp" ? chooseCorpAction(input) : chooseRunnerAction(input);
    expect(d.fallbackUsed).toBe(false);
    expect(d.timeoutUsed).toBe(false);
    const ids = d.selectedChoices?.selectedOptionIds;
    const selected = state.pendingChoice!.options.find(
      (option) => Array.isArray(ids) && option.id === ids[0],
    );
    expect(selected?.value, side).toBe(0);
    state = apply(
      state,
      getLegalActions(state, side).find(
        (action) => action.actionId === d.actionId,
      )!,
      d.selectedChoices,
    );
  }
  expect(state.trace).toBeUndefined();
  expect(state.runner.tags).toBe(2);
  expect(state.runner.credits).toBe(6);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});
