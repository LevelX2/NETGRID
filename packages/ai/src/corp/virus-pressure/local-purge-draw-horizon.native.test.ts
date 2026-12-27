import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { printedPlay } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { beginCorpObservation, observedCorpProbe } from "../../plans/corp-decision-observation";
import { requireCorpDomain } from "../../simulation/corp-ice-competition";
import { priorityCause } from "../../simulation/corp-priority-explanation";
import { chooseCorpAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildCorpVirusPressureSignals } from "./virus-pressure-signals";
import { createCorpPurgeImpactEvaluator } from "./corp-purge-impact";
import {
  nativeInput,
  apply,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import {
  installRunnerResourceForTest,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  operation,
  trimRd,
} from "../../../../../tests/maintenance-window/system-housekeeping/fixture";
import { exactHq } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";

afterEach(resetResidentPlanPortfolioMemory);
function board(deck = 4, markers = 4, clicks = 1, spg = false) {
  const f = fixture(spg);
  exactHq(f.state, [f.source]);
  trimRd(f.state, deck);
  f.state.purgeableRunnerVirusCounters = { corp: { skivviss: markers } };
  f.state.corp.clicks = clicks;
  f.state.corp.credits = 1;
  expect(validateGameState(f.state).ok).toBe(true);
  return f;
}
function replay(
  before: ReturnType<typeof board>["state"],
  after: typeof before,
) {
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  expect(r.ok, JSON.stringify(r.errors)).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(after));
}

function reachNextMandatoryDraw(state: ReturnType<typeof board>["state"]) {
  for (;;) {
    const forgo = getLegalActions(state, "corp").find(
      (action) => action.type === "forgo_action",
    );
    if (!forgo) break;
    state = apply(state, forgo);
  }
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    offered(state, "runner", (action) => action.type === "end_turn"),
  );
  return apply(
    state,
    offered(state, "corp", (action) => action.type === "mandatory_draw"),
  );
}

function finishDrawReplacement(state: ReturnType<typeof board>["state"]) {
  const choice = state.pendingChoice!;
  expect(choice.source).toContain("strategic_planning_group_draw");
  return apply(
    state,
    offered(state, "corp", (action) => action.type === "resolve_choice"),
    { choiceId: choice.choiceId, selectedOptionIds: [choice.options[0]!.id] },
  );
}

it.each([
  { deck: 4, markers: 4, clicks: 1 },
  { deck: 3, markers: 3, clicks: 1 },
  { deck: 4, markers: 4, clicks: 3 },
])(
  "natively removes a $markers-counter draw deadline with $deck cards and $clicks actions through the exact local Virus route",
  ({ deck, markers, clicks }) => {
    const f = board(deck, markers, clicks),
      before = hashState(f.state);
    const input = nativeInput(f.state, "corp");
    const local = operation(f.state, f.source, "purge_location", "corp");
    expect(local.payload).toMatchObject({
      corpZoneTransitionProjectionMandatoryBaseDrawCountAfter: 1,
      corpZoneTransitionProjectionMandatoryVirusDrawCountAfter: 0,
    });
    const signal = buildCorpVirusPressureSignals(input).find(
      (s) => s.actionId === local.actionId,
    );
    expect(signal).toMatchObject({
      purgeUseful: true,
      removesMandatoryDrawShortfall: true,
    });
    const strategy=observedCorpProbe(beginCorpObservation(input));
    const decision = chooseAiAction(input, {corpAgendaProbe:{strategy}});
    const d=requireCorpDomain(strategy);
    const h=d.search.heads.find(h=>h.candidate===d.search.selected)!;
    expect(priorityCause(d,h,f.state.stateVersion)).toEqual({category:"loss",reason:"virus_draw"});
    const {tactical,...without}=h;
    expect(priorityCause(d,without,f.state.stateVersion)).toMatchObject({category:"unproven"});
    expect(hashState(f.state)).toBe(before);
    expect(decision).toMatchObject({
      actionId: local.actionId,
      fallbackUsed: false,
      timeoutUsed: false,
    });
    const debug = decision.decisionDebug!.planFirstDecision!;
    expect(debug.selectedPlan?.moduleId).toBe("corp.respond_to_virus_pressure");
    expect(debug.route).toMatchObject({
      actionId: local.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: debug.selectedStep!.planInstanceId,
      stepId: debug.selectedStep!.stepId,
    });
    const after = apply(f.state, local, decision.selectedChoices);
    expect(after.corp.rd).toHaveLength(deck - 1);
    expect(after.corp.credits).toBe(f.state.corp.credits - printedPlay(684));
    expect(after.corp.clicks).toBe(clicks - 1);
    expect(getPlayerView(after, "corp").corpMandatoryBaseDrawQuote).toMatchObject({
      baseCount: 1,
      virusDrawCount: 0,
    });
    expect(getPlayerView(after, "corp").own.corpFutureFlexibleClicks).toEqual(
      input.playerView.own.corpFutureFlexibleClicks,
    );
    expect(getPlayerView(after, "corp").own.corpFutureFlexibleClicks).toEqual([
      3, 3,
    ]);
    replay(f.state, after);
  },
);

