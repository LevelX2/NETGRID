import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  hardwareBundleFixture,
  mram,
  rdInterface,
  reconstructor,
} from "../../../../../tests/cards/true-value-hardware-bundle/fixture";

function begin(f: ReturnType<typeof hardwareBundleFixture>) {
  return apply(f.state, "runner", (a) => a.source === f.prep);
}
function pick(
  state: ReturnType<typeof begin>,
  cardId: string,
  discount: boolean,
) {
  const option = state.pendingChoice!.options.find(
    (o) =>
      o.value === cardId &&
      (o.runnerInstallAction?.payload?.hardwareBundleUseDiscount === true) ===
        discount,
  );
  if (!option && cardId) throw Error(`missing ${cardId} ${discount}`);
  const offer = buildMatchPlayerOffer(
    getPlayerView(state, "runner"),
  ).legalActions.find((a) => a.type === "resolve_choice")!;
  const binding = bindMatchActionOffer(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: offer.actionId,
    selectedChoices: {
      choiceId: state.pendingChoice!.stateVersion + 1,
      selectedOptionIds: option
        ? [state.pendingChoice!.options.indexOf(option) + 1]
        : [],
    },
    clientKnownStateVersion: state.stateVersion,
    clientKnownMatchVersion: 1,
    idempotencyKey: `pick-${state.stateVersion}`,
  });
  if (!("action" in binding)) throw Error(binding.errorCode);
  return binding.action;
}
function step(
  state: ReturnType<typeof begin>,
  cardId: string,
  discount = false,
) {
  const result = applyAction(state, pick(state, cardId, discount));
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

it("performs five native hardware installations, reserving one discount for a selected later copy", () => {
  const f = hardwareBundleFixture();
  let next = begin(f);
  expect(next.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(getPlayerView(next, "corp").pendingChoice?.options ?? []).toHaveLength(
    0,
  );
  const oldOffer = pick(next, f.targets[0]!, true);
  next = step(next, f.targets[1]!);
  expect(next.runner.credits).toBe(5);
  expect(applyAction(next, oldOffer).ok).toBe(false);
  next = step(next, f.targets[2]!, true);
  expect(next.runner.credits).toBe(3);
  expect(
    next.pendingChoice!.options.some(
      (o) => o.runnerInstallAction?.payload?.hardwareBundleUseDiscount,
    ),
  ).toBe(false);
  expect(next.runner.rig.hardware).toContain(f.targets[1]);
  expect(next.runner.rig.hardware).not.toContain(f.targets[0]);
  for (const id of [f.targets[0]!, f.targets[3]!, f.targets[4]!])
    next = step(next, id);
  expect(
    next.runner.rig.hardware.filter((id) => f.targets.includes(id)).sort(),
  ).toEqual(f.targets.slice(0, 5).sort());
  expect(next.runner.grip).toContain(f.targets[5]);
  expect(next.pendingChoice).toBeUndefined();
  expect(next.runner.credits).toBe(2);
  expect(next.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(
    replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});

it("floors one discounted price at zero without making the other copy free, and redacts picks before installation", () => {
  const f = hardwareBundleFixture([mram, mram, reconstructor, rdInterface], 0);
  const offered = begin(f);
  expect(
    offered.pendingChoice!.options.map((o) => [
      o.value,
      o.runnerInstallAction?.costs[0]?.credits,
    ]),
  ).toEqual([
    [f.targets[0], 0],
    [f.targets[1], 0],
    [f.targets[2], 0],
  ]);
  expect(
    JSON.stringify(getPlayerView(offered, "corp").pendingChoice ?? null),
  ).not.toContain(f.targets[0]);
  const next = step(offered, f.targets[1]!, true);
  expect(next.runner.credits).toBe(0);
  expect(next.pendingChoice!.options.map((o) => o.value)).toEqual([
    f.targets[2],
  ]);
  for (const side of ["runner", "corp"] as const) {
    const p = getPlayerView(next, side).publicEvents.at(-1)!.publicPayload;
    expect(p).toMatchObject({
      hardwareInstallBundleCredits: 0,
      hardwareInstallBundleDiscountUsed: true,
      hardwareInstallBundleTargetDefinitionId: mram,
      hardwareInstallBundleRemaining: 4,
    });
    expect(JSON.stringify(p)).not.toContain(f.targets[0]);
  }
});

it("accepts zero installs, does not offer a program, and does not transfer unused discount past decline", () => {
  const noHardware = hardwareBundleFixture([276], 12);
  expect(begin(noHardware).pendingChoice).toBeUndefined();
  const f = hardwareBundleFixture([mram, 276], 1);
  const offered = begin(f);
  expect(
    offered.pendingChoice!.options.every((o) => o.value === f.targets[0]),
  ).toBe(true);
  const declined = step(offered, "");
  const costs = buildMatchPlayerOffer(
    getPlayerView(declined, "runner"),
  ).legalActions.find(
    (a) => a.source === f.targets[0] && a.type === "install_card",
  )?.costs;
  expect(costs).toEqual([{ clicks: 1, credits: 1 }]);
});
