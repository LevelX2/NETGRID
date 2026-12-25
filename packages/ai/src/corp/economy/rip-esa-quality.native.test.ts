import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  installEsa,
  esaFixture,
  esaQuality,
} from "../../../../../tests/cards/esa-quality/fixture";
import { addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

function futureRez(s: GameState) {
  const id = addRezzedCorpRootForTest(
    s,
    556,
    "r3",
    "separate-liquid-credit-rez",
  );
  s.cardInstances[id]!.rezzed = false;
  s.cardInstances[id]!.faceup = false;
  return id;
}

function ai(s: GameState) {
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    decisionId: `${s.matchId}:${s.stateVersion}:esa`,
    ownDeckSnapshot: {
      deckSnapshotId: "esa-corp",
      side: "corp",
      cards: [
        { cardId: esaQuality, quantity: 1 },
        { cardId: 556, quantity: 1 },
      ],
    },
  });
  const d = chooseAiAction(input);
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const selected = input.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(selected).toBeDefined();
  return { selected };
}

function apply(s: GameState, choice: LegalAction) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: choice.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `esa:${s.stateVersion}:${choice.actionId}`,
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}

it("chooses the no-click liquid credit rather than spending a click, then spends it on a real independent rez", () => {
  const f = esaFixture("esa-native-liquid");
  const target = futureRez(f.state);
  const installed = installEsa(f.state, f.id);
  const nativeRez = ai(installed);
  expect(nativeRez.selected).toMatchObject({ type: "rez_card", source: f.id });
  const original = apply(installed, nativeRez.selected);
  expect(original.corp.credits).toBe(0);
  expect(
    getLegalActions(original, "corp").some(
      (a) => a.source === target && a.type === "rez_card",
    ),
  ).toBe(false);
  const selected = ai(original);
  expect(selected.selected).toMatchObject({
    type: "activated_card_ability",
    source: f.id,
    costs: [],
  });
  const funds = apply(original, selected.selected);
  expect(funds.corp.credits).toBe(1);
  expect(funds.corp.clicks).toBe(original.corp.clicks);
  expect(funds.cardInstances[f.id]!.counters?.quality ?? 0).toBe(0);
  const rez = getLegalActions(funds, "corp").find(
    (a) => a.source === target && a.type === "rez_card",
  )!;
  expect(rez.costs).toEqual([{ credits: 1 }]);
  const result = apply(funds, rez);
  expect(result.cardInstances[target]!.rezzed).toBe(true);
  expect(result.corp.credits).toBe(0);
  // Compare the actual current basic +1 credit offer, not an arbitrary
  // debug alternative that could be a different action with other costs.
  const alternate = getLegalActions(original, "corp").find(
    (a) => a.type === "gain_credit" && a.source === "basic_action",
  )!;
  expect(alternate).toBeDefined();
  const other = apply(original, alternate);
  expect(other.cardInstances[f.id]!.counters?.quality).toBe(1);
  expect(other.corp.credits).toBe(funds.corp.credits);
  expect(other.corp.clicks).toBe(original.corp.clicks - 1);
  expect(funds.corp.clicks).toBe(other.corp.clicks + 1);
  expect(
    replayEvents(installed, result.eventLog.slice(installed.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result));
  for (const end of [result, other])
    expect(
      replayEvents(original, end.eventLog.slice(original.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(end));
});
