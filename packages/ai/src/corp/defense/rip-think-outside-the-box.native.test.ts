import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction, Side } from "@netgrid/shared";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  corpDeck,
  rezPosition,
} from "../../../../../tests/cards/think-outside-the-box/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([false, true])(
  "native Corp respects same-name rez cost and the real response with an exact budget; copy already rezzed=%s",
  (copyRezzed) => {
    const f = rezPosition({ copyRezzed });
    const decide = (state: GameState, side: Side) => {
      const cards = (
        side === "corp" ? corpDeck : DEMO_DECKS.demo_runner_001
      ).cards.map(({ id, quantity }) => ({ cardId: id, quantity }));
      const input = buildAiDecisionInput(state, side, {
        difficulty: "hard",
        ownDeckSnapshot: { deckSnapshotId: `think-${side}`, side, cards },
      });
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      return { input, action, decision };
    };
    const execute = (
      state: GameState,
      a: LegalAction,
      d?: ReturnType<typeof decide>["decision"],
    ) => {
      const r = applyAction(state, {
        matchId: state.matchId,
        side: a.side,
        actionId: a.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: a.actionId,
        ...(d?.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
      });
      if (!r.ok) throw Error(r.error.message);
      return r.state;
    };
    const root = decide(f.approach, "corp");
    if (!copyRezzed)
      expect(
        root.decision.decisionDebug?.planFirstDecision?.route,
      ).toMatchObject({
        actionId: root.action.actionId,
        stateVersion: f.approach.stateVersion,
      });
    else
      expect(root.input.legalActions.map((o) => o.type)).toEqual([
        "decline_rez",
      ]);
    const rez = root.input.legalActions.find(
      (a) => a.type === "rez_ice" && a.source === f.ice,
    );
    const pass = root.input.legalActions.find((a) => a.type === "decline_rez")!;
    if (copyRezzed) {
      expect(rez).toBeUndefined();
      expect(root.action.actionId).toBe(pass.actionId);
    } else {
      expect(rez?.costs[0]?.credits).toBe(2);
      expect(root.action.actionId).toBe(rez?.actionId);
    }
    const simulate = (head: LegalAction) => {
      let next = execute(f.approach, head);
      for (let depth = 0; next.run && depth < 12; depth++) {
        const side = next.activeSide;
        const options = getLegalActions(next, side);
        if (!options.length) throw Error("missing legal run continuation");
        const { action, decision } = decide(next, side);
        next = execute(next, action, decision);
      }
      expect(next.run).toBeUndefined();
      expect(
        replayEvents(
          f.approach,
          next.eventLog.slice(f.approach.eventLog.length),
        ).actualFinalStateHash,
      ).toBe(hashState(next));
      return next;
    };
    const allowed = simulate(root.action);
    if (copyRezzed) {
      expect(allowed.winner).toBe("runner");
      expect(allowed.corp.credits).toBe(2);
    } else {
      expect(allowed.winner).toBeNull();
      expect(allowed.corp.credits).toBe(0);
      const alternative = simulate(pass);
      expect(alternative.winner).toBe("runner");
      expect(alternative.runner.scoreArea).toContain(f.targetAgenda);
    }
  },
);
