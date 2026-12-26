import type { CorpStrategyProbe } from "../../plans/corp-strategy-probe";
import { corpContext } from "../../runtime/plan-first/corp";
import { candidates as visibleCandidates } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { getLegalActions, replayEvents, hashState } from "@netgrid/engine";
import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { apply, toRunnerTurnFromCorpMain, toCorpTurnFromRunnerMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  sellOffDeck,
  sellOffFixture,
} from "../../../../../tests/cards/technology-sell-off/fixture";

it.each([
  [15, 5, 4],
  [5, 2, 3],
] as const)(
  "chooses safe immediate liquidity from %s cards and executes the adjacent alternative",
  (size, best, alternative) => {
    const f = sellOffFixture(size);
    const input = buildAiDecisionInput(f.state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "sell-off-native",
        side: "corp",
        cards: sellOffDeck,
      },
    });
    const strategy: CorpStrategyProbe = {};
    corpContext(input, visibleCandidates(input), undefined, undefined, strategy);
    const refusals = strategy.resources!.refusals;
    const binding = (n: number) => ({
      action: input.legalActions.find(a => a.source === f.sellOff &&
        a.payload?.operationRdTrashAmount === n)!.actionId,
      version: f.state.stateVersion, source: f.sellOff, kind: "play_operation",
    });
    expect(refusals).toContainEqual({ ...binding(1), reason: "low_yield" });
    if (size === 15)
      for (const n of [2, 3, 4])
        expect(refusals).toContainEqual({ ...binding(n), reason: "grouped" });
    if (size === 5)
      expect(refusals).toContainEqual({ ...binding(5), reason: "draw_horizon" });
    expect(refusals.some(x => x.action === binding(best).action)).toBe(false);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const chosen = getLegalActions(f.state, "corp").find(
      (a) => a.actionId === decision.actionId,
    );
    expect(chosen).toMatchObject({
      source: f.sellOff,
      payload: { operationRdTrashAmount: best },
    });
    for (const n of [best, alternative]) {
      const s = apply(
        f.state,
        "corp",
        (a) =>
          a.source === f.sellOff && a.payload?.operationRdTrashAmount === n,
      );
      // Printed #1155: trash the top N actual R&D instances, +2C each.
      // Starting 1C pays the operation; this is not future draw income.
      expect(s.corp.credits).toBe(2 * n);
      expect(s.corp.clicks).toBe(f.state.corp.clicks - 1);
      expect(s.corp.rd).toEqual(f.before.slice(n));
      expect(s.corp.archives).toEqual(expect.arrayContaining([f.sellOff, ...f.before.slice(0, n)]));
      const next = f.before[n]!;
      expect(next).toBeDefined();
      // Controlled immediate end-turn/pass, not an opponent strategy claim.
      const following = toCorpTurnFromRunnerMain(toRunnerTurnFromCorpMain(s));
      expect(following.corp.hq).toContain(next);
      expect(following.corp.rd).toEqual(f.before.slice(n + 1));
      expect(following.corp.credits).toBe(2 * n);
      for (const end of [s, following]) expect(
        replayEvents(f.state, end.eventLog.slice(f.state.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(end));
    }
  },
);
