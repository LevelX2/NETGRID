import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { runnerHeapShuffleRecoveryDevelopments } from "./heap-shuffle-recovery";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  LIFE_IS_GOOD,
  JUNKYARD_BBS,
  lifeIsGoodAction,
  lifeIsGoodFixture,
  lifeIsGoodRecoveryRace,
} from "../../../../../tests/cards/life-is-good/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function native(s: GameState, branch: string) {
  const side = s.activeSide;
  const cards =
    side === "runner"
      ? [
          ...DEMO_DECKS.demo_runner_001.cards,
          ...[LIFE_IS_GOOD, JUNKYARD_BBS, 222, 223, 286].map((id) => ({
            id,
            quantity: 1,
          })),
          { id: 1178, quantity: 3 },
        ]
      : [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: 588, quantity: 1 },
          { id: 456, quantity: 1 },
        ];
  const input = buildAiDecisionInput(s, side, {
    profileId: `life-is-good-${branch}-${side}`,
    difficulty: "hard",
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `life-is-good-${side}`,
      cards: [
        ...new Map(
          cards.map(({ id, quantity }) => [id, { cardId: id, quantity }]),
        ).values(),
      ],
    },
  });
  const result = chooseAiAction(input);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return {
    input,
    result,
    action: input.legalActions.find((a) => a.actionId === result.actionId)!,
  };
}
function play(
  s: GameState,
  action: LegalAction,
  branch: string,
  selectedChoices?: ReturnType<typeof native>["result"]["selectedChoices"],
) {
  const out = applyAction(s, {
    matchId: s.matchId,
    side: s.activeSide,
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `life-${branch}-${s.stateVersion}-${action.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!out.ok) throw Error(out.error.message);
  return out.state;
}
function continueNative(s: GameState, branch: string, bound: number) {
  for (let i = 0; i < bound && !s.winner; i++) {
    const d = native(s, branch);
    if (d.action.type === "end_turn") break;
    s = play(s, d.action, branch, d.result.selectedChoices);
  }
  return s;
}
it("takes one justified public-heap preparation; then recovers the actual surfaced breaker", () => {
  const f = lifeIsGoodRecoveryRace("life-is-good-majority-race-positive");
  const d = native(f.state, "heap");
  const shuffle = lifeIsGoodAction(f.state, f.source, "heap")!;
  const candidates = buildActionSemanticCandidates({
    legalActions: d.input.legalActions,
    observerSide: "runner",
    stateVersion: d.input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      d.input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  expect(
    runnerHeapShuffleRecoveryDevelopments(d.input, candidates),
  ).toMatchObject([{ actionIds: [shuffle.actionId] }]);
  expect(d.action.actionId).toBe(shuffle.actionId);
  const shuffled = play(f.state, d.action, "heap", d.result.selectedChoices);
  expect(
    shuffled.cardInstances[shuffled.runner.heap.at(-1)!]?.definitionId,
  ).toBe(1178);
  const recovery = native(shuffled, "heap");
  expect(recovery.action).toMatchObject({
    source: f.junkyard,
    payload: { targetDefinitionId: 1178 },
  });
  const finished = continueNative(
    play(shuffled, recovery.action, "heap", recovery.result.selectedChoices),
    "heap",
    12,
  );
  expect(finished.winner).toBe("runner");
  expect(finished.runner.scoreArea).toContain(f.agenda);
  const ranked = d.result.decisionDebug?.actionAlternatives?.find(
    (a) => !a.selected && !a.excluded,
  );
  expect(ranked).toBeDefined();
  const alternate = d.input.legalActions.find(
    (a) => a.actionId === ranked?.actionId,
  )!;
  const other = continueNative(
    play(f.state, alternate, "heap-alternative"),
    "heap-alternative",
    12,
  );
  expect(other.runner.scoreArea).not.toContain(f.agenda);
  expect(
    replayEvents(f.state, finished.eventLog.slice(f.state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(finished) });
});
it("does not chase the same heap shuffle again after the unfavourable random result", () => {
  const f = lifeIsGoodRecoveryRace();
  const d = native(f.state, "heap-negative");
  expect(d.action.actionId).toBe(
    lifeIsGoodAction(f.state, f.source, "heap")?.actionId,
  );
  const shuffled = play(
    f.state,
    d.action,
    "heap-negative",
    d.result.selectedChoices,
  );
  expect(
    shuffled.cardInstances[shuffled.runner.heap.at(-1)!]?.definitionId,
  ).toBe(222);
  const after = native(shuffled, "heap-negative");
  expect(after.action.actionId).not.toBe(
    lifeIsGoodAction(shuffled, f.source, "heap")?.actionId,
  );
  const out = play(
    shuffled,
    after.action,
    "heap-negative",
    after.result.selectedChoices,
  );
  expect(out.runner.scoreArea).not.toContain(f.agenda);
  expect(
    replayEvents(f.state, out.eventLog.slice(f.state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(out) });
});
it("does not spend the last click on either purposeless shuffle, but acknowledges the exact private peek if opened", () => {
  const f = lifeIsGoodFixture("life-is-good-private-native");
  f.state.runner.clicks = 1;
  const d = native(f.state, "no-payoff");
  expect(d.action.source).not.toBe(f.source);
  const alternate = lifeIsGoodAction(f.state, f.source, "stack")!;
  const explored = play(f.state, alternate, "information-alternative");
  const choice = native(explored, "information-alternative");
  expect(choice.action.type).toBe("resolve_choice");
  const settled = play(
    explored,
    choice.action,
    "information-alternative",
    choice.result.selectedChoices,
  );
  expect(settled.runner.stack).toEqual(explored.runner.stack);
  expect(settled.runner.grip).toEqual(f.state.runner.grip);
  expect(settled.pendingChoice).toBeUndefined();
  play(f.state, d.action, "no-payoff", d.result.selectedChoices);
});
