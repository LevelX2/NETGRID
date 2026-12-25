import { expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  ninja,
  ninjaEncounter,
  ninjaTrash,
} from "../../../../../tests/cards/ninja/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([4, 3])(
  "binds actual Stealth costs with %i credits and compares two real endings",
  (bits) => {
    const f = ninjaEncounter({ bits, alternative: 276 });
    const decide = (s: GameState, side: Side, branch: string) => {
      const deck =
        side === "corp"
          ? ONR_V1_CORP_DECK.cards
          : [
              ...ONR_V1_RUNNER_DECK.cards,
              { id: ninja, quantity: 1 },
              { id: 223, quantity: 1 },
              { id: 247, quantity: 1 },
            ];
      const input = buildAiDecisionInput(s, side, {
        difficulty: "hard",
        profileId: `ninja-${bits}-${side}-${branch}`,
        ownDeckSnapshot: {
          deckSnapshotId: `ninja-${side}`,
          side,
          cards: deck.map(({ id, quantity }) => ({ cardId: id, quantity })),
        },
      });
      const choice = chooseAiAction(input);
      expect(choice).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      const action = input.legalActions.find(
        (a) => a.actionId === choice.actionId,
      )!;
      expect(action).toBeDefined();
      return { input, action, choices: choice.selectedChoices };
    };
    const play = (
      s: GameState,
      id: string,
      selectedChoices?: ReturnType<typeof decide>["choices"],
    ) => {
      const r = applyAction(s, {
        matchId: s.matchId,
        side: s.activeSide,
        actionId: id,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: `ninja:${s.stateVersion}:${id}`,
        ...(selectedChoices ? { selectedChoices } : {}),
      });
      if (!r.ok) throw Error(r.error.message);
      return r.state;
    };
    const first = decide(f.encounter, "runner", "root");
    const pump = first.input.legalActions.find(
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    )!;
    const decline = first.input.legalActions.find(
      (a) => a.type === "continue_run",
    )!;
    expect(first.action.actionId).toBe((bits === 4 ? pump : decline).actionId);
    let branchAtChoice: GameState | undefined;
    function finish(
      s: GameState,
      id: string,
      branch: string,
      choices?: ReturnType<typeof decide>["choices"],
    ) {
      let next = play(s, id, choices);
      for (let i = 0; i < 12 && next.run && !next.winner; i++) {
        const pick = decide(next, next.activeSide, branch);
        if (
          pick.action.payload?.runnerAbility === ninjaTrash &&
          branch === "best"
        ) {
          expect(pick.action.costs.flatMap((cost) =>
            cost.trashInstalledCardId ? [cost.trashInstalledCardId] : [],
          )).toEqual([f.stealthSources[1]]);
          branchAtChoice = next;
        }
        next = play(next, pick.action.actionId, pick.choices);
      }
      expect(
        replayEvents(s, next.eventLog.slice(s.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(next));
      return next;
    }
    const best = finish(
      f.encounter,
      first.action.actionId,
      "best",
      first.choices,
    );
    const other = finish(
      f.encounter,
      (bits === 4 ? decline : pump).actionId,
      "other",
    );
    expect(best.winner).toBe(bits === 4 ? "runner" : null);
    expect(best.runner.credits).toBe(11);
    expect(best.corp.archives.includes(f.ice)).toBe(bits === 4);
    expect(other.winner).toBeNull();
    expect(other.corp.archives).not.toContain(f.ice);
    if (bits === 4) {
      expect(branchAtChoice).toBeDefined();
      const losingSource = decide(
        branchAtChoice!,
        "runner",
        "price-check",
      ).input.legalActions.find(
        (a) =>
          a.payload?.runnerAbility === ninjaTrash &&
          a.costs.some((cost) => cost.trashInstalledCardId === f.stealthSources[0]),
      )!;
      const alternatePrice = finish(
        branchAtChoice!,
        losingSource.actionId,
        "other-price",
      );
      expect(alternatePrice.winner).toBe("runner");
      expect(alternatePrice.runner.heap).toContain(f.stealthSources[0]);
      expect(best.runner.rig.programs).toContain(f.stealthSources[0]);
      expect(best.runner.heap).toContain(f.stealthSources[1]);
    } else {
      expect(best.cardInstances[f.stealthSources[0]!]?.counters?.bit).toBe(3);
      expect(other.cardInstances[f.stealthSources[0]!]?.counters?.bit).toBe(1);
    }
  },
);