it("survives the actual next mandatory draw after the native local rescue", () => {
  const f = board(3, 3),
    input = nativeInput(f.state, "corp");
  const decision = chooseCorpAction(input);
  let state = apply(
    f.state,
    input.legalActions.find((a) => a.actionId === decision.actionId)!,
    decision.selectedChoices,
  );
  state = reachNextMandatoryDraw(state);
  expect(state.winner).toBeNull();
  expect(state.corp.rd).toHaveLength(1);
  replay(f.state, state);
});

it.each(["server", "ice"] as const)(
  "keeps the unchanged Corp draw deadline when purging another %s location",
  (target) => {
    const f = board(),
      input = nativeInput(f.state, "corp");
    const action = operation(
      f.state,
      f.source,
      "purge_location",
      target === "server" ? "hq" : f.ice,
    );
    expect(action.payload).toMatchObject({
      corpZoneTransitionProjectionMandatoryBaseDrawCountAfter: 5,
      corpZoneTransitionProjectionMandatoryVirusDrawCountAfter: 4,
    });
    expect(createCorpPurgeImpactEvaluator(input)(action)).toBeUndefined();
  },
);

it("keeps an immediately losing local draw closed instead of lifting the horizon guard", () => {
  const f = board(0, 4),
    input = nativeInput(f.state, "corp");
  const local = operation(f.state, f.source, "purge_location", "corp");
  expect(local.payload?.corpZoneTransitionProjectionComplete).toBe(false);
  expect(
    buildCorpVirusPressureSignals(input).some(
      (s) => s.actionId === local.actionId,
    ),
  ).toBe(false);
  expect(chooseCorpAction(input).actionId).not.toBe(local.actionId);
});

it("rejects a missing required post-effect draw quote at the current facts boundary", () => {
  const f = board(),
    input = nativeInput(f.state, "corp");
  const local = input.legalActions.find(
    (a) => a.source === f.source && a.payload?.virusLocationKind === "corp",
  )!;
  delete local.payload!.corpZoneTransitionProjectionMandatoryBaseDrawCountAfter;
  expect(() => chooseCorpAction(input)).toThrow();
});

