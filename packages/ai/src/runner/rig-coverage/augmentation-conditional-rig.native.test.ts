import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { projectRunnerRigForKnownPath } from "./projected-rig-path";
import { conditionalBreakerStrengthsForIce } from "../../actions/conditional-icebreaker-strength-quote";

function fixture() {
  const runnerDeck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      ...DEMO_DECKS.demo_runner_001.cards,
      { id: 713, quantity: 1 },
      { id: 1220, quantity: 1 },
      { id: 1322, quantity: 1 },
    ],
  };
  const corpDeck = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 691, quantity: 1 }],
  };
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "native-augmentation-rig-replacement",
      runnerDeck,
      corpDeck,
    }),
  );
  state.runner.credits = 40;
  state.runner.clicks = 12;
  const dummy = moveRunnerCardCopyToGrip(state, 1220);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === dummy,
  );
  const diagnosis = moveRunnerCardCopyToGrip(state, 713);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === diagnosis,
  );
  const ice = putCorpIceOnServer(state, "hq", 691);
  Object.assign(state.cardInstances[ice]!, { faceup: true, rezzed: true });
  const target = moveRunnerCardCopyToGrip(state, 1322);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "normal",
    ownDeckSnapshot: {
      deckSnapshotId: "native-augmentation-rig-replacement",
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  return { state, input, diagnosis, dummy, target };
}
const hqIce = (view: ReturnType<typeof getPlayerView>) =>
  view.servers.find((s) => s.id === "hq")!.ice[0]!;

it.each([true, false])(
  "binds the native encounter alternative after actual memory payment (source departs: %s)",
  (sourceDeparts) => {
    const { state, input, diagnosis, dummy, target } = fixture();
    const before = hashState(state);
    const original = JSON.stringify(input);
    const ice = hqIce(input.playerView);
    const branch = ice.runnerFutureEncounterAugmentation!;
    expect(branch.conditionalIcebreakerStrength?.contributions).toContainEqual({
      sourceCardInstanceId: diagnosis,
      targetCardInstanceId: dummy,
      amount: 2,
    });
    const install = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === target,
    )!;
    const rig = input.playerView.own.rig!;
    const sacrifice = sourceDeparts ? diagnosis : dummy;
    const projected = projectRunnerRigForKnownPath(input, [
      ...rig.filter((c) => c.instanceId !== sacrifice),
      install,
    ]);
    if (projected.status !== "complete") throw Error(projected.reason);
    const projectedIce = hqIce(projected.input.playerView);
    const alternative = projectedIce.runnerFutureEncounterAugmentation!;
    if (sourceDeparts)
      expect(alternative.conditionalIcebreakerStrength).toBeUndefined();
    else
      expect(alternative.conditionalIcebreakerStrength?.contributions).toEqual([
        {
          sourceCardInstanceId: diagnosis,
          targetCardInstanceId: target,
          amount: 2,
        },
      ]);
    expect(alternative.subroutines).toEqual(branch.subroutines);
    expect(() =>
      conditionalBreakerStrengthsForIce(
        { ...projectedIce, effectiveRunQuote: alternative },
        projected.input.playerView.own.rig!,
      ),
    ).not.toThrow();
    const opened = apply(
      state,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === target &&
        a.payload?.runnerProgramTrashBeforeInstall === true,
    );
    expect(opened.pendingChoice?.continuation?.family).toBe(
      "runner_program_trash_before_install",
    );
    const option = opened.pendingChoice!.options.find(
      (o) => o.id === sacrifice || o.value === sacrifice,
    )!;
    expect(option).toBeDefined();
    const after = applyChoice(opened, "runner", option.id);
    expect(after.runner.rig.programs).toContain(target);
    expect(after.runner.rig.programs).not.toContain(sacrifice);
    expect(after.runner.credits).toBe(state.runner.credits - 12);
    const native = hqIce(
      getPlayerView(after, "runner"),
    ).runnerFutureEncounterAugmentation!;
    expect(native.conditionalIcebreakerStrength?.contributions).toEqual(
      alternative.conditionalIcebreakerStrength?.contributions,
    );
    expect(native.subroutines).toEqual(alternative.subroutines);
    expect(native.effectiveStrength).toBe(alternative.effectiveStrength);
    expect(
      replayEvents(state, after.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
    expect(hashState(state)).toBe(before);
    expect(JSON.stringify(input)).toBe(original);
  },
);

it("retains the unchanged native alternative", () => {
  const { input } = fixture();
  const rig = input.playerView.own.rig!;
  const original = hqIce(input.playerView).runnerFutureEncounterAugmentation!;
  const unchanged = projectRunnerRigForKnownPath(input, rig);
  if (unchanged.status !== "complete") throw Error(unchanged.reason);
  expect(
    hqIce(unchanged.input.playerView).runnerFutureEncounterAugmentation,
  ).toEqual(original);
});
