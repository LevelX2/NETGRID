import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  mediaWipeFixture,
  offer,
  remove,
  wipe,
} from "./fixture";

it("pays exactly six before mandatory draw with no click and removes two counters from one pool distinctly", () => {
  const f = mediaWipeFixture();
  const action = offer(
    f.state,
    "corp",
    (a) => a.source === f.source && a.type === "play_operation",
  );
  expect(action.costs).toEqual([{ clicks: 0, credits: 6 }]);
  expect(f.state.corp.clicks).toBe(3);
  const opened = apply(f.state, action);
  expect(opened.corp.clicks).toBe(3);
  expect(opened.corp.credits).toBe(0);
  expect(opened.corp.rd).toHaveLength(2);
  expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
  const skivvis = opened.pendingChoice!.options.filter(
    (o) => o.metadata?.optionKind === "skivviss",
  );
  expect(skivvis).toHaveLength(2);
  const cleared = remove(opened, ...skivvis.map((o) => o.id));
  expect(cleared.purgeableRunnerVirusCounters?.corp).toEqual({ thought: 1 });
  expect(cleared.cardInstances[f.ice]?.counters?.virus).toBe(1);
  expect(cleared.timingPoint).toBe("corp_draw.mandatory_draw");
  const drawn = apply(
    cleared,
    offer(cleared, "corp", (a) => a.type === "mandatory_draw"),
  );
  expect(drawn.corp.rd).toHaveLength(1);
  expect(drawn.winner).toBeFalsy();
  expect(drawn.corp.clicks).toBe(3);
  assertReplay(f.state, drawn);
});

it("rejects a five-credit start and allows the separate normal zero-credit one-click route", () => {
  const short = mediaWipeFixture({ credits: 5 });
  const rich = mediaWipeFixture();
  const missing = offer(
    rich.state,
    "corp",
    (a) => a.type === "play_operation" && a.source === rich.source,
  );
  expect(
    getLegalActions(short.state, "corp").some(
      (a) => a.type === "play_operation" && a.source === short.source,
    ),
  ).toBe(false);
  const hash = hashState(short.state);
  expect(
    applyAction(short.state, {
      matchId: short.state.matchId,
      side: "corp",
      clientKnownStateVersion: short.state.stateVersion,
      actionId: missing.actionId,
    }).ok,
  ).toBe(false);
  expect(hashState(short.state)).toBe(hash);
  const normal = mediaWipeFixture({ credits: 0, main: true });
  const action = offer(
    normal.state,
    "corp",
    (a) => a.source === normal.source && a.type === "play_operation",
  );
  expect(action.costs).toEqual([{ clicks: 1, credits: 0 }]);
  const opened = apply(normal.state, action);
  const targets = opened.pendingChoice!.options;
  const thought = targets.find((o) => o.metadata?.optionKind === "thought")!;
  const ice = targets.find((o) => o.metadata?.optionKind === "virus")!;
  const invalid = applyAction(opened, {
    matchId: opened.matchId,
    side: "corp",
    clientKnownStateVersion: opened.stateVersion,
    actionId: offer(opened, "corp", (a) => a.type === "resolve_choice")
      .actionId,
    selectedChoices: {
      choiceId: opened.pendingChoice!.choiceId,
      selectedOptionIds: [thought.id, thought.id],
    },
  });
  expect(invalid.ok).toBe(false);
  const cleared = remove(opened, thought.id, ice.id);
  expect(cleared.corp.clicks).toBe(normal.state.corp.clicks - 1);
  expect(cleared.corp.credits).toBe(0);
  expect(cleared.purgeableRunnerVirusCounters?.corp).toEqual({ skivviss: 2 });
  expect(cleared.cardInstances[normal.ice]?.counters?.virus).toBeUndefined();
  assertReplay(normal.state, cleared);
});

it("explicitly permits choosing zero without discarding any unselected virus", () => {
  const f = mediaWipeFixture({ credits: 0, main: true });
  const opened = wipe(f.state, f.source);
  const left = remove(opened);
  expect(left.purgeableRunnerVirusCounters).toEqual(
    f.state.purgeableRunnerVirusCounters,
  );
  expect(left.cardInstances[f.ice]?.counters?.virus).toBe(1);
  expect(left.corp.archives).toContain(f.source);
  assertReplay(f.state, left);
});
