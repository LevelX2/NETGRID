import { grantRunnerTagAvoidanceForTest } from "../../test-fixtures/runner-tag-avoidance-fixture";
import { afterEach, expect, it, vi } from "vitest";
import * as registry from "../../card-implementations/registry";
import {
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
} from "../../index";
import {
  fixture,
  advance,
  start,
  choose,
  assertReplay,
  offer,
  apply,
} from "../../../../../tests/maintenance-window/an-open-tab/fixture";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";
import {
  scoreCorpAgendaForTest,
  moveRunnerCardCopyToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
afterEach(() => vi.restoreAllMocks());

it.each([
  [1, 4],
  [2, 7],
] as const)(
  "shares independent %i/%i receipt parameters with native execution",
  (tags, credits) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const card = original(id);
        return id === 734 && card
          ? {
              ...card,
              successfulRunFollowups: card.successfulRunFollowups!.map((r) =>
                r.kind === "optional_tags_for_credits"
                  ? { ...r, tagAmount: tags, creditAmount: credits }
                  : r,
              ),
            }
          : card;
      },
    );
    const baseline = fixture(),
      before = advance(start(baseline)),
      hash = hashState(before);
    const action = getLegalActions(before, "runner")[0]!,
      q = action.runnerTagCreditExchangeQuote!;
    expect(hashState(before)).toBe(hash);
    expect(q).toMatchObject({
      tagAmount: tags,
      creditAmount: credits,
      complete: true,
      eligible: true,
    });
    if (!q.complete) throw Error("Expected complete exchange");
    const budget = q.budgets.find(
      (b) => b.creditsBefore === before.runner.credits,
    )!;
    expect(budget).toMatchObject({
      complete: true,
      outcomes: [
        expect.objectContaining({
          receivedTags: tags,
          gainedCredits: credits,
          flatline: false,
        }),
      ],
    });
    const after = choose(before, "take_tags");
    expect(after.runner.credits).toBe(before.runner.credits + credits);
    expect(after.runner.tags).toBe(tags);
    const numbered = JSON.stringify(
      buildMatchPlayerOffer(getPlayerView(before, "runner")),
    );
    expect(numbered).not.toContain("runnerTagCreditExchangeQuote");
    expect(numbered).not.toContain("runnerTagCreditExchangeRunQuotes");
    expect(JSON.stringify(getPlayerView(before, "corp"))).not.toContain(
      "runnerTagCreditExchangeQuote",
    );
    assertReplay(baseline, after);
  },
);

it("quotes fatal damage before payout and automatic avoidance without fictitious income", () => {
  const base = fixture();
  addRezzedCorpRootForTest(base, 724, "r1", "first_tag");
  scoreCorpAgendaForTest(base, 724);
  for (const id of base.runner.grip.splice(1)) {
    base.runner.stack.push(id);
    base.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const state = advance(start(base)),
    q = getLegalActions(state, "runner")[0]!.runnerTagCreditExchangeQuote!;
  expect(q.complete).toBe(true);
  if (!q.complete) throw Error("Expected quote");
  expect(q.budgets[0]).toMatchObject({
    complete: true,
    outcomes: [
      expect.objectContaining({ flatline: true, gainedCredits: 0, damage: 2 }),
    ],
  });
  const avoided = structuredClone(state);
  grantRunnerTagAvoidanceForTest(avoided);
  const a = getLegalActions(avoided, "runner")[0]!
    .runnerTagCreditExchangeQuote!;
  expect(a.complete).toBe(true);
  if (!a.complete) throw Error("Expected quote");
  expect(a.budgets[0]).toMatchObject({
    complete: true,
    outcomes: [
      expect.objectContaining({ receivedTags: 0, gainedCredits: 0, damage: 0 }),
    ],
  });
});

it("binds paid installation and marks an already consumed first success ineligible", () => {
  const before = fixture(0);
  before.runner.credits = 2;
  const id = moveRunnerCardCopyToGrip(before, 734);
  const a = offer(
      before,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    ),
    q = a.runnerTagCreditExchangeQuote!;
  expect(q).toMatchObject({
    eligible: true,
    complete: true,
    after: { own: { credits: 0 } },
  });
  const installed = apply(before, a);
  expect(installed.runner.credits).toBe(0);
  const begun = offer(
    installed,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  expect(begun.runnerTagCreditExchangeRunQuotes).toEqual([
    expect.objectContaining({
      context: "before_current_run_first_success",
      eligible: true,
    }),
  ]);
  const late = structuredClone(before);
  late.runnerTurnRunHistory!.current = ["hq"];
  const last = offer(
    late,
    "runner",
    (a) => a.type === "install_card" && a.source === id,
  ).runnerTagCreditExchangeQuote!;
  expect(last).toMatchObject({ eligible: false, complete: true, budgets: [] });
});
