import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { resetStrategicIntentMemory } from "../strategic-intent-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  apply,
  assertReplay,
  lars,
  larsCorpDeck,
  larsFixture,
  larsRunnerDeck,
  matchingAgenda,
  putAgenda,
  requirement,
  score,
  standardEnd,
} from "../../../../tests/chrysalid-matrix/lars-dali/fixture";
import type { GameState, Side } from "@netgrid/shared";

beforeEach(() => {
  resetResidentPlanPortfolioMemory();
  resetStrategicIntentMemory();
});
function nativeInput(state: GameState, side: Side) {
  const deck = side === "corp" ? larsCorpDeck : larsRunnerDeck;
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
}
function decide(state: GameState, side: Side) {
  const input = nativeInput(state, side);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  expect(action).toBeDefined();
  expect(decision.fallbackUsed).toBe(false);
  return {
    action: action!,
    next: apply(state, action!, decision.selectedChoices),
    input,
  };
}

it("Corp plans the two real additional advancements, then scores and wins when the visible effective requirement is met", () => {
  const f = larsFixture({ seed: "native-lars-actual-score" });
  f.state.corpBonusAgendaPoints = 3;
  f.state.corp.clicks = 2;
  f.state.corp.credits = 6;
  const first = putAgenda(f.state, matchingAgenda, "r1");
  const target = putAgenda(f.state, matchingAgenda, "r2");
  const start = score(f.state, first);
  const a = decide(start, "corp");
  expect(
    a.input.playerView.servers.find((s) => s.id === "r2")?.root[0],
  ).toMatchObject({
    definitionId: matchingAgenda,
    advancementRequirement: requirement + 2,
  });
  const concealed = nativeInput(start, "runner").playerView.servers.find(
    (s) => s.id === "r2",
  )?.root[0];
  expect(concealed).toMatchObject({ known: false });
  expect(concealed?.advancementRequirement).toBeUndefined();
  expect(concealed?.agendaDifficultyModifier).toBeUndefined();
  expect(a.action.type).toBe("advance_card");
  expect(a.next.cardInstances[target]?.advancementCounters).toBe(
    requirement + 1,
  );
  const b = decide(a.next, "corp");
  expect(b.action.type).toBe("advance_card");
  expect(b.next.cardInstances[target]?.advancementCounters).toBe(
    requirement + 2,
  );
  const scored = decide(b.next, "corp");
  expect(scored.action.type).toBe("score_agenda");
  expect(scored.next.corp.scoreArea).toContain(target);
  expect(scored.next.winner).toBe("corp");
  assertReplay(f.state, scored.next);
});

it("Corp immediately scores at printed difficulty with a visible same-title agenda but no prior Corp score", () => {
  const f = larsFixture({ seed: "native-lars-no-score" });
  f.state.corp.clicks = 0;
  f.state.corpBonusAgendaPoints = 5;
  putAgenda(f.state, matchingAgenda, "r1", requirement - 1);
  const target = putAgenda(f.state, matchingAgenda, "r2");
  const result = decide(f.state, "corp");
  expect(
    result.input.playerView.servers.find((s) => s.id === "r2")?.root[0]
      ?.advancementRequirement,
  ).toBe(requirement);
  expect(result.action.type).toBe("score_agenda");
  expect(result.next.corp.scoreArea).toEqual([target]);
  expect(result.next.winner).toBe("corp");
  assertReplay(f.state, result.next);
});

it("Runner uses ordinary legal turn closure, resolving the mandatory trash without an invented action", () => {
  const f = larsFixture({ seed: "native-lars-tagged" });
  const state = standardEnd(f.state);
  state.runner.clicks = 0;
  state.runner.tags = 1;
  const result = decide(state, "runner");
  expect(result.action.type).toBe("end_turn");
  expect(result.action.abilityRef).toBeUndefined();
  expect(result.next.runner.heap).toContain(f.source);
  expect(result.next.eventModificationWindow?.eventType).not.toBe(
    "runner_installed_trash",
  );
  assertReplay(state, result.next);

  const hint = AI_HINTS_BY_CARD.get(lars)!;
  expect(hint.valueHints?.startOfTurnCreditLoss).toBe(2);
  expect(hint.actionCapacityProfiles).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        class: "action_debt",
        reliability: "mandatory",
        timing: "start_of_turn",
        amount: 1,
      }),
    ]),
  );
  expect(hint.effects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "global_modifier",
        scope: "corp",
        amount: 2,
        agendaDifficultyCondition: {
          kind: "corp_previously_scored_same_title",
        },
      }),
    ]),
  );
  expect(hint.actionCapabilitySemantics).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        capabilityKey: "tagged_end_turn_unpreventable_self_trash",
        conditions: [{ kind: "requires_runner_tagged" }],
        effects: [
          expect.objectContaining({
            target: "risk.tagged_unpreventable_source_trash",
          }),
        ],
      }),
    ]),
  );
});
