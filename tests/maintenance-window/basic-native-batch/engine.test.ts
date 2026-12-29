import { describe, expect, it } from "vitest";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { applyAction } from "../../../packages/engine/src/index";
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
  offered,
  operation,
  rezFixture,
  scoreFixture,
  scoreCorpAgendaForTest,
} from "./fixture";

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
      expect(state.pendingChoice?.options.map((o) => o.value).sort()).toEqual([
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
      expect(state.pendingChoice?.options.map((o) => o.value).sort()).toEqual([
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
describe("649 Switch It On, Please native paid rez", () => {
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
      const publicRef = publicInstallationOf(after, target);
      const runnerIce = getPlayerView(after, "runner").servers.flatMap((s) => s.ice);
      expect(runnerIce.find((c) => c.instanceId === publicRef)).toMatchObject({
        known: true,
        definitionId: definitionId(title),
        rezzed: true,
      });
      expect(runnerIce.some((c) => c.instanceId === target)).toBe(false);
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
