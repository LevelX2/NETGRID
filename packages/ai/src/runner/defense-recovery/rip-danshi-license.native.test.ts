import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  ARASAKA,
  DANSHI,
  danshiFixture,
  danshiRemove,
} from "../../../../../tests/cards/danshi-license/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

function native(s: GameState, branch: string) {
  const side = s.activeSide;
  const input = buildAiDecisionInput(s, side, {
    difficulty: "hard",
    profileId: `danshi-${branch}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `danshi-${side}`,
      cards: [
        ...(side === "runner"
          ? DEMO_DECKS.demo_runner_001.cards
          : DEMO_DECKS.demo_corp_001.cards),
        ...(side === "runner"
          ? [
              { id: DANSHI, quantity: 1 },
              { id: ARASAKA, quantity: 1 },
            ]
          : []),
      ].map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  return { action, input, decision };
}

function play(
  s: GameState,
  a: LegalAction,
  choices?: ReturnType<typeof native>["decision"]["selectedChoices"],
) {
  const result = applyAction(s, {
    matchId: s.matchId,
    side: s.activeSide,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    idempotencyKey: `danshi-native-${s.stateVersion}-${a.actionId}`,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

it.each([
  { tags: 1, credits: 4, want: "one", remaining: 0, money: 4 },
  { tags: 4, credits: 4, want: "all", remaining: 0, money: 0 },
  { tags: 4, credits: 3, want: "one", remaining: 3, money: 3 },
] as const)(
  "chooses $want with $tags tags and $credits credits, then really pays and cleans up",
  ({ tags, credits, want, remaining, money }) => {
    const f = danshiFixture(`danshi-native-${tags}-${credits}`);
    const s = f.state;
    s.runner.tags = tags;
    s.runner.credits = credits;
    s.runner.clicks = 1;
    const d = native(s, `${tags}-${credits}`);
    const selected = danshiRemove(s, f.danshi, want);
    expect(d.action.actionId).toBe(selected?.actionId);
    const n = play(s, d.action, d.decision.selectedChoices);
    expect(n.runner).toMatchObject({
      tags: remaining,
      clicks: 0,
      credits: money,
    });
    const contender = d.decision.decisionDebug?.actionAlternatives?.find(
      (x) => !x.selected && !x.excluded,
    );
    const alternate = d.input.legalActions.find(
      (a) => a.actionId === contender?.actionId,
    );
    if (alternate) {
      const other = play(s, alternate);
      expect(
        other.runner.tags > n.runner.tags ||
          other.runner.credits < n.runner.credits,
      ).toBe(true);
    }
    const printedOther = danshiRemove(
      s,
      f.danshi,
      want === "one" ? "all" : "one",
    );
    if (printedOther) {
      const other = play(s, printedOther);
      expect(
        other.runner.tags > n.runner.tags ||
          other.runner.credits < n.runner.credits,
      ).toBe(true);
    }
    expect(replayEvents(s, n.eventLog.slice(s.eventLog.length))).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(n),
    });
  },
);

it("clears a dangerous four-tag turn from the first native installation offer", () => {
  const f = danshiFixture("danshi-native-first-install");
  const s = f.ready;
  s.runner.tags = 4;
  s.runner.credits = 7;
  s.runner.clicks = 2;
  const d = native(s, "from-grip");
  const install = d.input.legalActions.find(
    (a) => a.type === "install_card" && a.source === f.danshi,
  )!;
  expect(install.runnerTagClearInstallationQuote).toMatchObject({
    sourceDefinitionId: DANSHI,
    removableTags: 4,
    totalCreditCost: 7,
    totalClickCost: 2,
  });
  expect(d.action.actionId).toBe(install.actionId);
  const installed = play(s, d.action, d.decision.selectedChoices);
  const activate = native(installed, "from-grip");
  expect(activate.action.actionId).toBe(
    danshiRemove(installed, f.danshi, "all")?.actionId,
  );
  const next = play(
    installed,
    activate.action,
    activate.decision.selectedChoices,
  );
  expect(next.runner).toMatchObject({ tags: 0, credits: 0, clicks: 0 });
  const contender = d.decision.decisionDebug?.actionAlternatives?.find(
    (x) => !x.selected && !x.excluded,
  );
  const alternative = d.input.legalActions.find(
    (a) => a.actionId === contender?.actionId,
  );
  expect(alternative).toBeDefined();
  const alt = play(s, alternative!);
  expect(alt.runner.tags).toBeGreaterThan(0);
  expect(replayEvents(s, next.eventLog.slice(s.eventLog.length))).toMatchObject(
    { ok: true, actualFinalStateHash: hashState(next) },
  );
  const poor = structuredClone(s);
  poor.runner.credits = 6;
  expect(
    native(poor, "from-grip-poor").input.legalActions.find(
      (a) => a.actionId === install.actionId,
    )?.runnerTagClearInstallationQuote,
  ).toBeUndefined();
});
