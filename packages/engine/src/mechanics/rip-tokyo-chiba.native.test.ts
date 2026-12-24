import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { maxHandSize } from "../ability-engine/effective-values";
import {
  apply,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  tokyoChibaFixture,
  tokyoDrawOffer,
} from "../../../../tests/cards/tokyo-chiba/fixture";

function replay(
  base: ReturnType<typeof tokyoChibaFixture>["state"],
  out: typeof base,
) {
  expect(
    replayEvents(base, out.eventLog.slice(base.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(out));
}

it("correctly pays four credits, replaces The Wasteland, then draws three private cards in Stack order at no credit cost", () => {
  const f = tokyoChibaFixture();
  expect(f.state.runner.credits).toBe(0);
  expect(maxHandSize(f.before, "runner")).toBe(4);
  expect(maxHandSize(f.state, "runner")).toBe(5);
  expect(f.state.runner.heap).toContain(f.earlier);
  const legal = getLegalActions(f.state, "runner").find(
    tokyoDrawOffer(f.source),
  )!;
  expect(legal.costs).toEqual([{ clicks: 1 }]);
  expect(legal.runnerActivatedDrawQuote).toMatchObject({
    sourceDefinitionId: 1274,
    cost: { clicks: 1, credits: 0 },
  });
  const first = f.state.runner.stack.slice(0, 3);
  const drawn = apply(f.state, "runner", tokyoDrawOffer(f.source));
  expect(drawn.runner.grip.slice(-3)).toEqual(first);
  expect(drawn.runner.stack).toEqual(f.state.runner.stack.slice(3));
  expect(getPlayerView(drawn, "runner").own.gripOrHq.slice(-3).map((card) => card.instanceId)).toEqual(first);
  expect(drawn.runner.stack).toHaveLength(1);
  expect(drawn.runner.credits).toBe(0);
  expect(drawn.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(drawn.runner.clicks).toBeGreaterThan(0);
  expect(getLegalActions(drawn, "runner").some(tokyoDrawOffer(f.source))).toBe(
    false,
  );
  const rejected = applyAction(drawn, {
    matchId: drawn.matchId,
    side: "runner",
    actionId: legal.actionId,
    clientKnownStateVersion: f.state.stateVersion,
    idempotencyKey: "tokyo-old-offer",
  });
  expect(rejected.ok).toBe(false);
  const view = getPlayerView(drawn, "corp");
  for (const id of first)
    expect(JSON.stringify(view.publicEvents.at(-1))).not.toContain(id);
  expect(drawn.pendingChoice).toBeUndefined();
  replay(f.before, drawn);
});

it.each([0, 1])(
  "draws at most the %i cards in Stack and cannot reactivate within the same turn",
  (stackSize) => {
    const f = tokyoChibaFixture({
      stackSize,
      seed: `tokyo-short-${stackSize}`,
    });
    const offer = getLegalActions(f.state, "runner").find(
      tokyoDrawOffer(f.source),
    );
    expect(offer).toBeDefined();

    const out = apply(f.state, "runner", tokyoDrawOffer(f.source));
    expect(out.runner.grip).toHaveLength(
      f.state.runner.grip.length + stackSize,
    );
    expect(out.runner.stack).toHaveLength(0);
    expect(getLegalActions(out, "runner").some(tokyoDrawOffer(f.source))).toBe(
      false,
    );
    replay(f.state, out);
  },
);

it("does not install at three credits and, once live, refreshes next turn without upkeep or Corp trash", () => {
  const low = tokyoChibaFixture({ credits: 3, installed: false });
  expect(
    getLegalActions(low.state, "runner").some(
      (a) => a.type === "install_card" && a.source === low.source,
    ),
  ).toBe(false);
  const f = tokyoChibaFixture();
  f.state.runner.maxHandSize = 20;
  const drawn = apply(f.state, "runner", tokyoDrawOffer(f.source));
  const corp = toCorpTurnFromRunnerMain(drawn);
  expect(
    getLegalActions(corp, "corp").some(
      (a) => a.type === "trash_resource" && a.payload?.resourceId === f.source,
    ),
  ).toBe(false);
  const next = apply(corp, "corp", (a) => a.type === "end_turn");
  expect(next.pendingChoice).toBeUndefined();
  expect(next.runner.credits).toBe(0);
  expect(getLegalActions(next, "runner").some(tokyoDrawOffer(f.source))).toBe(
    true,
  );
  replay(drawn, next);
});
