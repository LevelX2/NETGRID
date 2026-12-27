import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  statisticalAnalysis,
  statisticalFixture,
} from "../../../../../tests/cards/statistical-analysis/fixture";

const begin = (f: ReturnType<typeof statisticalFixture>) =>
  apply(
    f.state,
    "corp",
    (a) => a.source === f.analysis && a.type === "play_operation",
  );
function choose(s: ReturnType<typeof begin>, ids: string[]) {
  const legal = getLegalActions(s, "corp");
  const offers = buildMatchPlayerOffer(getPlayerView(s, "corp"));
  const a =
    offers.legalActions[legal.findIndex((a) => a.type === "resolve_choice")]!;
  const choice = s.pendingChoice!;
  const selected = {
    choiceId: choice.stateVersion + 1,
    selectedOptionIds: ids.map(
      (id) => choice.options.findIndex((o) => o.value === id) + 1,
    ),
  };
  const b = bindMatchActionOffer(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: a.actionId,
    selectedChoices: selected,
    clientKnownStateVersion: s.stateVersion,
    clientKnownMatchVersion: 1,
    idempotencyKey: "stats-native-numbered",
  });
  if (!("action" in b)) throw Error(b.errorCode);
  return applyAction(s, b.action);
}
it("draws three and puts any two distinct HQ cards on top in selected order with no leak or shuffle", () => {
  const f = statisticalFixture();
  const s = begin(f);
  expect(s.corp.credits).toBe(0);
  expect(s.corp.hq).toEqual(expect.arrayContaining(f.top.slice(0, 3)));
  expect(s.pendingChoice).toMatchObject({
    selectionOrdering: "ordered",
    minSelections: 2,
    maxSelections: 2,
  });
  expect(getPlayerView(s, "runner").pendingChoice).toBeUndefined();
  expect(choose(s, [f.one, f.one]).ok).toBe(false);
  expect(choose(s, [f.one]).ok).toBe(false);
  const r = choose(s, [f.two, f.one]);
  if (!r.ok) throw Error(r.error.message);
  expect(r.state.corp.rd.slice(0, 3)).toEqual([f.two, f.one, f.top[3]]);
  expect(r.state.corp.hq).toEqual(s.corp.hq.filter((id) => id !== f.one && id !== f.two));
  const action = getLegalActions(s, "corp").find((a) => a.type === "resolve_choice")!;
  const before = hashState(s);
  expect(applyAction(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: s.stateVersion,
    selectedChoices: {
      choiceId: s.pendingChoice!.choiceId,
      selectedOptionIds: [s.pendingChoice!.options.find((o) => o.value === f.one)!.id, `card_${f.top[3]}`],
    },
  }).ok).toBe(false);
  expect(hashState(s)).toBe(before);
  expect(r.state.randomCounter).toBe(f.state.randomCounter);
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(r.state, side).publicEvents.slice(-2);
    expect(events[0]!.publicPayload).toMatchObject({
      sourceDefinitionId: statisticalAnalysis,
      orderedHqOnRdStatus: "offered",
      orderedHqOnRdDrawnCount: 3,
    });
    expect(events[1]!.publicPayload).toMatchObject({
      sourceDefinitionId: statisticalAnalysis,
      orderedHqOnRdStatus: "placed",
      orderedHqOnRdCount: 2,
    });
    expect(JSON.stringify(events)).not.toContain(f.one);
    expect(JSON.stringify(events)).not.toContain(f.two);
  }
  expect(
    replayEvents(f.state, r.state.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(r.state));
});
it("waits for Strategic Planning Group to bottom its selected draw before starting the independent HQ ordering", () => {
  const f = statisticalFixture({ replacement: true });
  const pending = begin(f);
  expect(pending.pendingChoice?.source).toContain(
    "strategic_planning_group_draw",
  );
  expect(pending.pendingCorpDraw?.drawnCardIds).toEqual(f.top.slice(0, 4));
  expect(pending.pendingCorpDraw?.continuation).toMatchObject({
    kind: "public_draw_result", afterDraw: "order_hq_on_rd",
    sourceCardId: f.analysis, sourceDefinitionId: statisticalAnalysis,
    drawnCount: 4, transactionId: pending.pendingCorpDraw?.transactionId,
  });
  const bottomed = applyChoice(pending, "corp", `bottom_${f.top[0]}`);
  expect(bottomed.pendingCorpDraw).toBeUndefined();
  expect(bottomed.corp.rd.at(-1)).toBe(f.top[0]);
  expect(
    bottomed.pendingChoice?.options.some((o) => o.value === f.top[0]),
  ).toBe(false);
  const outcome = choose(bottomed, [f.top[1]!, f.agenda]);
  if (!outcome.ok) throw Error(outcome.error.message);
  expect(outcome.state.corp.rd.slice(0, 2)).toEqual([f.top[1], f.agenda]);
  expect(outcome.state.corp.rd.at(-1)).toBe(f.top[0]);
});
it("uses the normal draw loss rather than opening an ordering window when R&D runs out", () => {
  const f = statisticalFixture({ deckLimit: 2 });
  const s = begin(f);
  expect(s.winner).toBe("runner");
  expect(s.pendingChoice).toBeUndefined();
});
