import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { runnerTagAvoidanceRemaining } from "../../../packages/engine/src/test-fixtures/runner-tag-avoidance-fixture";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { AUTOMATIC_TAG_AVOIDANCE_CHOICE } from "../../../packages/shared/src/index";
import { finishRun } from "../lobe-yank/fixture";
import {
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  assertReplay,
  choose,
  closeCorpTurn,
  netPacket,
  offer,
  prevent,
  preventionOption,
  sidecarFixture,
  tagPacket,
} from "./fixture";

function buyThroughOption(
  state: ReturnType<typeof tagPacket>["state"],
  amount: number,
) {
  return state.pendingChoice!.options.find((o) => o.value === amount)!.id;
}

it.each([0, 1])(
  "excludes Government Contract when Sidecar has %i free credits after Datapool",
  (free) => {
    const { state: initial, taggedOperation } = sidecarFixture({
      connections: false,
      includeUnrelated: false,
    });
    initial.runner.tags = 1;
    initial.corp.credits = 1 + free;
    const contract = addRezzedCorpRootForTest(initial, 117, "r1", "government");
    initial.cardInstances[contract]!.advancementCounters = 1;
    const funded = apply(
      initial,
      offer(
        initial,
        "corp",
        (a) => a.type === "activated_card_ability" && a.source === contract,
      ),
    );
    const state = apply(
      funded,
      offer(
        funded,
        "corp",
        (a) => a.type === "play_operation" && a.source === taggedOperation,
      ),
    );
    expect(state.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    if (!free) {
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.tags).toBe(1);
      expect(state.corp.credits).toBe(3);
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        tagShieldAvoided: 2,
        tagShieldCreditsPaid: 0,
      });
      assertReplay(initial, state);
      return;
    }
    expect(state.pendingChoice?.options.map((o) => o.value)).toEqual([0, 1]);
    const paid = choose(state, buyThroughOption(state, 1));
    expect(paid.corp.credits).toBe(3);
    expect(paid.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    expect(paid.runner.tags).toBe(2);
    expect(choose(state, buyThroughOption(state, 0)).corp.credits).toBe(4);
    assertReplay(initial, paid);
    const stale = structuredClone(state);
    stale.corp.credits = 3;
    const before = hashState(stale);
    const action = offer(state, "corp", (a) => a.type === "resolve_choice");
    const denied = applyAction(stale, {
      matchId: stale.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: stale.stateVersion,
      selectedChoices: {
        choiceId: stale.pendingChoice!.choiceId,
        selectedOptionIds: ["buy_through_1"],
      },
    });
    expect(denied.ok).toBe(false);
    expect(hashState(stale)).toBe(before);
  },
);

it("charges 1 printed credit per unavoided tag, never removing existing tags", () => {
  const f = tagPacket(2); // 1 Datapool credit, leaving exactly 1 for the two-tag packet.
  expect(f.state.pendingChoice?.source).toBe(AUTOMATIC_TAG_AVOIDANCE_CHOICE);
  expect(
    f.state.pendingChoice?.options
      .map((o) => [o.value, o.metadata?.creditCost])
      .sort((a, b) => Number(a[0]) - Number(b[0])),
  ).toEqual([
    [0, 0],
    [1, 1],
  ]);
  const act = offer(f.state, "corp", (a) => a.type === "resolve_choice");
  const hash = hashState(f.state);
  expect(
    applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: act.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      selectedChoices: {
        choiceId: f.state.pendingChoice!.choiceId,
        selectedOptionIds: ["buy_through_2"],
      },
    }).ok,
  ).toBe(false);
  expect(hashState(f.state)).toBe(hash);
  const one = choose(f.state, buyThroughOption(f.state, 1));
  expect(one.corp.credits).toBe(0);
  expect(one.runner.tags).toBe(2);
  const declined = choose(f.state, buyThroughOption(f.state, 0));
  expect(declined.corp.credits).toBe(1);
  expect(declined.runner.tags).toBe(1);
  assertReplay(f.initial, one);
  const noBudget = tagPacket(1);
  expect(noBudget.state.runner.tags).toBe(1);
  expect(noBudget.state.pendingChoice).toBeUndefined();
  expect(
    getPlayerView(noBudget.state, "corp").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({ tagShieldIncoming: 2, tagShieldAvoided: 2 });
});

it("does not consume independent avoidance except on a paid-through residual", () => {
  const f = tagPacket(2, true);
  const deny = choose(f.state, buyThroughOption(f.state, 0));
  expect(deny.runner.tags).toBe(1);
  expect(runnerTagAvoidanceRemaining(deny)).toBe(1);
  const paid = choose(f.state, buyThroughOption(f.state, 1));
  expect(paid.runner.tags).toBe(1);
  expect(runnerTagAvoidanceRemaining(paid)).toBe(0);
  expect(paid.corp.credits).toBe(0);
  assertReplay(f.initial, paid);
});

