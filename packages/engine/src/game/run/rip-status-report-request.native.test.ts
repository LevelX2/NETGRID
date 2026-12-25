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
  applyChoice,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";
import { currentEffectiveIceStrength } from "../state/current-effective-ice-strength";
import {
  playStatusReport,
  statusReportFixture,
  statusReportRequest,
} from "../../../../../tests/cards/status-report-request/fixture";

type State = ReturnType<typeof statusReportFixture>["state"];
const rdView = (s: State, side: "runner" | "corp") =>
  getPlayerView(s, side).servers.find((server) => server.id === "rd")!;
const statuses = (s: State, side: "runner" | "corp") =>
  rdView(s, side).statuses?.filter(
    (status) => status.kind === "ice_strength_reduction_for_turn",
  ) ?? [];
function verify(initial: State, state: State) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(hashState(result.state)).toBe(hashState(state));
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
}

it("charges exactly one credit and counts a real HQ success without any access or disclosure", () => {
  const f = statusReportFixture({ credits: 1 });
  const offer = getLegalActions(f.state, "runner").filter(
    (a) => a.source === f.events[0],
  );
  expect(offer.map((a) => a.payload?.serverId)).toEqual(["hq"]);
  expect(offer[0]?.costs).toEqual([{ clicks: 1, credits: 1 }]);
  const base = currentEffectiveIceStrength(f.state, f.rd);
  const result = playStatusReport(f.state, f.events[0]!);
  expect(result.runner.credits).toBe(f.state.runner.credits - 1);
  expect(result.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(result.runner.heap).toContain(f.events[0]);
  const transition = result.eventLog.slice(f.state.eventLog.length);
  expect(transition.filter((event) =>
    event.publicPayload.fortIceStrengthTurnSourceDefinitionId === statusReportRequest,
  )).toHaveLength(1);
  expect(transition.every((event) =>
    !Object.hasOwn(event.publicPayload, "breachId"),
  )).toBe(true);
  expect(result.runnerTurnFlags?.successfulHqRunThisTurn).toBe(true);
  expect(result.run).toBeUndefined();
  expect(result.corp.hq).toEqual(f.state.corp.hq);
  expect(result.corp.rd).toEqual(f.state.corp.rd);
  expect(currentEffectiveIceStrength(result, f.rd)).toBe(base - 2);
  expect(currentEffectiveIceStrength(result, f.offsite)).toBe(
    currentEffectiveIceStrength(f.state, f.offsite),
  );
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(result, side);
    const event = view.publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({
      fortIceStrengthTurnSourceDefinitionId: statusReportRequest,
      fortIceStrengthTurnTargetServerId: "rd",
      fortIceStrengthTurnAmount: 2,
      fortIceStrengthTurnTotal: 2,
    });
    expect(event.publicPayload).not.toHaveProperty("breachId");
    expect(JSON.stringify(event.publicPayload)).not.toContain(f.concealed);
    expect(statuses(result, side)).toEqual([
      expect.objectContaining({ targetServerId: "rd", amount: 2 }),
    ]);
  }
  const hidden = rdView(result, "runner").ice[1]!;
  expect(hidden.known).toBe(false);
  expect(hidden.definitionId).toBeUndefined();
  expect(hidden.effectiveRunQuote).toBeUndefined();
  verify(f.state, result);
});

it("stacks successive same-turn reports and expires at the end of that turn", () => {
  const f = statusReportFixture({ copies: 2 });
  const startStrength = currentEffectiveIceStrength(f.state, f.rd);
  let state = playStatusReport(f.state, f.events[0]!);
  state = playStatusReport(state, f.events[1]!);
  expect(currentEffectiveIceStrength(state, f.rd)).toBe(startStrength - 4);
  expect(statuses(state, "runner")[0]?.amount).toBe(4);
  expect(state.runner.credits).toBe(0);
  state = apply(state, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice?.source === "discard_phase") {
    const choice = state.pendingChoice;
    state = applyChoices(
      state,
      "runner",
      choice.options.slice(0, choice.minSelections).map((o) => o.id),
    );
  }
  expect(currentEffectiveIceStrength(state, f.rd)).toBe(startStrength);
  expect(state.temporaryFortIceStrengthModifiersUntilEndOfTurn).toBeUndefined();
  expect(statuses(state, "runner")).toEqual([]);
  verify(f.state, state);
});

