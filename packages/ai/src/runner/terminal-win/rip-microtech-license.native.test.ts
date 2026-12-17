import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  apply,
  toCorpTurnFromRunnerMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  MICROTECH,
  finishRun,
  limitRd,
  microtechFixture,
} from "../../../../../tests/cards/microtech-license/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

function native(s: GameState, branch: string) {
  const side = s.pendingChoice?.side ?? s.activeSide;
  const cards =
    side === "runner"
      ? [...DEMO_DECKS.demo_runner_001.cards, { id: MICROTECH, quantity: 1 }]
      : DEMO_DECKS.demo_corp_001.cards;
  const input = buildAiDecisionInput(s, side, {
    profileId: `microtech-${branch}-${side}`,
    difficulty: "hard",
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `microtech-${side}`,
      cards: cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  return { decision, input, action };
}
function play(
  s: GameState,
  a: LegalAction,
  c?: ReturnType<typeof native>["decision"]["selectedChoices"],
) {
  const out = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `microtech-native-${s.stateVersion}-${a.actionId}-${JSON.stringify(c)}`,
    ...(c ? { selectedChoices: c } : {}),
  });
  if (!out.ok) throw Error(out.error.message);
  return out.state;
}
function take(s: GameState, branch: string) {
  const d = native(s, branch);
  return { ...d, state: play(s, d.action, d.decision.selectedChoices) };
}

it("begins with the first legal install after a true successful R&D run and forces an actual mandatory-draw win", () => {
  const f = microtechFixture("microtech-real-deck-pressure", false);
  const s = finishRun(f.before, "rd");
  limitRd(s, 1);
  s.runner.clicks = 2;
  s.runner.credits = 4;
  const branch = "terminal-install";
  const d = take(s, branch);
  expect(d.action).toMatchObject({
    type: "install_card",
    source: f.source,
    runnerLicenseRdDeckPressureQuote: {
      kind: "install",
      corpDeckCountBefore: 1,
    },
  });
  expect(d.state.runner).toMatchObject({ credits: 0, clicks: 1 });
  const mill = take(d.state, branch);
  expect(mill.action).toMatchObject({
    type: "trigger_ability",
    source: f.source,
    payload: { runnerAbility: "license_trash_rd_top" },
  });
  expect(mill.state.corp.rd).toHaveLength(0);
  const pass = take(mill.state, branch);
  expect(pass.action.type).toBe("end_turn");
  let n = pass.state;
  while (n.pendingChoice) n = take(n, branch).state;
  const draw = take(n, branch);
  expect(draw.action.type).toBe("mandatory_draw");
  expect(draw.state.winner).toBe("runner");
  expect(
    replayEvents(s, draw.state.eventLog.slice(s.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(draw.state) });
  const contender = d.decision.decisionDebug?.actionAlternatives?.find(
    (c) => !c.selected && !c.excluded,
  );
  const another =
    d.input.legalActions.find((a) => a.actionId === contender?.actionId) ??
    d.input.legalActions.find((a) => a.type === "gain_credit")!;
  const second = play(s, another);
  expect(second.corp.rd).toHaveLength(1);
  expect(second.runner.rig.resources).not.toContain(f.source);
  expect(second.winner).not.toBe("runner");
  let comparison = second;
  for (let i = 0; i < 12 && !comparison.winner; i++) {
    const secondDecision = take(comparison, "terminal-strongest-alternative");
    comparison = secondDecision.state;
    if (secondDecision.action.type === "mandatory_draw") break;
  }
  expect(comparison.winner).not.toBe("runner");
  expect(
    comparison.eventLog
      .slice(s.eventLog.length)
      .some(
        (event) =>
          event.type === "mandatory_draw" ||
          event.publicPayload?.actionType === "mandatory_draw",
      ),
  ).toBe(true);
});

it.each([0, 5])(
  "native Corp at %s R&D cards picks a real recycle alternative from the same state",
  (stock) => {
    const f = microtechFixture(`microtech-corp-pressure-${stock}`);
    f.state.runner.tags = 1;
    const c = toCorpTurnFromRunnerMain(f.state);
    c.corp.credits = 7;
    limitRd(c, stock);
    const trigger = apply(
      c,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.resourceId === f.source,
    );
    const d = take(trigger, `corp-${stock}`);
    expect(d.action.type).toBe("resolve_choice");
    const shuffle = stock === 0;
    expect(d.decision.selectedChoices).toMatchObject({
      selectedOptionIds: [shuffle ? "shuffle" : "decline"],
    });
    const other = play(trigger, d.action, {
      choiceId: trigger.pendingChoice!.choiceId,
      selectedOptionIds: [shuffle ? "decline" : "shuffle"],
    });
    expect(d.state.corp.rd.length).toBe(
      shuffle ? trigger.corp.archives.length : stock,
    );
    expect(other.corp.rd.length).toBe(
      shuffle ? stock : stock + trigger.corp.archives.length,
    );
    expect(d.state.corp.hq).toEqual(c.corp.hq);
    expect(
      replayEvents(c, d.state.eventLog.slice(c.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(d.state) });
  },
);