it("chooses the global rescue when paying for a local purge leaves too few cards for the next replacement draw", () => {
  const { state, source } = board(2, 2, 3, true);
  const input = nativeInput(state, "corp");
  const local = operation(state, source, "purge_location", "corp");
  const global = offered(
    state,
    "corp",
    (a) => a.type === "purge_runner_virus_counters",
  );

  expect(local.payload).toMatchObject({
    corpZoneTransitionProjectionMandatoryBaseDrawCountAfter: 1,
    corpZoneTransitionProjectionMandatoryGrossDrawCountAfter: 2,
  });
  const signals = buildCorpVirusPressureSignals(input);
  expect(signals.some((signal) => signal.actionId === local.actionId)).toBe(
    false,
  );
  expect(
    signals.find((signal) => signal.actionId === global.actionId),
  ).toMatchObject({
    removesMandatoryDrawShortfall: true,
  });

  const decision = chooseCorpAction(input);
  expect(decision.actionId).toBe(global.actionId);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.respond_to_virus_pressure");
  expect(decision.decisionDebug?.planFirstDecision?.route?.actionId).toBe(
    global.actionId,
  );

  const localResult = reachNextMandatoryDraw(
    finishDrawReplacement(apply(state, local)),
  );
  expect(localResult.winner).toBe("runner");
  const rescued = finishDrawReplacement(
    reachNextMandatoryDraw(apply(state, global, decision.selectedChoices)),
  );
  expect(rescued.winner).toBeNull();
  expect(rescued.corp.rd).toHaveLength(1);
  replay(state, rescued);
  replay(state, localResult);
});

it("recognizes a global rescue when only the current gross draw exceeds R&D", () => {
  const { state } = board(2, 1, 3, true);
  exactHq(state, []);
  trimRd(state, 2);
  const input = nativeInput(state, "corp");
  expect(input.playerView.own.stackOrRdCount).toBe(2);
  expect(input.playerView.corpMandatoryBaseDrawQuote).toMatchObject({
    baseCount: 2,
    virusDrawCount: 1,
  });
  expect(input.playerView.corpMandatoryGrossDrawCount).toBe(3);
  const global = offered(
    state,
    "corp",
    (a) => a.type === "purge_runner_virus_counters",
  );
  expect(
    buildCorpVirusPressureSignals(input).find(
      (signal) => signal.actionId === global.actionId,
    )?.removesMandatoryDrawShortfall,
  ).toBe(true);
  const decision = chooseCorpAction(input);
  expect(decision.actionId).toBe(global.actionId);
  const result = finishDrawReplacement(
    reachNextMandatoryDraw(apply(state, global, decision.selectedChoices)),
  );
  expect(result.winner).toBeNull();
  replay(state, result);
});

it("keeps an exact global rescue with an unrelated concealed Runner resource", () => {
  const { state } = fixture(false, [54]);
  exactHq(state, []);
  trimRd(state, 1);
  state.purgeableRunnerVirusCounters = { corp: { skivviss: 1 } };
  const hidden = installRunnerResourceForTest(state, 54);
  state.cardInstances[hidden]!.faceup = false;
  expect(validateGameState(state).ok).toBe(true);
  const input = nativeInput(state, "corp");
  expect(input.playerView.opponent.rig).toEqual(
    expect.arrayContaining([expect.objectContaining({ known: false })]),
  );
  expect(
    input.playerView.opponent.rig?.some((card) => card.definitionId === 54),
  ).toBe(false);

  const purge = offered(
    state,
    "corp",
    (a) => a.type === "purge_runner_virus_counters",
  );
  const decision = chooseCorpAction(input);
  expect(decision.actionId).toBe(purge.actionId);
  const result = reachNextMandatoryDraw(
    apply(state, purge, decision.selectedChoices),
  );
  expect(result.winner).toBeNull();
  replay(state, result);
});

it("rejects a global purge when the remaining replacement draw still exceeds R&D", () => {
  const { state } = board(1, 1, 3, true);
  exactHq(state, []);
  trimRd(state, 1);
  const input = nativeInput(state, "corp");
  const global = offered(
    state,
    "corp",
    (a) => a.type === "purge_runner_virus_counters",
  );
  expect(
    buildCorpVirusPressureSignals(input).find(
      (signal) => signal.actionId === global.actionId,
    ),
  ).toMatchObject({ purgeUseful: false });
  expect(chooseCorpAction(input).actionId).not.toBe(global.actionId);

  const lost = reachNextMandatoryDraw(apply(state, global));
  expect(lost.purgeableRunnerVirusCounters?.corp?.skivviss).toBeUndefined();
  expect(lost.winner).toBe("runner");
  replay(state, lost);
});

