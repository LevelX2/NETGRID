import { expect, it } from "vitest";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { assessCorpScoreProtection } from "./corp-score-protection-assessment";
import {
  apply,
  approach,
  assertReplay,
  corpDeck,
  deusExMachina,
  offer,
} from "../../../../tests/chrysalid-matrix/deus-ex-machina/fixture";

const snapshot = {
  deckSnapshotId: corpDeck.id,
  side: "corp" as const,
  cards: corpDeck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
};

it("proves the non-guaranteed encounter stop separately from the funded printed payment", () => {
  const f = deusExMachina({ credits: 3 });
  const ready = approach(f.state, f.ice);
  const input = buildAiDecisionInput(ready, "corp", {
    ownDeckSnapshot: snapshot,
    difficulty: "hard",
    decisionId: "deus-exact-run-risk",
  });
  const card = input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!;
  const assess = (spend: number, left: number) => {
    const action = input.legalActions.find(
      (a) => a.type === "rez_ice" && a.payload?.variableRezValue === spend,
    )!;
    const projected = card.effectivePostRezActionRunQuotes!.find(
      (q) => q.complete && q.actionId === action.actionId,
    );
    if (!projected?.complete) throw Error("deus_projected_ice_unavailable");
    return assessCorpScoreProtection({
      serverIce: [
        {
          ...card,
          rezzed: true,
          effectiveRunQuote: projected.effectiveRunQuote,
        },
      ],
      runnerRig: [],
      runnerCredits: 20,
      corpEncounterCredits: left,
      maximumRunnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
    });
  };
  // Each die survives on four of six faces, independently: (2/3)^2 = 4/9,
  // (2/3)^3 = 8/27. With one spare Corp credit and no decoder the paid
  // printed routine stops every surviving branch.
  expect(assess(2, 0)).toMatchObject({
    knowledge: "known",
    runnerAccessSuccessProbability: { numerator: 4, denominator: 9 },
  });
  expect(assess(2, 1)).toMatchObject({
    knowledge: "known",
    runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  expect(assess(3, 0)).toMatchObject({
    knowledge: "known",
    runnerAccessSuccessProbability: { numerator: 8, denominator: 27 },
  });
});

it("native Corp preserves the paid stop without a decoder and changes its response to a visible decoder", () => {
  const decisions = [false, true].map((breaker) => {
    const f = deusExMachina({ credits: 3, threatenedRemote: true, breaker });
    const ready = approach(f.state, f.ice, f.serverId);
    const input = buildAiDecisionInput(ready, "corp", {
      ownDeckSnapshot: snapshot,
      difficulty: "hard",
      decisionId: "deus-native-rez-risk",
    });
    expect(
      input.legalActions
        .filter((a) => a.type === "rez_ice")
        .map((a) => a.payload?.variableRezValue)
        .sort(),
    ).toEqual([2, 3]);
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    const available = offer(
      ready,
      "corp",
      (a) => a.actionId === decision.actionId,
    );
    const result = apply(ready, available, decision.selectedChoices);
    assertReplay(f.state, result);
    return { available, result, ice: f.ice };
  });
  expect(decisions[0]?.available).toMatchObject({
    type: "rez_ice",
    payload: { variableRezValue: 2 },
  });
  expect(
    decisions[0]?.result.cardInstances[decisions[0].ice]?.variableIceState
      ?.value,
  ).toBe(2);
  expect(decisions[0]?.result.corp.credits).toBe(1);
  expect(decisions[1]?.available).toMatchObject({
    type: "rez_ice",
    payload: { variableRezValue: 3 },
  });
  expect(decisions[1]?.result.corp.credits).toBe(0);
});
