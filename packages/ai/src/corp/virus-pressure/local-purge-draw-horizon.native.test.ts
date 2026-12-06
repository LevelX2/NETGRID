import { afterEach, expect, it } from "vitest";
import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseCorpAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildCorpVirusPressureSignals } from "./virus-pressure-signals";
import { assessCorpPurgeImpact } from "./corp-purge-impact";
import {
  nativeInput,
  apply,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { toRunnerTurnFromCorpMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  operation,
  trimRd,
} from "../../../../../tests/maintenance-window/system-housekeeping/fixture";
import { exactHq } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";

afterEach(resetResidentPlanPortfolioMemory);
function board(deck = 4, markers = 4, clicks = 1) {
  const f = fixture();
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
    const decision = chooseCorpAction(input);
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
    expect(after.corp.credits).toBe(0);
    expect(after.corp.clicks).toBe(clicks - 1);
    expect(getPlayerView(after, "corp").corpMandatoryBaseDrawQuote).toEqual({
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
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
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
    expect(
      assessCorpPurgeImpact(input, action, {
        primary: "low_value",
        severity: "low",
      }),
    ).toBeUndefined();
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