it("automatically avoids a tag chosen by the Runner without letting Corp buy it through", () => {
  const f = sidecarFixture();
  installRunnerResourceForTest(f.state, 734);
  let s = closeCorpTurn(f.state);
  const initial = s;
  const credits = s.runner.credits;
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    ),
  );
  for (
    let i = 0;
    i < 10 && s.pendingChoice?.source !== "successful_run.tags_for_credits";
    i++
  ) {
    s = apply(
      s,
      offer(
        s,
        s.activeSide,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      ),
    );
  }
  expect(s.pendingChoice?.source).toBe("successful_run.tags_for_credits");
  s = choose(s, "take_tags");
  expect(s.pendingChoice?.source).not.toBe(AUTOMATIC_TAG_AVOIDANCE_CHOICE);
  expect(s.runner.tags).toBe(0);
  expect(s.runner.credits).toBe(credits);
  expect(s.corp.credits).toBe(initial.corp.credits);
  if (s.run) s = finishRun(s);
  assertReplay(initial, s);
});

it("does not offer this effect against actual meat damage", () => {
  const f = sidecarFixture();
  f.state.runner.tags = 1;
  f.state.corp.credits = 3;
  const grip = f.state.runner.grip.length;
  const paid = apply(
    f.state,
    offer(
      f.state,
      "corp",
      (a) => a.type === "play_operation" && a.source === f.meatPayoff,
    ),
  );
  expect(paid.pendingChoice).toBeUndefined();
  expect(paid.runner.grip.length).toBe(Math.max(0, grip - 4));
  expect(paid.cardInstances[f.sidecar]!.tapped ?? false).toBe(false);
  expect(paid.runner.rig.resources).toContain(f.first);
  expect(paid.runner.rig.resources).toContain(f.second);
  assertReplay(f.state, paid);
});

it("charges the selected Connection and taps the hardware, not the other resource or the other Connection", () => {
  const f = netPacket();
  const grip = f.state.runner.grip.length;
  expect(
    f.state.pendingChoice?.options.filter(
      (o) => o.metadata?.damagePreventionTapsSource,
    ),
  ).toHaveLength(4);
  expect(
    f.state.pendingChoice?.options.some(
      (o) => o.metadata?.targetCardInstanceId === f.unrelated,
    ),
  ).toBe(false);
  expect(getPlayerView(f.state, "corp").pendingChoice).toBeUndefined();
  const result = prevent(f.state, f.second!, 1);
  expect(result.runner.grip).toHaveLength(grip - 1);
  expect(result.runner.heap).toContain(f.second);
  expect(result.runner.rig.resources).toContain(f.first);
  expect(result.runner.rig.resources).toContain(f.unrelated);
  expect(result.cardInstances[f.sidecar]!.tapped).toBe(true);
  const rejected = structuredClone(f.state);
  rejected.cardInstances[f.second!]!.faceup = false;
  const hash = hashState(rejected);
  const a = offer(
    f.state,
    "runner",
    (action) => action.type === "resolve_choice",
  );
  const opt = preventionOption(f.state, f.second!, 2);
  expect(
    applyAction(rejected, {
      matchId: rejected.matchId,
      side: "runner",
      actionId: a.actionId,
      clientKnownStateVersion: rejected.stateVersion,
      selectedChoices: {
        choiceId: rejected.pendingChoice!.choiceId,
        selectedOptionIds: [opt.id],
      },
    }).ok,
  ).toBe(false);
  expect(hashState(rejected)).toBe(hash);
  assertReplay(f.initial, result);
  expect(
    netPacket({ connections: false }).state.pendingChoice?.options.some(
      (o) => o.metadata?.damagePreventionTapsSource,
    ) ?? false,
  ).toBe(false);
  expect(
    netPacket({ tapped: true }).state.pendingChoice?.options.some(
      (o) => o.metadata?.damagePreventionTapsSource,
    ) ?? false,
  ).toBe(false);
});

it("installs at exactly 7 and replaces an older deck without double-counting MU", () => {
  const f = sidecarFixture({ installed: false });
  const older = installRunnerHardwareForTest(f.state, 1053);
  const s = closeCorpTurn(f.state);
  s.runner.credits = 6;
  expect(
    getLegalActions(s, "runner").some(
      (o) => o.type === "install_card" && o.source === f.sidecar,
    ),
  ).toBe(false);
  s.runner.credits = 7;
  const result = apply(
    s,
    offer(
      s,
      "runner",
      (o) => o.source === f.sidecar && o.type === "install_card",
    ),
  );
  expect(result.runner.credits).toBe(0);
  expect(result.runner.heap).toContain(older);
  expect(result.runner.rig.hardware).toEqual([f.sidecar]);
  const view = getPlayerView(result, "runner");
  expect(view.own.memoryLimit).toBe(5);
  assertReplay(s, result);
});
