import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  replayEvents,
  hashState,
} from "../../index";
import {
  apply,
  applyChoice,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  weaselFixture,
  weasel,
} from "../../../../../tests/cards/weasel/fixture";
function begin(f: ReturnType<typeof weaselFixture>) {
  f.state.corp.clicks = 0;
  return apply(f.state, "corp", (a) => a.type === "end_turn");
}
it.each([
  [1, 5, 1],
  [2, 5, 2],
  [3, 1, 1],
  [3, 0, 0],
])(
  "looks with %s copies at %s stack cards, showing only %s in order",
  (copies, limit, count) => {
    const f = weaselFixture({ copies, limit });
    const on = begin(f);
    expect(on.runner.stack).toEqual(f.state.runner.stack);
    if (!count) {
      expect(on.pendingChoice).toBeUndefined();
      return;
    }
    expect(getPlayerView(on, "corp").pendingChoice).toBeUndefined();
    const actor = getPlayerView(on, "runner").pendingChoice!;
    expect(
      actor.options.filter((x) => x.selectable === false).map((x) => x.value),
    ).toEqual(f.state.runner.stack.slice(0, count));
    expect(actor.options[0]?.card?.definitionId).toBe(213);
    const done = applyChoice(on, "runner", "done");
    expect(done.runner.stack).toEqual(f.state.runner.stack);
    expect(done.randomCounter).toBe(f.state.randomCounter);
    expect(
      getPlayerView(done, "runner").own.runnerStackPreview?.map(
        (c) => c.instanceId,
      ),
    ).toEqual(f.state.runner.stack.slice(0, count));
    expect(getPlayerView(done, "corp").own.runnerStackPreview).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      const log = getPlayerView(done, side).publicEvents.at(-1);
      expect(log?.publicPayload).toMatchObject({
        sourceDefinitionId: weasel,
        runnerInspectionZone: "stack",
        runnerInspectionCount: count,
      });
      expect(JSON.stringify(log)).not.toContain(f.top);
    }
    const drawn = apply(done, "runner", (a) => a.type === "draw_card");
    expect(drawn.runner.grip).toContain(f.top);
    expect(drawn.runner.stack).toEqual(done.runner.stack.slice(1));
    expect(drawn.runner.grip).toEqual([...done.runner.grip, f.top]);
    expect(drawn.cardInstances[f.top]!.zone).toEqual({ side: "runner", zone: "grip" });
    expect(
      getPlayerView(drawn, "runner").own.runnerStackPreview,
    ).toBeUndefined();
    expect(
      replayEvents(f.state, drawn.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(drawn));
  },
);
it("reduces future preview after a paid Corp trash and never reveals anything to the Corp", () => {
  const f = weaselFixture({ copies: 2 });
  const a = getLegalActions(f.state, "corp").find(
    (a) => a.source === f.weaselIds[1] && a.type === "trigger_ability",
  )!;
  expect(a.costs).toEqual([{ clicks: 1, credits: 1 }]);
  const removed = apply(f.state, "corp", (b) => b.actionId === a.actionId);
  expect(removed.runner.heap).toContain(f.weaselIds[1]);
  const on = begin({ ...f, state: removed });
  expect(
    on.pendingChoice?.options.filter((o) => o.selectable === false),
  ).toHaveLength(1);
  expect(getPlayerView(on, "corp").pendingChoice).toBeUndefined();
});
it("can inspect the stack before Chuck shows HQ without sending stack identities to the Corp or losing the preview", () => {
  const f = weaselFixture({ chuck: true });
  const order = begin(f);
  const option = order.pendingChoice!.options.find(
    (o) => o.value === f.weaselIds[0],
  )!;
  const stack = applyChoice(order, "runner", option.id);
  const select = applyChoice(stack, "runner", "done");
  expect(select.pendingChoice?.side).toBe("corp");
  expect(getPlayerView(select, "corp").own.runnerStackPreview).toBeUndefined();
  const hq = applyChoices(select, "corp", [`card_${f.hiddenAgenda}`]);
  const finish = applyChoice(hq, "runner", "done");
  expect(finish.pendingChoice).toBeUndefined();
  expect(
    getPlayerView(finish, "runner").own.runnerStackPreview?.[0]?.instanceId,
  ).toBe(f.top);
  expect(finish.runner.stack).toEqual(f.state.runner.stack);
});
