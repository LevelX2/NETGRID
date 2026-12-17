import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  accountsReceivable,
  raldoChoiceSource,
  raldoFixture,
  raldoRequestId,
  tychoAgenda,
} from "../../../../../tests/cards/hq-operation-review/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([false, true])(
  "chooses private review versus normal HQ from a real main window (terminal: %s)",
  (terminal) => {
    const f = raldoFixture({
      credits: 8,
      blockOtherCentrals: true,
      seed: `raldo-native-main-${terminal}`,
      ...(terminal ? { targetCards: [tychoAgenda] } : {}),
    });
    f.before.runner.clicks = 2;
    if (terminal) f.before.agendaPointsToWin = 1;
    // Focus the real main decision on the two competing HQ paths.
    for (const id of f.before.runner.grip.filter((id) => id !== f.source)) {
      f.before.runner.stack.push(id);
      f.before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    f.before.runner.grip = [f.source];
    const inputFor = (s: GameState, branch: string) =>
      buildAiDecisionInput(s, s.activeSide, {
        decisionId: `${s.matchId}:${branch}:${s.stateVersion}:${s.activeSide}`,
        difficulty: "hard",
        profileId: `raldo-native-${terminal}-${s.activeSide}`,
        ownDeckSnapshot: {
          deckSnapshotId: `raldo-native-${s.activeSide}`,
          side: s.activeSide,
          cards: (s.activeSide === "runner"
            ? [raldoRequestId]
            : [accountsReceivable, tychoAgenda]
          ).map((id) => ({ cardId: id, quantity: 1 })),
        },
      });
    function native(s: GameState, branch: string) {
      const input = inputFor(s, branch);
      const d = chooseAiAction(input);
      expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
      expect(action).toBeDefined();
      return { action, choices: d.selectedChoices };
    }
    function submit(
      s: GameState,
      actionId: string,
      selections?: ReturnType<typeof native>["choices"],
    ) {
      const r = applyAction(s, {
        matchId: s.matchId,
        side: s.activeSide,
        actionId,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: `raldo-native-${s.stateVersion}-${actionId}`,
        ...(selections ? { selectedChoices: selections } : {}),
      });
      if (!r.ok) throw Error(r.error.message);
      return r.state;
    }
    function route(
      first: string,
      branch: string,
      choices?: ReturnType<typeof native>["choices"],
    ) {
      let s = submit(f.before, first, choices);
      let accesses = 0;
      let selected = 0;
      for (let count = 0; count < 16 && s.run; count++) {
        const d = native(s, branch);
        if (d.action.type === "access_card") accesses++;
        if (s.pendingChoice?.source === raldoChoiceSource) {
          const picks = d.choices?.selectedOptionIds;
          if (!Array.isArray(picks))
            throw Error("native HQ review selection missing");
          selected += picks.length;
        }
        s = submit(s, d.action.actionId, d.choices);
      }
      expect(s.run).toBeUndefined();
      expect(
        replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(s));
      return { s, accesses, selected };
    }
    const initial = inputFor(f.before, "actual");
    expect(
      f.targetIds.every((id) => !JSON.stringify(initial).includes(id)),
    ).toBe(true);
    const raldo = initial.legalActions.find(
      (a) => a.type === "play_event" && a.source === f.source,
    )!;
    const direct = initial.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    )!;
    const first = native(f.before, "actual");
    expect(first.action.actionId).toBe(
      terminal ? direct.actionId : raldo.actionId,
    );
    const review = terminal
      ? route(raldo.actionId, "review-counterfactual")
      : route(first.action.actionId, "actual", first.choices);
    const ordinary = terminal
      ? route(first.action.actionId, "actual", first.choices)
      : route(direct.actionId, "ordinary-counterfactual");
    expect(review.accesses).toBe(0);
    expect(review.selected).toBe(terminal ? 0 : 2);
    expect(review.s.runner.credits).toBe(terminal ? 8 : 6);
    expect(ordinary.accesses).toBe(1);
    expect(ordinary.selected).toBe(0);
    expect(ordinary.s.runner.credits).toBe(8);
    expect(review.s.winner).toBeNull();
    if (terminal) expect(ordinary.s.winner).toBe("runner");
  },
);
