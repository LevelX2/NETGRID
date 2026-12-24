import { describe, expect, it } from "vitest";
import {
  apply,
  avoid,
  choose,
  fixture,
  hunter,
  offer,
} from "../../../../../tests/maintenance-window/not-my-address/fixture";

import { moveRunnerCardCopyToGrip } from "../../test-fixtures/mechanic-smoke-fixtures";

describe("You Were Never Here after actual run tag receipt", () => {
  it("removes precisely one received tag without erasing its receipt, drawing or ending the run", () => {
    const { state, sources } = fixture(1, false, 678);
    state.runner.tags = 1;
    const tagged = hunter(state);
    expect(tagged.runner.tags).toBe(2);
    expect(tagged.pendingChoice?.source).toBe(
      "runner.post_tag_receipt_remove_one",
    );
    expect(tagged.pendingChoice?.sourceCardInstanceId).toBe(sources[0]);
    const next = choose(tagged, "remove_1");
    expect(next.runner.tags).toBe(1);
    expect(next.runnerTurnFlags?.runnerReceivedTagThisTurn).toBe(true);
    expect(next.runner.grip).toEqual(tagged.runner.grip);
    expect(next.runner.heap).toEqual([...tagged.runner.heap, sources[0]!]);
    expect(next.runner.rig.resources).not.toContain(sources[0]);
    expect(next.pendingRunTagReceiptRemoval).toBeUndefined();
    expect(next.pendingChoice).toBeUndefined();
    expect(next.run?.runId).toBe(tagged.run?.runId);
  });

  it("does not charge the source when declining or let that copy reopen its choice", () => {
    const { state, sources } = fixture(1, false, 678);
    const next = choose(hunter(state), "remove_0");
    expect(next.runner.tags).toBe(1);
    expect(next.runner.rig.resources).toContain(sources[0]);
    expect(next.pendingRunTagReceiptRemoval).toBeUndefined();
  });
  it("keeps the native received tag when the source is absent", () => {
    const { state } = fixture(0, false, 678);
    const tagged = hunter(state);
    expect(tagged.runner.tags).toBe(state.runner.tags + 1);
    expect(tagged.runnerTurnFlags?.runnerReceivedTagThisTurn).toBe(true);
    expect(tagged.pendingRunTagReceiptRemoval).toBeUndefined();
    expect(tagged.pendingChoice).toBeUndefined();
    expect(tagged.run?.runId).toBeDefined();
  });
  it("does not fire when Ripcord prevents the entire tag packet", () => {
    const { state, sources } = fixture();
    const source = moveRunnerCardCopyToGrip(state, 678);
    const installed = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      ),
    );
    const stopped = avoid(hunter(installed), sources[0]!);
    expect(stopped.runner.tags).toBe(0);
    expect(stopped.pendingChoice).toBeUndefined();
    expect(stopped.pendingRunTagReceiptRemoval).toBeUndefined();
    expect(stopped.runner.rig.resources).toContain(source);
    expect(stopped.runnerTurnFlags?.runnerReceivedTagThisTurn).not.toBe(true);
  });
});
