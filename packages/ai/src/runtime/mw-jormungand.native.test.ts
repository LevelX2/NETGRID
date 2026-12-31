import { expect, it } from "vitest";
import { selectedByLiveCorp } from "../test-fixtures/mw-live-corp-choice.test-support";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { addRezzedCorpRootForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  applyChoice,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { LEASING } from "../../../engine/src/test-fixtures/north-quay-leasing-fixture";
import { jormungandFixture } from "../../../engine/src/test-fixtures/mw-jormungand-fixture";
import { aiVariationKey } from "@netgrid/shared";
import { selectedCorpStartIceConvoy } from "./corp-start-ice-convoy-choice";

it("leaves the rezzed ICE in place unless a distinct fort has a strategic priority advantage", () => {
  const { state } = jormungandFixture();
  const view = getPlayerView(state, "corp");
  const legalActions = getLegalActions(state, "corp");
  const action = legalActions.find((a) => a.type === "resolve_choice")!;
  const input = {
    matchId: state.matchId,
    eventTail: [],
    difficulty: "hard" as const,
    variationKey: aiVariationKey(state.seed),
    actionNumber: state.stateVersion,
    profileId: "maintenance-window-native",
    decisionId: `jormungand:${state.stateVersion}`,
    side: "corp" as const,
    playerView: view,
    legalActions,
  };
  const chosen = selectedCorpStartIceConvoy(input, action);
  expect(selectedByLiveCorp(state)).toEqual([chosen]);
  expect(view.pendingChoice?.options.some((o) => o.id === chosen)).toBe(true);
  expect(chosen === "decline" || chosen.startsWith("convoy_hq_")).toBe(true);
  expect(() => selectedCorpStartIceConvoy(input, { ...action })).toThrow();
});

it("binds automatic finite income before convoy and lets the Engine refresh the fort choices", () => {
  const { start, jorm } = jormungandFixture();
  start.cardInstances[jorm]!.rezzed = true;
  start.cardInstances[jorm]!.faceup = true;
  const leasing = addRezzedCorpRootForTest(
    start,
    LEASING,
    "r1",
    "convoy-income",
  );
  start.cardInstances[leasing]!.counters = { bit: 3 };
  const credits = start.corp.credits;
  const initial = structuredClone(start);
  let state = apply(start, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice?.source === "discard_phase") {
    state = applyChoice(state, "runner", state.pendingChoice.options[0]!.id);
  }

  expect(state.timingPoint).toBe("corp_draw.mandatory_draw");
  expect(state.pendingChoice?.source).toBe(
    `corp_start.order:${state.stateVersion}`,
  );
  expect(state.pendingChoice?.options.map(({ value }) => value)).toEqual(
    expect.arrayContaining([leasing, jorm]),
  );

  const staleSource = structuredClone(state);
  staleSource.cardInstances[leasing]!.counters = { bit: 0 };
  expect(() => selectedByLiveCorp(staleSource)).toThrow(
    /window_origin_missing/,
  );

  expect(selectedByLiveCorp(state)).toEqual([`source_${leasing}`]);
  state = applyChoice(state, "corp", `source_${leasing}`);
  expect(state.corp.credits).toBe(credits + 3);
  expect(state.cardInstances[leasing]!.zone.zone).toBe("archives");
  expect(state.pendingChoice?.source).toBe("corp.start_ice_convoy");
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(jorm);

  expect(state.corp.servers.some((s) => s.id === "r1")).toBe(false);
  expect(
    state.pendingChoice?.options.some(
      (o) => o.metadata?.targetServerId === "r1",
    ),
  ).toBe(false);
  const convoy = selectedByLiveCorp(state);
  expect(convoy).toHaveLength(1);
  if (!Array.isArray(convoy) || typeof convoy[0] !== "string")
    throw Error("missing convoy selection");
  state = applyChoice(state, "corp", convoy[0]);
  expect(state.pendingChoice).toBeUndefined();
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");

  const replay = replayEvents(
    initial,
    state.eventLog.filter((e) => e.stateVersionAfter > initial.stateVersion),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
