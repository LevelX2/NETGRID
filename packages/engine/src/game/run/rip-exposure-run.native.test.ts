import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  putCorpIceCopyOnServer,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../state/zone-mutation";
import {
  apIce,
  elena,
  exposureRun,
  exposureRunFixture,
  media,
  resolveExposureToAccess,
  rockerboy,
  solo,
  startExposureRun,
} from "../../../../../tests/cards/exposure-run/fixture";

type State = ReturnType<typeof exposureRunFixture>["state"];
const payouts = (state: State, side: "runner" | "corp" = "runner") =>
  getPlayerView(state, side).publicEvents.flatMap((event) =>
    (event.publicPayload.resolvedEffects ?? []).filter(
      (effect) =>
        effect.reason === "run_crew_ap_encounter" ||
        effect.reason === "run_crew_ambush_access",
    ),
  );

function verify(initial: State, state: State) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(hashState(result.state)).toBe(hashState(state));
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
}

it("offers a zero-credit remote Prep, pays distinct current resources twice, and applies Elena only to the first gain", () => {
  const f = exposureRunFixture({ crew: [media, rockerboy, solo, elena] });
  const legal = getLegalActions(f.state, "runner").filter(
    (a) => a.source === f.event,
  );
  expect(legal.map((a) => a.payload?.serverId)).toEqual([f.serverId]);
  expect(legal[0]?.costs).toEqual([{ clicks: 1, credits: 0 }]);
  const started = startExposureRun(f);
  expect(started.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(started.runner.heap).toContain(f.event);
  const encounter = payouts(started).length
    ? started
    : apply(started, "corp", (a) => a.type === "decline_rez");
  expect(encounter.run?.attackedServerId).toBe(f.serverId);
  expect(encounter.run?.encounteredIceId).toBe(f.ice);
  expect(encounter.run?.accessedCardId).toBeUndefined();
  expect(encounter.runner.credits).toBe(f.state.runner.credits + 5);
  expect(payouts(encounter)).toEqual([
    expect.objectContaining({ reason: "run_crew_ap_encounter", amount: 5 }),
  ]);
  const access = resolveExposureToAccess(encounter);
  expect(access.run?.attackedServerId).toBe(f.serverId);
  expect(access.run?.accessedCardId).toBe(f.root);
  expect(access.runner.credits).toBe(9);
  for (const side of ["runner", "corp"] as const) {
    const effects = payouts(access, side);
    expect(effects).toEqual([
      expect.objectContaining({
        reason: "run_crew_ap_encounter",
        amount: 5,
        crewResourceCount: 2,
        sourceDefinitionId: exposureRun,
      }),
      expect.objectContaining({
        reason: "run_crew_ambush_access",
        amount: 4,
        crewResourceCount: 2,
        sourceDefinitionId: exposureRun,
      }),
    ]);
    expect(effects[1]).not.toHaveProperty("targetCardDefinitionId");
    expect(effects[1]).not.toHaveProperty("targetCardInstanceId");
    expect(JSON.stringify(effects[1])).not.toContain(f.root);
  }
  const ended = apply(
    access,
    "runner",
    (action) => action.type === "decline_trash",
  );
  expect(ended.runner.credits).toBe(9);
  expect(ended.run).toBeUndefined();
  verify(f.state, ended);
});

it("does not pay an approached but unrezzed AP, while a real Ambush access still pays", () => {
  const f = exposureRunFixture({ rez: false, crew: [media, solo] });
  const started = startExposureRun(f);
  expect(started.runner.credits).toBe(0);
  const access = resolveExposureToAccess(started);
  expect(payouts(access)).toEqual([
    expect.objectContaining({
      reason: "run_crew_ambush_access",
      amount: 2,
      crewResourceCount: 1,
    }),
  ]);
  expect(access.cardInstances[f.ice]?.rezzed).toBe(false);
  verify(f.state, access);
});

it("never invents an Ambush receipt for a regular agenda or a crew payout on a basic run", () => {
  const ordinary = exposureRunFixture({ keepAgenda: true, crew: [media] });
  const agenda = resolveExposureToAccess(startExposureRun(ordinary));
  expect(payouts(agenda)).toEqual([
    expect.objectContaining({ reason: "run_crew_ap_encounter", amount: 2 }),
  ]);
  verify(ordinary.state, agenda);
  const f = exposureRunFixture({ crew: [media] });
  const basic = apply(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === f.serverId,
  );
  const access = resolveExposureToAccess(basic);
  expect(payouts(access)).toHaveLength(0);
  expect(access.runner.credits).toBe(0);
  verify(f.state, access);
});

it("recounts the crew before each triggering event and ignores a Solo", () => {
  const f = exposureRunFixture({ crew: [media, rockerboy, solo] });
  let state = startExposureRun(f);
  if (!payouts(state).length)
    state = apply(state, "corp", (a) => a.type === "decline_rez");
  expect(payouts(state)[0]).toMatchObject({ amount: 4, crewResourceCount: 2 });
  const left = f.members[0]!;
  removeFromAllZones(state, left);
  state.runner.heap.unshift(left);
  state.cardInstances[left]!.zone = { side: "runner", zone: "heap" };
  const access = resolveExposureToAccess(state);
  expect(payouts(access).at(-1)).toMatchObject({
    reason: "run_crew_ambush_access",
    amount: 2,
    crewResourceCount: 1,
  });
  expect(access.runner.credits).toBe(6);
  verify(state, access);
});

it("does not emit a payout if the only installed Cyberpunk is a Solo", () => {
  const f = exposureRunFixture({ crew: [solo, elena] });
  const access = resolveExposureToAccess(startExposureRun(f));
  expect(payouts(access)).toHaveLength(0);
  expect(access.runner.credits).toBe(0);
  verify(f.state, access);
});

it("pays for both real AP encounters, not just the first", () => {
  const f = exposureRunFixture({ crew: [media] });
  addCorpCardToHqForTest(f.state, apIce, "exposure-second-real-ap");
  const second = putCorpIceCopyOnServer(f.state, f.serverId, apIce);
  Object.assign(f.state.cardInstances[second]!, { faceup: true, rezzed: true });
  const at = resolveExposureToAccess(startExposureRun(f));
  expect(payouts(at).map((payout) => [payout.reason, payout.amount])).toEqual([
    ["run_crew_ap_encounter", 2],
    ["run_crew_ap_encounter", 2],
    ["run_crew_ambush_access", 2],
  ]);
  expect(at.runner.credits).toBe(6);
  verify(f.state, at);
});

it("pays nothing for a true rezzed non-AP encounter", () => {
  const f = exposureRunFixture({ iceDefinitionId: 491, crew: [media] });
  let state = startExposureRun(f);
  if (state.activeSide === "corp")
    state = apply(state, "corp", (a) => a.type === "decline_rez");
  expect(state.run?.encounteredIceId).toBe(f.ice);
  expect(state.runner.credits).toBe(0);
  expect(payouts(state)).toHaveLength(0);
  verify(f.state, state);
});