it.each(["purge_virus_counters", "purge_runner_virus_counters"] as const)(
  "withholds a guaranteed rescue for %s when Code Viral Cache can preserve the lethal marker",
  (actionType) => {
    const { state } = board(1, 1, 3);
    exactHq(state, []);
    trimRd(state, 1);
    state.poxCountersByServer = { hq: 1 };
    const cache = installRunnerResourceForTest(state, 367);
    const input = nativeInput(state, "corp");
    expect(input.playerView.own.stackOrRdCount).toBe(1);
    expect(input.playerView.opponent.rig).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          instanceId: publicInstallationOf(state, cache),
          definitionId: 367, known: true,
        }),
      ]),
    );
    expect(validateGameState(state).ok).toBe(true);

    const global = offered(state, "corp", (a) => a.type === actionType);
    const signal = buildCorpVirusPressureSignals(input).find(
      (entry) => entry.actionId === global.actionId,
    );
    expect(signal?.removesMandatoryDrawShortfall).toBeUndefined();
    expect(signal?.purgeUseful).toBe(false);

    let result = apply(state, global);
    const choice = result.pendingChoice!;
    expect(choice.side).toBe("runner");
    expect(choice.options.map(({ id }) => id)).toContain(
      "corp_pool:skivviss:1",
    );
    result = apply(
      result,
      offered(result, "runner", (a) => a.type === "resolve_choice"),
      {
        choiceId: choice.choiceId,
        selectedOptionIds: ["corp_pool:skivviss:1"],
      },
    );
    const lost = reachNextMandatoryDraw(result);
    expect(lost.winner).toBe("runner");
    replay(state, lost);
  },
);

it("admits a global rescue that still funds the next draw after the maximum preservation", () => {
  const { state } = board(3, 4, 3);
  exactHq(state, []);
  trimRd(state, 3);
  installRunnerResourceForTest(state, 367);
  const input = nativeInput(state, "corp");
  const global = offered(
    state,
    "corp",
    (a) => a.type === "purge_runner_virus_counters",
  );
  expect(
    buildCorpVirusPressureSignals(input).find(
      (signal) => signal.actionId === global.actionId,
    )?.removesMandatoryDrawShortfall,
  ).toBe(true);

  const decision = chooseCorpAction(input);
  expect(decision.actionId).toBe(global.actionId);
  let result = apply(state, global, decision.selectedChoices);
  const choice = result.pendingChoice!;
  expect(choice.maxSelections).toBe(2);
  result = apply(
    result,
    offered(result, "runner", (a) => a.type === "resolve_choice"),
    {
      choiceId: choice.choiceId,
      selectedOptionIds: ["corp_pool:skivviss:1", "corp_pool:skivviss:2"],
    },
  );
  expect(result.purgeableRunnerVirusCounters?.corp?.skivviss).toBe(2);
  result = reachNextMandatoryDraw(result);
  expect(result.winner).toBeNull();
  expect(result.corp.rd).toHaveLength(0);
  replay(state, result);
});

it("takes the local rescue when a global purge gives the Runner enough preservation to retain lethal draw", () => {
  const { state, source } = board(2, 3, 3);
  installRunnerResourceForTest(state, 367);
  const input = nativeInput(state, "corp");
  const global = offered(
    state,
    "corp",
    (a) => a.type === "purge_runner_virus_counters",
  );
  const local = operation(state, source, "purge_location", "corp");
  const signals = buildCorpVirusPressureSignals(input);
  expect(
    signals.find(({ actionId }) => actionId === global.actionId)?.purgeUseful,
  ).toBe(false);
  expect(
    signals.find(({ actionId }) => actionId === local.actionId),
  ).toMatchObject({
    removesMandatoryDrawShortfall: true,
  });
  const decision = chooseCorpAction(input);
  expect(decision.actionId).toBe(local.actionId);
  const result = reachNextMandatoryDraw(
    apply(state, local, decision.selectedChoices),
  );
  expect(result.winner).toBeNull();
  replay(state, result);
});
