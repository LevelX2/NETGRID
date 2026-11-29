import "./adapter";
import { describe, expect, it } from "vitest";
import { applyAction } from "../../../packages/engine/src/index";
import { runnerInstallCreditCost } from "../../../packages/engine/src/game/payment/runner-install-cost";
import { toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  assertReplay,
  choice,
  definitionId,
  getLegalActions,
  getPlayerView,
  hashState,
  installCorp,
  moveRunnerCardToGrip,
  offered,
  operation,
  rezFixture,
  runnerInitial,
  runnerCopyToGrip,
  scoreFixture,
  scoreCorpAgendaForTest,
} from "./fixture";

describe("647 Rig Doctor native hand install", () => {
  it("quotes and pays the reduced credit price once, preserving click and MU", () => {
    const before = runnerInitial(),
      id = moveRunnerCardToGrip(before, definitionId("Corrosion"));
    const install = offered(
      before,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
    const after = apply(before, install);
    expect(install.costs[0]!.credits).toBe(runnerInstallCreditCost(before, id));
    expect(after.runner.credits).toBe(
      before.runner.credits - install.costs[0]!.credits!,
    );
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expect(after.runner.memoryUsed).toBe(before.runner.memoryUsed + 1);
    expect(after.runner.rig.programs).toContain(id);
    assertReplay(before, after);
  });
  it("does not discount hardware, resources, stack or heap prices", () => {
    const state = runnerInitial(),
      id = moveRunnerCardToGrip(state, definitionId("Corrosion"));
    const discounted = runnerInstallCreditCost(state, id);
    state.runner.grip = state.runner.grip.filter((x) => x !== id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    expect(runnerInstallCreditCost(state, id)).toBe(discounted + 1);
    state.runner.stack = state.runner.stack.filter((x) => x !== id);
    state.runner.heap.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    expect(runnerInstallCreditCost(state, id)).toBe(discounted + 1);
    const doctor = runnerCopyToGrip(state, 647);
    expect(runnerInstallCreditCost(state, doctor)).toBe(2);
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "install_card" && a.source === doctor,
      ),
    ).toBe(false);
  });
  it("floors a free program at zero and preserves the actual daemon hosting rule", () => {
    let state = runnerInitial();
    const imp = moveRunnerCardToGrip(state, definitionId("Imp"));
    expect(runnerInstallCreditCost(state, imp)).toBe(0);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === imp,
      ),
    );
    const program = moveRunnerCardToGrip(state, definitionId("Corrosion")),
      before = structuredClone(state);
    const action = offered(
      before,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === program &&
        a.payload?.hostOnCardId === imp,
    );
    expect(action.costs).toEqual([{ clicks: 1, credits: 2 }]);
    const after = apply(before, action);
    expect(after.cardInstances[program]?.hostedOn).toBe(imp);
    expect(after.runner.credits).toBe(before.runner.credits - 2);
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expect(after.runner.memoryUsed).toBe(before.runner.memoryUsed);
    assertReplay(before, after);
  });
  it("resolves Hijack's real hand-install choice with the reduced price and returns unused temporary credits", () => {
    let state = runnerInitial();
    moveRunnerCardToGrip(state, definitionId("Corrosion"));
    const eventId = moveRunnerCardToGrip(state, definitionId("Hijack"));
    state.runner.credits = 1;
    const before = structuredClone(state);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "play_event" && a.source === eventId,
      ),
    );
    expect(state.pendingChoice?.source).toContain(
      "pro018_grip_install_temporary_credits",
    );
    const option = state.pendingChoice!.options.find(
      (option) =>
        typeof option.value === "string" &&
        state.cardInstances[option.value]?.definitionId ===
          definitionId("Corrosion"),
    )!;
    expect(option).toBeDefined();
    state = choice(state, option.id);
    expect(state.runner.credits).toBe(0);
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      temporaryCreditsSpent: 2,
      temporaryCreditsReturned: 1,
      installCostPaid: 0,
    });
    assertReplay(before, state);
  });
});
describe("648 Generational Project native score", () => {
  it.each([0, 1, 2, 3])(
    "chooses exactly %s before revealing any R&D card",
    (amount) => {
      const before = scoreFixture();
      let state = apply(
        before,
        offered(before, "corp", (a) => a.type === "score_agenda"),
      );
      expect(state.corp.hq).toHaveLength(before.corp.hq.length);
      expect(state.pendingChoice?.options.map((o) => o.value)).toEqual([
        0, 1, 2, 3,
      ]);
      state = choice(state, `draw_${amount}`);
      expect(state.corp.hq.length).toBe(before.corp.hq.length + amount);
      expect(state.corp.rd.length).toBe(before.corp.rd.length - amount);
      expect(state.corp.clicks).toBe(before.corp.clicks);
      assertReplay(before, state);
    },
  );
  it.each([0, 1, 2])(
    "retains all four choices at %s cards in R&D; an excessive selected draw decks out",
    (rdCount) => {
      const before = scoreFixture(rdCount);
      let state = apply(
        before,
        offered(before, "corp", (a) => a.type === "score_agenda"),
      );
      expect(state.pendingChoice?.options.map((o) => o.value)).toEqual([
        0, 1, 2, 3,
      ]);
      state = choice(state, "draw_3");
      expect(state.winner).toBe("runner");
      expect(state.phase).toBe("game_over");
      assertReplay(before, state);
    },
  );
  it("rejects missing, too many, unknown and out of range selections atomically", () => {
    const before = scoreFixture(),
      state = apply(
        before,
        offered(before, "corp", (a) => a.type === "score_agenda"),
      );
    const action = offered(state, "corp", (a) => a.type === "resolve_choice"),
      hash = hashState(state);
    for (const ids of [[], ["draw_0", "draw_1"], ["draw_4"], ["missing"]]) {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId: state.pendingChoice!.choiceId,
          selectedOptionIds: ids,
        },
      });
      expect(result.ok).toBe(false);
      expect(hashState(state)).toBe(hash);
    }
  });
  it.each([0, 1, 2, 3])(
    "uses the normal victory checkpoint before optional draw at seven points (%s cards in R&D)",
    (rdCount) => {
      const before = scoreFixture(rdCount);
      scoreCorpAgendaForTest(before, definitionId("Main-Office Relocation"));
      expect(getPlayerView(before, "corp").own.agendaPoints).toBe(3);
      const after = apply(
        before,
        offered(before, "corp", (a) => a.type === "score_agenda"),
      );
      expect(getPlayerView(after, "corp").own.agendaPoints).toBe(7);
      expect(after.winner).toBe("corp");
      expect(after.gameEndReason).toBe("agenda_points");
      expect(after.corp.rd.length).toBe(before.corp.rd.length);
      expect(after.corp.hq.length).toBe(before.corp.hq.length);
      expect(getLegalActions(after, "corp")).toEqual([]);
      expect(getLegalActions(after, "runner")).toEqual([]);
      assertReplay(before, after);
    },
  );
  it("passes the chosen draw as one real Strategic Planning Group transaction", () => {
    let state = installCorp(
      scoreFixture(),
      definitionId("Strategic Planning Group"),
      "new_remote",
    );
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) =>
          a.type === "rez_card" &&
          state.cardInstances[a.source]?.definitionId ===
            definitionId("Strategic Planning Group"),
      ),
    );
    const before = structuredClone(state);
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "score_agenda"),
    );
    state = choice(state, "draw_3");
    expect(state.pendingCorpDraw).toMatchObject({
      baseDrawCount: 3,
      replacementDrawCount: 1,
    });
    expect(state.pendingCorpDraw?.drawnCardIds).toHaveLength(4);
    expect(state.pendingChoice?.options).toHaveLength(4);
    expect(state.corp.hq.length).toBe(before.corp.hq.length);
    state = choice(state, state.pendingChoice!.options[0]!.id);
    expect(state.pendingCorpDraw).toBeUndefined();
    expect(state.corp.hq.length).toBe(before.corp.hq.length + 3);
    assertReplay(before, state);
  });
  it("does not trigger the Corp draw when stolen through a real remote run", () => {
    let state = toRunnerTurnFromCorpMain(scoreFixture());
    const before = structuredClone(state),
      server = state.corp.servers.find((s) =>
        s.root.some((id) => state.cardInstances[id]?.definitionId === 648),
      )!;
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === server.id,
      ),
    );
    for (
      let step = 0;
      step < 12 &&
      !state.runner.scoreArea.some(
        (id) => state.cardInstances[id]?.definitionId === 648,
      );
      step++
    ) {
      const action = getLegalActions(state, state.activeSide).find((a) =>
        ["steal_agenda", "access_card", "continue_run", "decline_rez"].includes(
          a.type,
        ),
      );
      if (!action)
        throw new Error(
          `Native steal progression missing at ${state.timingPoint}`,
        );
      state = apply(state, action);
    }
    expect(
      state.runner.scoreArea.some(
        (id) => state.cardInstances[id]?.definitionId === 648,
      ),
    ).toBe(true);
    expect(getPlayerView(state, "runner").own.agendaPoints).toBe(4);
    expect(state.corp.hq.length).toBe(before.corp.hq.length);
    expect(state.corp.rd).toEqual(before.corp.rd);
    expect(
      state.pendingChoice?.source.startsWith("scored_agenda.score_draw:"),
    ).not.toBe(true);
    assertReplay(before, state);
  });
});
describe("649 Work Order native paid rez", () => {
  it.each([
    ["Wall of Static", 0, 0],
    ["Cerberus", 8, 8],
  ] as const)(
    "rezzes %s for %s available credits with a single operation click",
    (title, credits, paid) => {
      const before = rezFixture(title, credits),
        action = operation(before)!;
      expect(action).toBeDefined();
      expect(action.costs).toEqual([{ clicks: 1, credits: 0 }]);
      const after = apply(before, action),
        target = String(action.payload!.targetCardId);
      expect(after.cardInstances[target]!.rezzed).toBe(true);
      expect(after.cardInstances[target]!.faceup).toBe(true);
      expect(after.corp.credits).toBe(credits - paid);
      expect(after.corp.clicks).toBe(before.corp.clicks - 1);
      expect(after.corp.archives).toContain(action.source);
      expect(after.run).toBeUndefined();
      expect(
        getPlayerView(after, "runner")
          .servers.flatMap((s) => s.ice)
          .find((c) => c.instanceId === target)?.known,
      ).toBe(true);
      assertReplay(before, after);
    },
  );
  it("has no operation offer without a fully affordable unrezzed own installed target", () => {
    const state = rezFixture("Cerberus", 7);
    expect(operation(state)).toBeUndefined();
    state.corp.credits = 8;
    const action = operation(state)!;
    expect(action).toBeDefined();
    state.cardInstances[String(action.payload!.targetCardId)]!.rezzed = true;
    expect(operation(state)).toBeUndefined();
  });
  it("preserves Glacier's mandatory agenda-point cost, including loss of that payment authority", () => {
    const state = rezFixture("Glacier", 0);
    expect(operation(state)).toBeUndefined();
    scoreCorpAgendaForTest(state, definitionId("Main-Office Relocation"));
    const before = structuredClone(state),
      action = operation(before)!;
    expect(action.payload?.agendaPointCost).toBe(1);
    const after = apply(before, action);
    expect(getPlayerView(after, "corp").own.agendaPoints).toBe(2);
    expect(after.corp.credits).toBe(0);
    expect(
      after.cardInstances[String(action.payload?.targetCardId)]?.rezzed,
    ).toBe(true);
    assertReplay(before, after);
  });
  it.each([0, 1, 3, 6])(
    "pays exactly the discounted complete Digiconda X=%s quote and preserves the selected strength",
    (value) => {
      const before = rezFixture("Digiconda", 3 + value),
        action = offered(
          before,
          "corp",
          (a) =>
            a.type === "play_operation" &&
            a.payload?.variableRezValue === value,
        );
      const ids = getLegalActions(before, "corp")
        .filter((a) => a.type === "play_operation")
        .map((a) => a.actionId);
      expect(new Set(ids).size).toBe(ids.length);
      expect(action.payload?.operationRezCreditCost).toBe(3 + value);
      const after = apply(before, action),
        target = String(action.payload?.targetCardId);
      expect(after.corp.credits).toBe(0);
      expect(after.cardInstances[target]?.variableIceState).toMatchObject({
        value,
        strength: value,
        family: "x_strength",
      });
      assertReplay(before, after);
    },
  );
  it.each(["side", "version", "payment", "target"])(
    "rejects current %s drift without mutation",
    (drift) => {
      const state = rezFixture("Cerberus", 8),
        action = operation(state)!;
      if (drift === "payment") state.corp.credits = 7;
      if (drift === "target")
        state.cardInstances[String(action.payload!.targetCardId)]!.controller =
          "runner";
      const hash = hashState(state);
      const result = applyAction(state, {
        matchId: state.matchId,
        side: drift === "side" ? "runner" : "corp",
        actionId: action.actionId,
        clientKnownStateVersion:
          state.stateVersion - (drift === "version" ? 1 : 0),
      });
      expect(result.ok).toBe(false);
      expect(hashState(state)).toBe(hash);
    },
  );
});
