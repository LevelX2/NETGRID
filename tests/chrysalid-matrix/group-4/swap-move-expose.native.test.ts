import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, assertReplay, finishRun, offer } from "../lobe-yank/fixture";
import { play as playTopDown, choose as swapChoice } from "../top-down/fixture";
import { choose as move, moves } from "../gargoyle/fixture";
import { choose as selectFort } from "../what-you-dont-know/fixture";
import {
  choose as selectSlots,
  play as runnerPlay,
} from "../requisition-form-rebuild/fixture";

function event(s: GameState) {
  return getPlayerView(s, "runner")
    .publicEvents.filter((e) => e.publicPayload.scopedFortExposureResolved)
    .at(-1)?.publicPayload;
}
it("keeps live slot order and privacy across C032 swap, C028 move and both Runner exposures", () => {
  let s = createGameAfterSetup({
    seed: "cm-group4",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[1032, 1028, 449, 435, 462, 491, 1001].map((id) => ({
          id,
          quantity: 1,
        })),
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 1071, quantity: 1 },
        { id: 1072, quantity: 1 },
      ],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const swap = moveCorpCardToHq(s, 1032);
  const wall = putCorpIceOnServer(s, "hq", 449);
  s.cardInstances[wall]!.rezzed = true;
  s.cardInstances[wall]!.faceup = true;
  const inner = putCorpIceOnServer(s, "hq", 435);
  const outer = putCorpIceOnServer(s, "hq", 462);
  const gargoyle = putCorpIceOnServer(s, "rd", 1028);
  const unchosen = putCorpIceOnServer(s, "rd", 491);
  putCorpRootInRemote(s, 1001);
  const r034 = moveRunnerCardToGrip(s, 1071);
  const r035 = moveRunnerCardToGrip(s, 1072);
  s.corp.credits = 15;
  s.runner.credits = 12;
  let swapped = swapChoice(playTopDown(s, swap), [inner, outer]);
  if (swapped.pendingChoice) swapped = swapChoice(swapped, ["done"]);
  expect(swapped.corp.servers.find((f) => f.id === "hq")?.ice).toEqual([
    wall,
    outer,
    inner,
  ]);
  const start = toRunnerTurnFromCorpMain(swapped);
  let started = apply(
    start,
    offer(
      start,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    ),
  );
  expect(getPlayerView(started, "runner").pendingChoice).toBeUndefined();
  const transfer = moves(started).find(
    (o) => o.metadata?.targetServerId === "hq",
  );
  expect(transfer).toBeDefined();
  started = move(started, transfer!.id);
  expect(started.corp.servers.find((f) => f.id === "hq")?.ice).toEqual([
    wall,
    outer,
    inner,
    gargoyle,
  ]);
  expect(started.cardInstances[gargoyle]).toMatchObject({
    rezzed: false,
    publiclyKnownInstallation: true,
  });
  const success = finishRun(started);
  const opened = runnerPlay(success, r034);
  const revealed = selectFort(opened, "runner", "fort_hq");
  expect(event(revealed)).toMatchObject({
    publicRevealDefinitionIds: "462,435",
    exposedPositionKeys: "ice:1,ice:2",
  });
  expect(
    getPlayerView(revealed, "runner").servers.find((f) => f.id === "rd")?.ice[0]
      ?.known,
  ).toBe(false);
  const next = runnerPlay(selectFort(revealed, "runner", "done"), r035);
  const publicChoice = getPlayerView(next, "runner").pendingChoice!;
  expect(JSON.stringify(publicChoice)).not.toContain(unchosen);
  expect(getPlayerView(next, "corp").pendingChoice).toBeUndefined();
  const chosen = ["rd", "r1"].map(
    (f) =>
      publicChoice.options.find((o) => o.metadata?.targetServerId === f)!.id,
  );
  const final = selectSlots(next, chosen);
  expect(event(final)).toMatchObject({
    publicRevealDefinitionIds: "491,1001",
    exposedPositionKeys: "ice:0,root:0",
  });
  expect(
    getPlayerView(final, "corp")
      .publicEvents.filter((e) => e.publicPayload.scopedFortExposureResolved)
      .at(-1)?.publicPayload,
  ).toEqual(event(final));
  assertReplay(start, final);
});
