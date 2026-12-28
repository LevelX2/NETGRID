import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  runnerVirusCounterEffectThreshold,
} from "../../../packages/engine/src/index";
import { cardSpec } from "../../../packages/cards/src/specs/chrysalid-matrix/cm_r011_dumpster-cam.card-spec";
import {
  activateCorpDrawDiscard,
  corpDrawDiscardFixture,
  exactCorpHand,
  topCorpDraws,
} from "../../../packages/engine/src/test-fixtures/corp-draw-discard-fixture";
import {
  applyChoices,
  moveCorpCardToArchives,
  putCorpIceOnServer,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  CAM_ID,
  apply,
  offer,
  assertReplay,
  camFixture,
  installCamera,
  startCameraRun,
  finishCameraRun,
  corpBeforeDiscard,
  corpDiscard,
} from "./fixture";

it("binds the approved bilingual printing and exact threshold; only declared Archives success gives a public marker", () => {
  expect(cardSpec.identity).toMatchObject({
    cardDefinitionId: CAM_ID,
    title: "Dumpster Cam",
    cardType: "program",
  });
  expect(cardSpec.text.localizations.de.rulesText).toContain(
    "mindestens drei Kameramarkern",
  );
  expect(cardSpec.text.rulesText).toContain("Three or more Cam counters");
  expect(
    cardSpec.printings.find(
      (printing) => printing.printingId === "chrysalid_matrix_cm-r011",
    ),
  ).toMatchObject({
    printingId: "chrysalid_matrix_cm-r011",
    collectorNumber: "CM-R011",
    rarity: "uncommon",
  });
  expect(runnerVirusCounterEffectThreshold("cam")).toBe(3);
  const f = camFixture();
  const installed = installCamera(f.state, f.camera);
  expect(installed.runner.credits).toBe(f.state.runner.credits - 2);
  expect(installed.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(installed.runner.memoryUsed).toBe(f.state.runner.memoryUsed + 1);
  const wrongServer = finishCameraRun(startCameraRun(installed, "hq"));
  expect(wrongServer.purgeableRunnerVirusCounters?.corp?.cam).toBeUndefined();
  const ice = putCorpIceOnServer(wrongServer, "archives", 446);
  Object.assign(wrongServer.cardInstances[ice]!, {
    faceup: true,
    rezzed: true,
  });
  let unsuccessful = startCameraRun(wrongServer);
  for (let i = 0; i < 15 && unsuccessful.run; i++) {
    const offered = getLegalActions(unsuccessful, unsuccessful.activeSide);
    const allowed =
      offered.find((a) => a.type === "jack_out") ??
      offered.find((a) => a.type === "continue_run");
    if (!allowed) throw Error("missing actual failure/jack-out offer");
    unsuccessful = apply(unsuccessful, allowed);
  }
  expect(unsuccessful.run).toBeUndefined();
  expect(unsuccessful.purgeableRunnerVirusCounters?.corp?.cam).toBeUndefined();
  assertReplay(wrongServer, unsuccessful);
  const fresh = camFixture();
  const ready = installCamera(fresh.state, fresh.camera);
  let state = ready;
  for (const total of [1, 2, 3]) {
    state = finishCameraRun(startCameraRun(state));
    expect(state.purgeableRunnerVirusCounters?.corp?.cam).toBe(total);
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(state, side);
      const identity =
        side === "corp" ? view.own.identity : view.opponent.identity;
      expect(identity.counterDisplays).toContainEqual(
        expect.objectContaining({ counterType: "cam", amount: total }),
      );
      expect(
        view.publicEvents.find((e) =>
          e.publicPayload.resolvedEffects?.some(
            (effect) =>
              effect.counterType === "cam" &&
              effect.remainingCounters === total &&
              effect.addedCounterAmount === 1,
          ),
        )?.publicPayload.runBecameSuccessful,
      ).toBe(true);
    }
  }
  assertReplay(ready, state);
});

it.each([2, 3, 4])(
  "ordinary Corp discard at %s markers, with private choice and reconnect-safe face",
  (counters) => {
    const f = camFixture();
    const installed = installCamera(f.state, f.camera);
    installed.purgeableRunnerVirusCounters = { corp: { cam: counters } };
    const unrelated = moveCorpCardToArchives(installed, 446, false);
    const discard = corpBeforeDiscard(installed);
    const card = f.hand[0]!;
    const definitionId = discard.cardInstances[card]!.definitionId;
    expect(getPlayerView(discard, "runner").pendingChoice).toBeUndefined();
    const after = corpDiscard(discard, card);
    expect(after.corp.archives).toContain(card);
    expect(after.cardInstances[card]).toMatchObject({
      faceup: counters >= 3,
      rezzed: false,
    });
    expect(after.cardInstances[unrelated]?.faceup).toBe(false);
    const replayedView = getPlayerView(
      JSON.parse(JSON.stringify(after)),
      "runner",
    );
    const archives = replayedView.servers.find(({ id }) => id === "archives")!.root;
    // The prepared Archives contains only the unrelated face-down card.
    // A public card gets the next visible position; hidden cards do not count.
    if (counters >= 3)
      expect(archives.map(({ instanceId, known, definitionId }) => ({ instanceId, known, definitionId }))).toEqual([
        { instanceId: "archives-1", known: true, definitionId },
      ]);
    else expect(archives).toHaveLength(0);
    expect(JSON.stringify(archives)).not.toContain(JSON.stringify(card));
    expect(JSON.stringify(archives)).not.toContain(JSON.stringify(unrelated));
    for (const side of ["corp", "runner"] as const) {
      const payload = getPlayerView(after, side).publicEvents.at(
        -1,
      )?.publicPayload;
      if (counters >= 3)
        expect(payload?.faceupCorpHqDiscards).toEqual([
          { sourceDefinitionId: CAM_ID, discardedDefinitionId: definitionId },
        ]);
      else expect(payload?.faceupCorpHqDiscards).toBeUndefined();
      expect(JSON.stringify(payload)).not.toContain(card);
      expect(JSON.stringify(payload)).not.toContain(unrelated);
    }
    assertReplay(installed, after);
  },
);

