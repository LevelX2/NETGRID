import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { payMaintenanceEntryCost } from "../../../packages/engine/src/mechanics/maintenance-state";
import { resolveMaintenanceEntryCreditRewards } from "../../../packages/engine/src/game/economy/maintenance-entry-credit-rewards";
import {
  installRunnerProgramForTest,
  putCorpRootInRemote,
  scoreRunnerAgendaForTest,
  toRunnerTurnFromCorpMain,
  putCorpIceCopyOnServer,
  scoreCorpAgendaForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  choose,
  chooseValue,
  openModes,
  offer,
} from "../modal-ice/fixture";
import { liquidityCorpMain, liquidityEncounter } from "./fixture";
import { enterEncounterFromMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";

describe("Liquidity Release's first maintenance entry each turn", () => {
  it("keeps the normal 3-credit score through a genuine score action", () => {
    const { state: before } = liquidityCorpMain(659, 0);
    const agenda = putCorpRootInRemote(before, 638);
    before.cardInstances[agenda]!.advancementCounters = 4;
    const after = apply(
      before,
      offer(before, "corp", "score_agenda", (a) => a.source === agenda),
    );
    expect(after.corp.credits).toBe(before.corp.credits + 3);
    expect(after.corp.scoreArea).toContain(agenda);
    expect(getPlayerView(after, "corp").own.agendaPoints).toBe(
      getPlayerView(before, "corp").own.agendaPoints + 2,
    );
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  });
  it("uses the same first-entry owner for an own Node during the Corp turn", () => {
    const { state } = liquidityCorpMain();
    const node = putCorpRootInRemote(state, 674);
    state.cardInstances[node]!.rezzed = true;
    state.cardInstances[node]!.faceup = true;
    const action = getLegalActions(state, "corp")[0]!;
    const credits = state.corp.credits;
    payMaintenanceEntryCost(state, node);
    resolveMaintenanceEntryCreditRewards(state, action);
    expect(state.corp.credits).toBe(credits + 2);
    expect(state.maintenanceEntryThisTurn?.controllers).toEqual(["corp"]);
  });
  it("a Runner overload neither pays the Corp nor consumes the first own overload", () => {
    const fixture = liquidityCorpMain();
    const state = toRunnerTurnFromCorpMain(fixture.state);
    const program = installRunnerProgramForTest(state, 660);
    state.cardInstances[program]!.rezzed = true;
    payMaintenanceEntryCost(state, program);
    expect(state.pendingMaintenanceEntryCreditRewards).toBeUndefined();
    state.cardInstances[fixture.source]!.rezzed = true;
    payMaintenanceEntryCost(state, fixture.source);
    expect(state.pendingMaintenanceEntryCreditRewards?.remaining).toHaveLength(
      1,
    );
  });
  it("uses ordinary credit-forfeit debt for the automatic reward", () => {
    const { state: before } = liquidityEncounter();
    before.actionEconomy = { corpCreditForfeitDebt: { remaining: 1 } };
    const after = choose(openModes(before), "maintenance");
    expect(after.corp.credits).toBe(before.corp.credits + 1);
    expect(after.actionEconomy?.corpCreditForfeitDebt).toBeUndefined();
  });
  it("pays again after genuine turn changes and a normal repair", () => {
    const { state: before, source } = liquidityEncounter();
    let state = choose(openModes(before), "maintenance");
    state = choose(state, "end_run");
    while (state.runner.clicks > 0)
      state = apply(state, offer(state, "runner", "gain_credit"));
    state = apply(state, offer(state, "runner", "end_turn"));
    state = apply(state, offer(state, "corp", "mandatory_draw"));
    const repairCredits = state.corp.credits;
    state = apply(
      state,
      offer(state, "corp", "repair_card", (a) => a.source === source),
    );
    expect(state.corp.credits).toBe(repairCredits - 2);
    while (state.corp.clicks > 0)
      state = apply(state, offer(state, "corp", "gain_credit"));
    state = apply(state, offer(state, "corp", "end_turn"));
    while (state.pendingChoice?.source === "discard_phase")
      state = choose(state, state.pendingChoice.options[0]!.id);
    state = apply(
      state,
      offer(state, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
    );
    state = enterEncounterFromMovementWindow(state);
    const nextCredits = state.corp.credits;
    state = choose(openModes(state), "maintenance");
    expect(state.corp.credits).toBe(nextCredits + 2);
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
  it("ignores a Runner card's overload and agendas in the Runner score area", () => {
    const fixture = liquidityCorpMain(659, 0);
    scoreRunnerAgendaForTest(fixture.state, 638);
    let state = toRunnerTurnFromCorpMain(fixture.state);
    const program = installRunnerProgramForTest(state, 660);
    state.cardInstances[program]!.rezzed = true;
    const credits = state.corp.credits;
    payMaintenanceEntryCost(state, program);
    expect(state.pendingMaintenanceEntryCreditRewards).toBeUndefined();
    state.cardInstances[fixture.source]!.rezzed = true;
    payMaintenanceEntryCost(state, fixture.source);
    expect(state.pendingMaintenanceEntryCreditRewards).toBeUndefined();
    expect(state.corp.credits).toBe(credits);
    expect(state.maintenanceEntryThisTurn?.controllers).toEqual([
      "runner",
      "corp",
    ]);
  });
  it("does not consume or pay a reward on a stale overload submission", () => {
    const { state: before } = liquidityEncounter();
    const modes = openModes(before);
    const action = offer(modes, "corp", "resolve_choice");
    const after = choose(modes, "maintenance");
    const replayed = applyAction(after, {
      matchId: after.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: modes.stateVersion,
      selectedChoices: {
        choiceId: modes.pendingChoice!.choiceId,
        selectedOptionIds: ["maintenance"],
      },
    });
    expect(replayed.ok).toBe(false);
    if (!replayed.ok) expect(replayed.error.code).toBe("ERR_STALE_STATE");
    expect(after.corp.credits).toBe(before.corp.credits + 2);
  });
  it.each([0, 1, 2, 3])(
    "pays once for each of %s scored copies through a real Iris overload",
    (copies) => {
      const { state: before, source } = liquidityEncounter(659, copies);
      const credits = before.corp.credits;
      const after = choose(openModes(before), "maintenance");
      expect(after.corp.credits).toBe(credits + 2 * copies);
      expect(after.cardInstances[source]!.maintenance).toBe(true);
      expect(after.pendingChoice?.source).toBe("printed_subroutine.payment");
      expect(after.pendingMaintenanceEntryCreditRewards).toBeUndefined();
      const replay = replayEvents(
        before,
        after.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(after));
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(after, side);
        expect((side === "corp" ? view.own : view.opponent).credits).toBe(
          after.corp.credits,
        );
        expect(JSON.stringify(view)).not.toContain(
          "pendingMaintenanceEntryCreditRewards",
        );
      }
    },
  );
  it("does not trigger for the basic mode or for derez", () => {
    const { state: before, source } = liquidityEncounter();
    const after = choose(openModes(before), "normal");
    expect(after.corp.credits).toBe(before.corp.credits);
    expect(after.maintenanceEntryThisTurn).toBeUndefined();
    after.cardInstances[source]!.rezzed = false;
    const action = offer(after, "runner", "resolve_choice");
    resolveMaintenanceEntryCreditRewards(after, action);
    expect(after.corp.credits).toBe(before.corp.credits);
  });
  it("cannot pay a repeated shutdown and repair does not reset the same-turn first event", () => {
    const { state: before, source } = liquidityEncounter();
    const state = choose(openModes(before), "maintenance");
    expect(() => payMaintenanceEntryCost(state, source)).toThrow(
      "maintenance_cost_source_unavailable",
    );
    delete state.cardInstances[source]!.maintenance;
    payMaintenanceEntryCost(state, source);
    expect(state.pendingMaintenanceEntryCreditRewards).toBeUndefined();
    const second = putCorpIceCopyOnServer(state, "rd", 659);
    state.cardInstances[second]!.rezzed = true;
    payMaintenanceEntryCost(state, second);
    expect(state.pendingMaintenanceEntryCreditRewards).toBeUndefined();
  });
  it("recognizes the first entry even before an agenda is scored", () => {
    const { state, source } = liquidityEncounter(659, 0);
    payMaintenanceEntryCost(state, source);
    scoreCorpAgendaForTest(state, 638);
    delete state.cardInstances[source]!.maintenance;
    payMaintenanceEntryCost(state, source);
    expect(state.pendingMaintenanceEntryCreditRewards).toBeUndefined();
  });
  it("the first entry in the next turn pays again", () => {
    const { state: before, source } = liquidityEncounter();
    const state = choose(openModes(before), "maintenance");
    state.turnSerial! += 1;
    delete state.cardInstances[source]!.maintenance;
    payMaintenanceEntryCost(state, source);
    expect(state.pendingMaintenanceEntryCreditRewards?.remaining).toHaveLength(
      1,
    );
  });
  it("preserves Iris' exact payment choice across Investment Firm and resolves both agenda copies", () => {
    const { state: before, firmId } = liquidityEncounter(659, 2, true);
    let state = choose(openModes(before), "maintenance");
    expect(state.pendingChoice?.source).toContain(
      "investment_firm.credit_gain:",
    );
    expect(state.activeSide).toBe("corp");
    expect(
      state.pendingMaintenanceEntryCreditRewards?.suspendedChoice?.source,
    ).toBe("printed_subroutine.payment");
    state = choose(state, "redirect_2");
    expect(state.pendingChoice?.source).toContain(
      "investment_firm.credit_gain:",
    );
    state = choose(state, "redirect_0");
    expect(state.pendingChoice?.source).toBe("printed_subroutine.payment");
    expect(state.activeSide).toBe("runner");
    expect(
      state.pendingChoice?.options[0]?.subroutineModeQuote?.stateVersion,
    ).toBe(state.stateVersion);
    expect(state.pendingChoice?.stateVersion).toBe(state.stateVersion);
    expect(state.corp.credits).toBe(before.corp.credits + 2);
    expect(state.cardInstances[firmId!]!.counters?.recurring_credit).toBe(4);
    state = choose(state, "end_run");
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
  it("makes the overload income available to the following Argus trace", () => {
    const { state: before } = liquidityEncounter(658);
    before.corp.credits = 0;
    const state = choose(openModes(before), "maintenance");
    expect(state.corp.credits).toBe(2);
    expect(() => chooseValue(state, 2)).not.toThrow();
  });
  it.each([
    ["modern_open", 6],
    ["classic_blind", 4],
    ["classic_blind_corp_ties", 4],
  ] as const)(
    "recomputes %s bids without exceeding the printed limit",
    (profile, maximum) => {
      const { state: before } = liquidityEncounter(658, 3);
      before.traceRulesProfile = profile;
      before.corp.credits = 0;
      const state = choose(openModes(before), "maintenance");
      expect(state.corp.credits).toBe(6);
      expect(state.trace?.corpBidMax).toBe(maximum);
      expect(state.pendingChoice?.options.at(-1)?.value).toBe(maximum);
    },
  );
  it("refreshes the paid Argus trace after Investment Firm returns its income to the pool", () => {
    const { state: before } = liquidityEncounter(658, 1, true);
    before.corp.credits = 0;
    let state = choose(openModes(before), "maintenance");
    state = choose(state, "redirect_0");
    expect(state.corp.credits).toBe(2);
    expect(() => chooseValue(state, 2)).not.toThrow();
  });
});
