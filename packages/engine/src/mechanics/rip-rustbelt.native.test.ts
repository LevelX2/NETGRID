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
  rustbeltFixture,
  rustbeltId,
  secondHardwareId,
} from "../../../../tests/cards/rustbelt/fixture";
import { euroId } from "../../../../tests/cards/eurotheater/fixture";

const match =
  (source: string, filter: "resource" | "hardware") =>
  (a: ReturnType<typeof getLegalActions>[number]) =>
    a.type === "activated_card_ability" &&
    a.source === source &&
    a.payload?.cardImplementationSearchFilter === filter;
function replay(
  before: ReturnType<typeof rustbeltFixture>["state"],
  after: typeof before,
) {
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}
it("replaces the prior Territory, then binds the new hardware-only search independently", () => {
  const f = rustbeltFixture({ alreadyInstalled: false });
  const oldSearch = apply(f.state, "runner", match(f.source, "resource"));
  const oldDone = applyChoices(oldSearch, "runner", []);
  expect(
    getLegalActions(oldDone, "runner").some(match(f.source, "resource")),
  ).toBe(false);
  const installed = apply(
    oldDone,
    "runner",
    (a) => a.type === "install_card" && a.source === f.rust,
  );
  expect(installed.runner.credits).toBe(f.state.runner.credits - 1);
  expect(installed.runner.heap).toContain(f.source);
  expect(installed.runner.rig.resources).toEqual([f.rust]);
  expect(
    getPlayerView(installed, "corp").publicEvents.at(-1)?.publicPayload
      .territoryReplacedDefinitionIds,
  ).toBe(String(euroId));
  const look = apply(installed, "runner", match(f.rust, "hardware"));
  const choice = getPlayerView(look, "runner").pendingChoice!;
  expect(getPlayerView(look, "corp").pendingChoice).toBeUndefined();
  expect(choice.cardSearchPresentation?.selectableFilter).toBe("hardware");
  const selectable = choice.options.filter((o) => o.selectable !== false);
  expect(selectable.map((o) => o.value)).toEqual(
    expect.arrayContaining([f.targets.hardware, f.extra]),
  );
  expect(
    choice.options.some(
      (o) => o.selectable !== false && o.value === f.targets.ordinary,
    ),
  ).toBe(false);
  expect(selectable).toHaveLength(2);
  const empty = applyChoices(look, "runner", []);
  expect(empty.runner.grip).toEqual(installed.runner.grip);
  expect(
    getPlayerView(empty, "corp").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({
    searchFilter: "hardware",
    shufflePerformed: true,
  });
  replay(installed, empty);
  const take = choice.options.find((o) => o.value === f.extra)!;
  const offer = getLegalActions(look, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  const action = {
    matchId: look.matchId,
    side: "runner" as const,
    actionId: offer.actionId,
    clientKnownStateVersion: installed.stateVersion,
    idempotencyKey: "rustbelt-old-choice",
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [take.id],
    },
  };
  expect(applyAction(look, action).ok).toBe(false);
  const done = applyChoices(look, "runner", [take.id]);
  expect(done.runner.grip).toContain(f.extra);
  expect(done.runner.stack.slice().sort()).toEqual(look.runner.stack.filter((id) => id !== f.extra).sort());
  expect(done.cardInstances[f.extra]!.zone).toEqual({ side: "runner", zone: "grip" });
  expect(getLegalActions(done, "runner").some(match(f.rust, "hardware"))).toBe(
    false,
  );
  expect(
    getPlayerView(done, "corp").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({
    searchFilter: "hardware",
    revealedCardDefinitionIds: String(secondHardwareId),
    shufflePerformed: true,
  });
  expect(
    JSON.stringify(getPlayerView(done, "corp").publicEvents.at(-1)),
  ).not.toContain(f.targets.hardware);
  replay(f.state, done);
});
it("opens only the surviving Territory upkeep, cannot be Corp-trashed, and can itself be replaced", () => {
  const f = rustbeltFixture({ seed: "rustbelt-upkeep", credits: 4 });
  f.state.runner.tags = 1;
  f.state.runner.maxHandSize = 30;
  const corp = toCorpTurnFromRunnerMain(f.state);
  corp.corp.credits = 12;
  expect(
    getLegalActions(corp, "corp").some(
      (a) => a.type === "trash_resource" && a.payload?.resourceId === f.rust,
    ),
  ).toBe(false);
  const open = apply(corp, "corp", (a) => a.type === "end_turn");
  expect(open.pendingChoice?.sourceCardDefinitionId).toBe(rustbeltId);
  const paid = applyChoices(open, "runner", ["pay"]);
  expect(paid.runner.credits).toBe(3);
  expect(paid.pendingChoice).toBeUndefined();
  const euro = apply(
    paid,
    "runner",
    (a) => a.type === "install_card" && a.source === f.newEuro,
  );
  expect(euro.runner.rig.resources).toEqual([f.newEuro]);
  expect(euro.runner.heap).toContain(f.rust);
  expect(euro.runner.credits).toBe(0);
  replay(corp, euro);
});

it("opens only self-trash upkeep with zero credits", () => {
  const f = rustbeltFixture({ seed: "rust-no-credit", credits: 0 });
  f.state.runner.maxHandSize = 30;
  const corp = toCorpTurnFromRunnerMain(f.state);
  const open = apply(corp, "corp", (a) => a.type === "end_turn");
  expect(open.pendingChoice?.options.map((o) => o.id)).toEqual(["trash"]);
  const out = applyChoices(open, "runner", ["trash"]);
  expect(out.runner.credits).toBe(0);
  expect(out.runner.heap).toContain(f.rust);
  expect(out.runner.rig.resources).not.toContain(f.rust);
  replay(corp, out);
});
