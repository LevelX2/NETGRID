import { expect, it } from "vitest";
import { addRezzedCorpIceForTest } from "../../test-fixtures/index-test-helpers";
import {
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  onrV1Game,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const pirate = "fixture_pirate_launch";

it.each(["actions", "credits"] as const)(
  "does not offer the mandatory first Pirate Broadcast run while a native %s lock blocks it",
  (lock) => {
    const before = toRunnerTurn(onrV1Game(`pirate-start-lock-${lock}`));
    before.runner.grip.push(pirate);
    before.cardInstances[pirate] = {
      instanceId: pirate,
      definitionId: 174,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "grip" },
      faceup: false,
      rezzed: false,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    addRezzedCorpIceForTest(before, 95, "hq", "sequence-hq-start");
    before.runner.credits = 12;
    before.runnerTurnFlags ??= {
      stoleAgendaThisTurn: false,
      stoleAgendaLastTurn: false,
    };
    if (lock === "actions") before.runnerTurnFlags.runLockActionsPending = 1;
    else before.runnerTurnFlags.runnerRunLockCreditCost = 1;

    const offered = (state: typeof before) =>
      getLegalActions(state, "runner").some(
        (a) => a.type === "play_event" && a.source === pirate,
      );
    expect(validateGameState(before).ok).toBe(true);
    expect(offered(before)).toBe(false);
    expect(
      getLegalActions(before, "runner").some((a) => a.type === "gain_credit"),
    ).toBe(true);

    if (lock === "actions") {
      const unlocked = apply(before, "runner", (a) => a.type === "gain_credit");
      expect(unlocked.runnerTurnFlags?.runLockActionsPending).toBe(0);
      expect(offered(unlocked)).toBe(true);
      const triggered = apply(
        unlocked,
        "runner",
        (a) => a.type === "play_event" && a.source === pirate,
      );
      expect(triggered.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "play_event",
      });
      expect(triggered.run?.attackedServerId).toBe("hq");
      expect(
        replayEvents(before, triggered.eventLog.slice(before.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(triggered) });
    }
  },
);
