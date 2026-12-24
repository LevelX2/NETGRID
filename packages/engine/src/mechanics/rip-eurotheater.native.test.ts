import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  applyChoices,
  toCorpTurnFromRunnerMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  eurotheaterFixture,
  euroId,
  otherResource,
} from "../../../../tests/cards/eurotheater/fixture";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";

type State = ReturnType<typeof eurotheaterFixture>["state"];
const search =
  (source: string) => (a: ReturnType<typeof getLegalActions>[number]) =>
    a.source === source &&
    a.type === "activated_card_ability" &&
    a.payload?.cardImplementationSearchFilter === "resource";
function replay(before: State, after: State) {
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}
it("searches any resource once, reveals only the chosen card, and shuffles", () => {
  const f = eurotheaterFixture();
  const opened = apply(f.state, "runner", search(f.source));
  expect(opened.runner.clicks).toBe(f.state.runner.clicks - 1);
  const choice = getPlayerView(opened, "runner").pendingChoice!;
  expect(choice.cardSearchPresentation).toMatchObject({
    selectableFilter: "resource",
    sourceZone: "stack",
  });
  expect(
    choice.options.filter((o) => o.selectable !== false).map((o) => o.value),
  ).toEqual(expect.arrayContaining([f.targets.ordinary, f.targets.cyberpunk]));
  expect(
    choice.options.some(
      (o) =>
        o.selectable !== false &&
        (o.value === f.targets.hardware || o.value === f.targets.program),
    ),
  ).toBe(false);
  expect(getPlayerView(opened, "corp").pendingChoice).toBeUndefined();
  const picked = choice.options.find((o) => o.value === f.targets.ordinary)!;
  const legal = getLegalActions(opened, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  const rejected = applyAction(opened, {
    matchId: opened.matchId,
    side: "runner",
    actionId: legal.actionId,
    clientKnownStateVersion: f.state.stateVersion,
    idempotencyKey: "stale-euro-choice",
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [picked.id],
    },
  });
  expect(rejected.ok).toBe(false);
  const next = applyChoices(opened, "runner", [picked.id]);
  expect(next.runner.grip).toContain(f.targets.ordinary);
  expect(next.runner.stack).toHaveLength(opened.runner.stack.length - 1);
  expect(next.runner.stack.slice().sort()).toEqual(opened.runner.stack.filter((id) => id !== f.targets.ordinary).sort());
  expect(next.cardInstances[f.targets.ordinary]!.zone).toEqual({ side: "runner", zone: "grip" });
  expect(getLegalActions(next, "runner").some(search(f.source))).toBe(false);
  const corpEvent = getPlayerView(next, "corp").publicEvents.at(-1)!;
  expect(corpEvent.publicPayload).toMatchObject({
    searchFilter: "resource",
    revealedCardDefinitionIds: String(otherResource),
  });
  expect(JSON.stringify(corpEvent)).not.toContain(f.targets.hardware);
  expect(JSON.stringify(corpEvent)).not.toContain(f.targets.cyberpunk);
  replay(f.state, next);
  next.runner.maxHandSize = 20;
  const corp = toCorpTurnFromRunnerMain(next);
  const due = apply(corp, "corp", (a) => a.type === "end_turn");
  const following = applyChoices(due, "runner", ["pay"]);
  expect(getLegalActions(following, "runner").some(search(f.source))).toBe(
    true,
  );
  replay(corp, following);
});

it("can fail to find in a private search and still spends the action and shuffles", () => {
  const f = eurotheaterFixture({
    seed: "euro-empty-resources",
    resources: false,
  });
  const opened = apply(f.state, "runner", search(f.source));
  const next = opened.pendingChoice
    ? applyChoices(opened, "runner", [])
    : opened;
  expect(next.runner.grip).toEqual(f.state.runner.grip);
  expect(
    getPlayerView(next, "corp").publicEvents.at(-1)?.publicPayload
      .shufflePerformed,
  ).toBe(true);
  expect(next.runner.stack.slice().sort()).toEqual(
    f.state.runner.stack.slice().sort(),
  );
  expect(next.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(getLegalActions(next, "runner").some(search(f.source))).toBe(false);
  replay(f.state, next);
});

it.each([0, 1])(
  "enforces upkeep and Corp immunity on a Runner with %i credits",
  (credits) => {
    const f = eurotheaterFixture({ seed: `euro-upkeep-${credits}`, credits });
    f.state.runner.tags = 1;
    f.state.runner.maxHandSize = 20;
    const corp = toCorpTurnFromRunnerMain(f.state);
    corp.corp.credits = 10;
    expect(
      getLegalActions(corp, "corp").some(
        (a) =>
          a.type === "trash_resource" && a.payload?.resourceId === f.source,
      ),
    ).toBe(false);
    const opened = apply(corp, "corp", (a) => a.type === "end_turn");
    expect(opened.pendingChoice?.source).toBe("runner_start.territory_upkeep");
    expect(opened.pendingChoice?.options.map((o) => o.id)).toEqual(
      credits ? ["pay", "trash"] : ["trash"],
    );
    const next = applyChoices(opened, "runner", [credits ? "pay" : "trash"]);
    expect(next.runner.credits).toBe(0);
    expect(next.runner.rig.resources.includes(f.source)).toBe(credits === 1);
    expect(next.runner.heap.includes(f.source)).toBe(credits === 0);
    expect(next.pendingChoice).toBeUndefined();
    expect(getLegalActions(next, "runner").some(search(f.source))).toBe(
      credits === 1,
    );
    replay(corp, next);
  },
);

it("trashes the old physical Territory when another copy is installed", () => {
  const f = eurotheaterFixture({ seed: "euro-replacement", credits: 3 });
  const second = "euro-new-copy";
  addRunnerHandCard(f.state, second, euroId);
  const next = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === second,
  );
  expect(next.runner.rig.resources).toContain(second);
  expect(next.runner.rig.resources).not.toContain(f.source);
  expect(next.runner.heap).toContain(f.source);
  expect(
    getPlayerView(next, "corp").publicEvents.at(-1)?.publicPayload
      .territoryReplacedDefinitionIds,
  ).toBe(String(euroId));
  replay(f.state, next);
});
