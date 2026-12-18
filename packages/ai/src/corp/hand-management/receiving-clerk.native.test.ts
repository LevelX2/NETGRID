import { afterEach, expect, it } from "vitest";
import { applyAction, getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  activateCorpDrawDiscard,
  assertCorpDiscardReplay,
  corpDrawDiscardFixture,
  exactCorpHand,
} from "../../../../engine/src/test-fixtures/corp-draw-discard-fixture";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

it.each([false, true])(
  "uses Mika's actual ICE-only private choice and bound credit receipt (reallocation=%s)",
  (investmentFirm) => {
    const f = corpDrawDiscardFixture({ investmentFirm });
    matches.add(f.state.matchId);
    const [agenda, wall, sentry] = exactCorpHand(f.state, [628, 635, 622]);
    const before = structuredClone(f.state);
    let state = activateCorpDrawDiscard(f.state, f.sourceId);
    expect(state.corp.hq).toEqual(before.corp.hq);
    expect(state.corp.rd).toEqual(before.corp.rd);
    expect(state.corp.credits).toBe(before.corp.credits);
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();

    function choose(
      current: GameState,
      expectedOwner: "corp.hand_and_agenda_management" | "corp.economy",
    ) {
      const input = buildAiDecisionInput(current, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: {
          side: "corp",
          deckSnapshotId: "mika-ice-salvage",
          cards: f.deck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      Object.assign(input, buildAiDecisionInputDto(input));
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe(expectedOwner);
      expect(decision.selectedChoices).toBeDefined();
      const result = applyAction(current, {
        matchId: current.matchId,
        side: "corp",
        actionId: decision.actionId!,
        clientKnownStateVersion: current.stateVersion,
        selectedChoices: decision.selectedChoices!,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw Error(result.error.code);
      return { input, state: result.state };
    }

    const discard = choose(state, "corp.hand_and_agenda_management");
    expect(
      discard.input.playerView.pendingChoice?.options
        .map((o) => o.value)
        .sort(),
    ).toEqual([wall, sentry].sort());
    state = discard.state;
    const removed = [wall!, sentry!].filter(
      (id) => !state.corp.hq.includes(id),
    );
    expect(removed).toHaveLength(1);
    expect(state.corp.archives).toContain(removed[0]);
    expect(state.cardInstances[removed[0]!]!.faceup).toBe(false);
    for (const side of ["corp", "runner"] as const)
      expect(
        JSON.stringify(
          getPlayerView(state, side).publicEvents.slice(before.eventLog.length),
        ),
      ).not.toContain(removed[0]!);
    expect(state.corp.hq).toContain(agenda);
    expect(state.corp.rd).toEqual(before.corp.rd);
    if (investmentFirm) {
      expect(state.corp.credits).toBe(before.corp.credits);
      expect(state.pendingCorpCreditGainReplacement).toMatchObject({
        sourceDefinitionId: 1245,
        requestedAmount: 3,
      });
      state = choose(state, "corp.economy").state;
    }
    expect(state.corp.credits).toBe(before.corp.credits + 3);
    expect(state.corp.clicks).toBe(before.corp.clicks - 1);
    expect(state.pendingChoice).toBeUndefined();
    assertCorpDiscardReplay(before, state);
  },
);
