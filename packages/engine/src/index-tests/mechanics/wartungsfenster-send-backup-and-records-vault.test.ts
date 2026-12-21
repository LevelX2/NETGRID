import { describe, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  onrV1Game,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import {
  access,
  corpDeck,
  runnerDeck,
} from "../../../../../tests/maintenance-window/recall-container/fixture";

describe("Send Backup", () => {
  it.each(["none", "installed", "hq"] as const)(
    "revalidates the overload condition and draws at zero credits (%s)",
    (kind) => {
      const state = apply(
        onrV1Game("send-backup"),
        "corp",
        (a) => a.type === "mandatory_draw",
      );
      const source = addCorpCardToHqForTest(state, 628, "send_backup");
      if (kind !== "none") {
        const condition =
          kind === "installed"
            ? addRezzedCorpRootForTest(state, 675, "r1", "overloaded")
            : addCorpCardToHqForTest(state, 675, "not_installed");
        state.cardInstances[condition]!.maintenance = true;
      }
      state.corp.credits = 0;
      const draw = kind === "installed" ? 4 : 2;
      const offer = getLegalActions(state, "corp").find(
        (a) => a.type === "play_operation" && a.source === source,
      )!;
      expect(offer.payload?.drawCardsAmount).toBe(draw);
      const next = apply(state, "corp", (a) => a.actionId === offer.actionId);
      expect(next.corp.rd).toHaveLength(state.corp.rd.length - draw);
      expect(next.corp.hq.slice(-draw)).toEqual(state.corp.rd.slice(0, draw));
      expect(next.corp.credits).toBe(0);
      expect(
        replayEvents(state, next.eventLog.slice(state.eventLog.length)),
      ).toMatchObject({
        ok: true,
        actualFinalStateHash: hashState(next),
      });
    },
  );
});

describe("Records Vault", () => {
  it.each([false, true])(
    "offers a paid installed-access ambush even unrezzed (%s)",
    (rezzed) => {
      let state = createGameAfterSetup({
        seed: "records-vault-access",
        corpDeck: {
          ...corpDeck,
          cards: [...corpDeck.cards, { id: 674, quantity: 1 }],
        },
        runnerDeck,
      });
      state = apply(state, "corp", (a) => a.type === "mandatory_draw");
      const source = putCorpRootInRemote(state, 674);
      expect(
        getLegalActions(state, "corp").some(
          (a) => a.type === "activated_card_ability" && a.source === source,
        ),
      ).toBe(false);
      if (rezzed)
        state = apply(
          state,
          "corp",
          (a) => a.type === "rez_card" && a.source === source,
        );
      state = toRunnerTurnFromCorpMain(state);
      state.corp.credits = 2;
      const opened = access(state);
      expect(opened.pendingChoice?.side).toBe("corp");
      expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
      const declined = applyChoice(opened, "corp", "decline");
      expect(declined.runner.tags).toBe(0);
      expect(declined.corp.credits).toBe(2);
      const accepted = applyChoice(opened, "corp", "pay");
      expect(accepted.runner.tags).toBe(2);
      expect(accepted.corp.credits).toBe(0);
      expect(accepted.cardInstances[source]!.rezzed).toBe(rezzed);
      expect(
        replayEvents(state, accepted.eventLog.slice(state.eventLog.length)),
      ).toMatchObject({
        ok: true,
        actualFinalStateHash: hashState(accepted),
      });
    },
  );
});