it("retains random selection with Cockroach but actually reveals that selection with Cam", () => {
  const before = camFixture().state;
  before.purgeableRunnerVirusCounters = { corp: { cam: 3, cockroach: 2 } };
  const discard = corpBeforeDiscard(before);
  const after = corpDiscard(discard);
  const id = after.corp.archives.at(-1)!;
  expect(discard.corp.hq).toContain(id);
  const payload = after.eventLog.at(-1)?.publicPayload;
  expect(payload).toMatchObject({
    randomizedByCockroach: true,
    faceupCorpHqDiscards: [
      {
        sourceDefinitionId: CAM_ID,
        discardedDefinitionId: after.cardInstances[id]!.definitionId,
      },
    ],
  });
  expect(after.cardInstances[id]!.faceup).toBe(true);
  expect(after.randomCounter).toBeGreaterThan(discard.randomCounter);
  assertReplay(before, after);
});

it("also reveals the actual chosen HQ discard from an effect, never its unrevealed draw or kept hand", () => {
  const f = corpDrawDiscardFixture();
  f.state.purgeableRunnerVirusCounters = { corp: { cam: 3 } };
  const [selected, kept] = exactCorpHand(f.state, [635, 622]);
  topCorpDraws(f.state, [684, 628, 663]);
  const opened = activateCorpDrawDiscard(f.state, f.sourceId);
  expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
  expect(
    opened.eventLog.at(-1)?.publicPayload.faceupCorpHqDiscards,
  ).toBeUndefined();
  const ids =
    opened.pendingChoice!.minSelections === 2
      ? [
          selected!,
          opened.corp.hq.find((id) => id !== selected && id !== kept)!,
        ]
      : [selected!];
  const after = applyChoices(opened, "corp", ids);
  expect(after.cardInstances[selected!]!.faceup).toBe(true);
  const row = getPlayerView(after, "runner").publicEvents.at(-1)!.publicPayload;
  expect(row.faceupCorpHqDiscards).toEqual(
    ids.map((id) => ({
      sourceDefinitionId: CAM_ID,
      discardedDefinitionId: after.cardInstances[id]!.definitionId,
    })),
  );
  expect(after.cardInstances[kept!]!.faceup).toBe(false);
  expect(JSON.stringify(row)).not.toContain(kept!);
  assertReplay(f.state, after);
});

it("purges all shared markers immediately, charges three real actions, and never turns a prior face-up discard down", () => {
  const ready = camFixture();
  const first = installCamera(ready.state, ready.camera);
  first.purgeableRunnerVirusCounters = { corp: { cam: 3, tax: 1 } };
  const reveal = corpDiscard(corpBeforeDiscard(first), ready.hand[0]);
  const revealed = ready.hand[0]!;
  let corp = toCorpTurnFromRunnerMain(reveal);
  corp = apply(
    corp,
    offer(corp, "corp", (a) => a.type === "purge_runner_virus_counters"),
  );
  expect(corp.purgeableRunnerVirusCounters).toBeUndefined();
  expect(corp.corpActionDebt?.forgoActionsPending).toBe(3);
  expect(corp.eventLog.at(-1)?.publicPayload.purgedCounterSummary).toContain(
    "corp:cam=3",
  );
  expect(corp.cardInstances[revealed]?.faceup).toBe(true);
  for (const debt of [2, 1, 0]) {
    corp = apply(
      corp,
      offer(corp, "corp", (a) => a.type === "forgo_action"),
    );
    expect(corp.corpActionDebt?.forgoActionsPending ?? 0).toBe(debt);
  }
  const discard = apply(
    corp,
    offer(corp, "corp", (a) => a.type === "end_turn"),
  );
  const hidden = corpDiscard(discard, ready.hand[1]);
  expect(hidden.cardInstances[ready.hand[1]!]!.faceup).toBe(false);
  expect(hidden.cardInstances[revealed]!.faceup).toBe(true);
  assertReplay(first, hidden);
});
