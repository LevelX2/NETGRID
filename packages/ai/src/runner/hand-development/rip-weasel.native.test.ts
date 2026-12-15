import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  apply,
  applyChoice,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import {
  weaselFixture,
  weaselRunnerDeck,
} from "../../../../../tests/cards/weasel/fixture";
it("acknowledges the private immutable preview and takes the known affordable top card rather than a basic credit", () => {
  const f = weaselFixture({ copies: 2 });
  for (const id of f.state.runner.grip.slice()) {
    removeFromAllZones(f.state, id);
    f.state.runner.stack.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "stack" },
    });
  }
  for (const id of f.state.runner.rig.programs.slice()) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  for (const server of f.state.corp.servers) {
    if (server.ice.length === 0)
      addRezzedCorpIceForTest(
        f.state,
        1140,
        server.id,
        `weasel-native-covered-${server.id}`,
      );
  }
  f.state.runner.memoryUsed = 0;
  f.state.runner.credits = 9;
  f.state.corp.clicks = 0;
  const on = apply(f.state, "corp", (a) => a.type === "end_turn");
  const input = (state: typeof on) =>
    buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "weasel-native",
        side: "runner",
        cards: weaselRunnerDeck,
      },
    });
  const ack = chooseAiAction(input(on));
  expect(ack).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
    selectedChoices: { selectedOptionIds: ["done"] },
  });
  const known = applyChoice(on, "runner", "done");
  expect(input(known).playerView.own.runnerStackPreview?.[0]?.instanceId).toBe(
    f.top,
  );
  const d = chooseAiAction(input(known));
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    getLegalActions(known, "runner").find((a) => a.actionId === d.actionId)
      ?.type,
  ).toBe("draw_card");
  const drawn = apply(known, "runner", (a) => a.actionId === d.actionId);
  const banked = apply(known, "runner", (a) => a.type === "gain_credit");
  expect(drawn.runner.grip).toContain(f.top);
  expect(banked.runner.stack[0]).toBe(f.top);
  for (const s of [drawn, banked])
    expect(
      replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(s));
});
