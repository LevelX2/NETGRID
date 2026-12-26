import { compareMove } from "./players";
import { it, expect } from "vitest";
import {
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index";
import {
  apply,
  applyChoice,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { loanSetup, programSale, sellCards } from "./loan-fixture";
import { chroniclePerspectives } from "./schlaghund-chronicle";
it.each([278, 223])(
  "LION-23 pays before sale proceeds after installing %i",
  (def) => {
    const { s, initial, loan, event, other } = loanSetup(def);
    const lost = def === 278;
    expect(s.runner.credits).toBe(lost ? 7 : 10);
    const open = apply(
      s,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    const numbered = compareMove(open, "runner", {
      type: "resolve_choice",
      optionIndex: open.pendingChoice!.options.findIndex(
        (o) => o.value === loan,
      ),
    });
    expect(hashState(numbered)).toBe(hashState(sellCards(open, [loan])));
    for (const ids of [[loan], [loan, other], [other, loan]]) {
      const end = sellCards(open, ids);
      expect(end.winner).toBe(lost ? "corp" : null);
      expect(end.runner.credits).toBe(lost ? 7 : 3 * ids.length);
      expect(end.runner.heap).toEqual(expect.arrayContaining(ids));
      expect(end.pendingChoice).toBeUndefined();
      if (lost)
        for (const side of ["runner", "corp"] as const)
          expect(getLegalActions(end, side)).toEqual([]);
      expect(validateGameState(end).errors).toEqual([]);
      for (const side of ["corp", "runner"] as const) {
        for (const events of chroniclePerspectives(
          end,
          open.eventLog.length,
          side,
        )) {
          const effects = events
            .at(-1)!
            .publicPayload.resolvedEffects?.filter(
              (e) => e.kind === "pay_credits_or_lose_game",
            );
          expect(effects).toMatchObject([
            {
              sourceDefinitionId: 380,
              paidCredits: lost ? 0 : 10,
              gameLost: lost,
              amount: 10,
            },
          ]);
        }
      }
      const replay = replayEvents(
        initial,
        end.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(end));
    }
  },
);
it.each([250, 1324])(
  "LION-23 resolves program protection or storage by %i",
  (extra) => {
    const { s, guard, p, event } = programSale(extra);
    const sel = apply(
      s,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );

    const held = sellCards(sel, [p]);
    const check = (end: typeof s) => {
      expect(validateGameState(end).errors).toEqual([]);
      const replay = replayEvents(s, end.eventLog.slice(s.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(end));
    };
    if (extra === 250) {
      expect(held.runner.credits).toBe(s.runner.credits);
      for (const patch of [
        { gainPerTrashed: 8 },
        { saleSourceCardId: p },
        { targetCardIds: guard },
        { source: "other" },
      ]) {
        const bad = structuredClone(held);
        Object.assign(bad.imminentEvent!.payload, patch);
        const before = structuredClone(bad);
        const reason =
          "targetCardIds" in patch || "source" in patch
            ? "runner_departure_progress_invalid"
            : "runner_sale_binding_invalid";
        expect(validateGameState(bad).errors).toContain(reason);
        expect(() => applyChoice(bad, "runner", "pass")).toThrow(reason);
        expect(bad).toEqual(before);
      }
      const second = applyChoice(held, "runner", "pass");
      const sold = applyChoice(second, "runner", "pass");
      expect(sold.runner.credits).toBe(s.runner.credits + 3);
      expect(sold.runner.heap).toContain(p);
      check(sold);
      for (const w of [held, second]) {
        const choosing = applyChoice(
          w,
          "runner",
          w.pendingChoice!.options.find((o) => o.id !== "pass")!.id,
        );
        const saved = applyChoice(
          JSON.parse(JSON.stringify(choosing)),
          "runner",
          p,
        );
        expect(saved.runner.rig.programs).toContain(p);
        expect(saved.runner.credits).toBe(
          s.runner.credits - (w === held ? 0 : 1),
        );
        expect(w === held ? saved.runner.heap : saved.runner.grip).toContain(
          guard,
        );
        expect(saved.pendingChoice).toBeUndefined();
        expect(saved.eventLog.at(-1)?.publicPayload.gainedCredits).toBe(0);
        check(saved);
      }
    } else {
      expect(held.pendingChoice?.source).toBe("runner.trashed_program_reserve");
      const kept = applyChoice(held, "runner", "store:" + p);
      expect(kept.runner.credits).toBe(s.runner.credits + 3);
      expect(kept.runner.heap).not.toContain(p);
      expect(kept.trashedProgramReserveUsed?.[guard]).toBe(kept.turnSerial);
      check(kept);
    }
  },
);