it("follows the current fort, including ice moved into or out of R&D without revealing it", () => {
  const f = statusReportFixture();
  const state = playStatusReport(f.state, f.events[0]!);
  const rd = state.corp.servers.find(({ id }) => id === "rd")!;
  const remote = state.corp.servers.find(({ id }) => id === "r1")!;
  const baseRd = currentEffectiveIceStrength(f.state, f.rd);
  const baseOther = currentEffectiveIceStrength(f.state, f.offsite);
  const baseConcealed = currentEffectiveIceStrength(f.state, f.concealed);
  expect(currentEffectiveIceStrength(state, f.concealed)).toBe(
    baseConcealed - 2,
  );
  const enteringRef = state.cardInstances[f.offsite]!.publicInstallation;
  expect(enteringRef).toBeDefined();
  expect(enteringRef).not.toBe(f.offsite);
  expect(enteringRef).not.toBe(state.cardInstances[f.rd]!.publicInstallation);
  rd.ice = rd.ice.filter((id) => id !== f.rd).concat(f.offsite);
  remote.ice = remote.ice.filter((id) => id !== f.offsite).concat(f.rd);
  state.cardInstances[f.rd]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: remote.id,
  };
  state.cardInstances[f.offsite]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: rd.id,
  };
  expect(currentEffectiveIceStrength(state, f.rd)).toBe(baseRd);
  expect(currentEffectiveIceStrength(state, f.offsite)).toBe(baseOther - 2);
  expect(
    rdView(state, "runner").ice.find((card) => card.instanceId === enteringRef)
      ?.effectiveRunQuote?.effectiveStrength,
  ).toBe(baseOther - 2);
  expect(
    rdView(state, "runner").ice.some(
      (card) => !card.known && card.definitionId === undefined,
    ),
  ).toBe(true);
});

it("does not apply after a failed HQ run or offer an unaffordable Prep", () => {
  const noCredit = statusReportFixture({ credits: 0 });
  expect(
    getLegalActions(noCredit.state, "runner").some(
      (a) => a.source === noCredit.events[0],
    ),
  ).toBe(false);
  const f = statusReportFixture({ blockedHq: true, credits: 1 });
  let run = playStatusReport(f.state, f.events[0]!);
  if (run.activeSide === "corp")
    run = apply(run, "corp", (a) => a.type === "decline_rez");
  expect(run.run?.encounteredIceId).toBe(f.hq);
  const ended = apply(run, "runner", (a) => a.type === "continue_run");
  expect(ended.run).toBeUndefined();
  expect(ended.runnerTurnFlags?.successfulHqRunThisTurn).not.toBe(true);
  expect(statuses(ended, "runner")).toEqual([]);
  expect(currentEffectiveIceStrength(ended, f.rd)).toBe(
    currentEffectiveIceStrength(f.state, f.rd),
  );
  verify(f.state, ended);
});

it("a real Siren redirection succeeds on its actual fort rather than reporting an HQ success", () => {
  const f = statusReportFixture();
  const siren = addRezzedCorpRootForTest(
    f.state,
    132,
    "r2",
    "status-report-siren",
  );
  f.state.corp.credits = 10;
  const offered = playStatusReport(f.state, f.events[0]!);
  expect(offered.pendingChoice?.source).toContain("corp.start_of_run_redirect");
  const redirected = applyChoice(offered, "corp", `redirect_${siren}`);
  expect(redirected.run?.attackedServerId).toBe("r2");
  expect(redirected.run?.successfulRunFortIceStrengthReduction).toBeUndefined();
  expect(redirected.runnerTurnFlags?.successfulHqRunThisTurn).not.toBe(true);
  expect(
    redirected.temporaryFortIceStrengthModifiersUntilEndOfTurn,
  ).toBeUndefined();
  expect(
    getLegalActions(redirected, "runner").some((a) => a.type === "access_card"),
  ).toBe(true);
  verify(f.state, redirected);
});
