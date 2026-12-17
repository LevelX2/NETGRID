import { expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction, Side } from "@netgrid/shared";
import {
  apply,
  toCorpTurnFromRunnerMain,
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  bypassCode,
  bypassCodeFixture,
} from "../../../../../tests/cards/bypass-code/fixture";
import {
  insidiousBug,
  insidiousBugFixture,
} from "../../../../../tests/cards/insidious-bug/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildCorpPurgeBoardFacts } from "../../corp/virus-pressure/corp-purge-board-facts";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";

it("uses the two publicly marked counters for an actual winning route; the unmarked alternative is defended", () => {
  const f = bypassCodeFixture({ credits: 7 });
  const initial = f.state;
  const ids = ["native-bug-left", "native-bug-right"];
  for (const id of ids) {
    initial.runner.grip.push(id);
    initial.cardInstances[id] = {
      ...initial.cardInstances[f.source]!,
      instanceId: id,
      definitionId: insidiousBug,
    };
  }
  const startPredicate = (a: LegalAction) =>
    a.type === "start_run" && a.payload?.serverId === "r1";
  function input(s: GameState, side: Side, branch: string) {
    const deck =
      side === "corp"
        ? [
            ...ONR_V1_CORP_DECK.cards,
            { id: 491, quantity: 3 },
            { id: 599, quantity: 3 },
          ]
        : [
            ...ONR_V1_RUNNER_DECK.cards,
            { id: bypassCode, quantity: 1 },
            { id: insidiousBug, quantity: 2 },
          ];
    return buildAiDecisionInput(s, side, {
      difficulty: "hard",
      profileId: `insidious-bug-${branch}-${side}`,
      ownDeckSnapshot: {
        deckSnapshotId: `insidious-bug-${side}`,
        side,
        cards: [
          ...new Map(
            deck.map(({ id, quantity }) => [id, { cardId: id, quantity }]),
          ).values(),
        ],
      },
    });
  }
  function native(s: GameState, branch: string) {
    const i = input(s, s.activeSide, branch);
    const result = chooseAiAction(i);
    expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const offer = i.legalActions.find((a) => a.actionId === result.actionId)!;
    expect(offer).toBeDefined();
    const next = applyAction(s, {
      matchId: s.matchId,
      side: s.activeSide,
      actionId: offer.actionId,
      clientKnownStateVersion: s.stateVersion,
      idempotencyKey: `insidious-bug-${branch}:${s.stateVersion}`,
      ...(result.selectedChoices
        ? { selectedChoices: result.selectedChoices }
        : {}),
    });
    if (!next.ok) throw Error(next.error.message);
    const rankedAlternative = result.decisionDebug?.actionAlternatives?.find(
      (candidate) => !candidate.selected && !candidate.excluded,
    );
    return {
      state: next.state,
      offer,
      alternative: i.legalActions.find(
        (a) => a.actionId === rankedAlternative?.actionId,
      ),
    };
  }
  let marked = initial;
  for (const id of ids)
    marked = apply(
      marked,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
  marked = apply(marked, "runner", startPredicate);
  marked = apply(marked, "corp", (a) => a.type === "decline_rez");
  marked = apply(marked, "runner", (a) => a.type === "jack_out");
  expect(marked.cardInstances[f.outer!]?.counters?.bug).toBe(2);
  const knownOpen = input(marked, "runner", "marked");
  const openRoute = evaluateRunnerRunTargets({ input: knownOpen }).find(
    (target) =>
      knownOpen.legalActions.some(
        (a) => a.actionId === target.actionId && startPredicate(a),
      ),
  );
  expect(openRoute?.routeQuote?.reachability).toBe("guaranteed_access");
  const first = native(marked, "marked");
  expect(startPredicate(first.offer)).toBe(true);
  let s = first.state;
  const runActions = [];
  for (let i = 0; s.run && !s.winner && i < 10; i++) {
    const decision = native(s, "marked");
    runActions.push(decision.offer.type);
    s = decision.state;
  }
  expect(runActions).not.toContain("rez_ice");
  expect(s.winner).toBe("runner");
  expect(first.alternative).toBeDefined();
  let alternative = apply(
    marked,
    "runner",
    (a) => a.actionId === first.alternative?.actionId,
  );
  for (let i = 0; alternative.run && !alternative.winner && i < 10; i++) {
    alternative = native(alternative, "strongest-alternative").state;
  }
  expect(alternative.winner).toBeNull();
  expect(alternative.runner.clicks).toBe(0);
  expect(
    replayEvents(initial, alternative.eventLog.slice(initial.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(alternative));

  expect(
    replayEvents(initial, s.eventLog.slice(initial.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(s));

  let defended = apply(initial, "runner", startPredicate);
  const corp = native(defended, "unmarked");
  expect(corp.offer.type).toBe("rez_ice");
  defended = native(corp.state, "unmarked").state;
  expect(defended.winner).toBeNull();
  expect(
    replayEvents(initial, defended.eventLog.slice(initial.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(defended));
});

it.each([1, 2])(
  "counts %i markers but treats only a real rez lock as an active purge benefit",
  (amount) => {
    const f = insidiousBugFixture(amount);
    let state = f.state;
    for (const id of f.programs)
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      );
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    );
    state = apply(state, "corp", (a) => a.type === "decline_rez");
    state = apply(state, "runner", (a) => a.type === "continue_run");
    state = toCorpTurnFromRunnerMain(state);
    const corp = getPlayerView(state, "corp");
    expect(
      corp.legalActions.some((a) => a.type === "purge_virus_counters"),
    ).toBe(true);
    expect(buildCorpPurgeBoardFacts(corp).iceAt(f.target)).toMatchObject({
      totalCounters: amount,
      activeCounterTotal: amount === 2 ? 2 : 0,
    });
  },
);
