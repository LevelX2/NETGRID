import { afterEach, expect, it } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import type { VisibleEffectiveIceRunQuote } from "@netgrid/shared";
import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";
import { conditionalRigProjectionFixture } from "../../../../engine/src/test-fixtures/conditional-rig-projection-fixture";
import {
  apply,
  putCorpIceOnServer,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { exactCurrentRunFollowupStoppingRez } from "./corp-defense-score-reserve";

afterEach(resetResidentPlanPortfolioMemory);

function stoppingSubroutines(quote: VisibleEffectiveIceRunQuote) {
  return quote.subroutines.map(
    ({ id, type, additionalBreakCost, runnerBreakProhibited }) => ({
      id,
      type,
      additionalBreakCost,
      runnerBreakProhibited,
    }),
  );
}

function strengthContributions(quote: VisibleEffectiveIceRunQuote) {
  return quote.conditionalIcebreakerStrength!.contributions.map(
    ({ sourceCardInstanceId, targetCardInstanceId, amount }) => ({
      sourceCardInstanceId,
      targetCardInstanceId,
      amount,
    }),
  );
}

it("keeps the native off-fort rez facts while another fort is under attack", () => {
  let { state, iceId } = conditionalRigProjectionFixture(1, 1, false);
  state.cardInstances[iceId]!.rezzed = false;
  putCorpIceOnServer(state, "rd", 589);
  state.corp.credits = 10;
  state.runner.credits = 0;
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  const before = getPlayerView(state, "corp")
    .servers.find((s) => s.id === "hq")!
    .ice.find((c) => c.instanceId === iceId)!.effectivePostRezRunQuote!;
  expect(before).toMatchObject({ complete: true, targetServerId: "hq" });
  if (!before.complete) throw Error("Missing off-fort native projection");
  state = apply(state, "corp", (a) => a.type === "decline_rez");
  state = apply(state, "runner", (a) => a.type === "jack_out");
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_ice" && a.source === iceId,
  );
  const actual = getPlayerView(state, "corp")
    .servers.find((s) => s.id === "hq")!
    .ice.find((c) => c.instanceId === iceId)!.effectiveRunQuote!;
  expect(actual.encounterStrength).toBe(
    before.effectiveRunQuote.encounterStrength,
  );
  expect(stoppingSubroutines(actual)).toEqual(
    stoppingSubroutines(before.effectiveRunQuote),
  );
  expect(strengthContributions(actual)).toEqual(
    strengthContributions(before.effectiveRunQuote),
  );
});

function fixture(corpCredits = 10) {
  let { state, iceId, corpDeck } = conditionalRigProjectionFixture(1, 1, false);
  state.cardInstances[iceId]!.rezzed = false;
  const outer = putCorpIceOnServer(state, "hq", 589);
  state.runner.credits = 0;
  state.corp.credits = corpCredits;
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "conditional-followup-rez",
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const inner = input.playerView.servers
    .find((s) => s.id === "hq")!
    .ice.find((c) => c.instanceId === iceId)!;
  expect(input.playerView.run?.position).toMatchObject({
    kind: "ice",
    iceIndex: 1,
  });
  expect(inner.effectivePostRezRunQuote).toMatchObject({ complete: true });
  const price = inner.effectiveRezCostQuote;
  if (!price?.complete) throw Error("Missing native fixed rez price");
  return { state, input, inner, outer, iceId, credits: price.finalCredits };
}
it("reserves the native inner stopping rez with a visible conditional strength source", () => {
  const { input, outer, iceId, credits } = fixture();
  expect(exactCurrentRunFollowupStoppingRez(input, outer)).toEqual({
    iceId,
    credits,
  });
});
it("matches the actual inner encounter after declining the outer rez", () => {
  const f = fixture();
  const predicted = f.inner.effectivePostRezRunQuote!;
  if (!predicted.complete) throw Error("Missing native continuation");
  expect(predicted.unrezzedOuterContinuation).toMatchObject({
    skippedIceIds: [f.outer],
  });
  let state = apply(f.state, "corp", (a) => a.type === "decline_rez");
  for (
    let n = 0;
    n < 3 &&
    !(
      state.timingPoint === "run.approach_ice" &&
      state.run?.approachedIceId === f.iceId
    );
    n++
  )
    state = apply(state, "runner", (a) => a.type === "continue_run");
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_ice" && a.source === f.iceId,
  );
  const actual = getPlayerView(state, "corp")
    .servers.find((s) => s.id === "hq")!
    .ice.find((c) => c.instanceId === f.iceId)!.effectiveRunQuote!;
  expect(actual.encounterStrength).toBe(
    predicted.effectiveRunQuote.encounterStrength,
  );
  expect(stoppingSubroutines(actual)).toEqual(
    stoppingSubroutines(predicted.effectiveRunQuote),
  );
  expect(strengthContributions(actual)).toEqual(
    strengthContributions(predicted.effectiveRunQuote),
  );
});
it("does not promote a declined-outer quote to a simultaneous rez composition", () => {
  const { input } = fixture();
  const view = input.playerView;
  const server = view.servers.find((s) => s.id === "hq")!;
  expect(
    assessBestFundedCorpScoreProtection({
      serverIce: server.ice,
      runnerRig: view.opponent.rig!,
      runnerCredits: view.opponent.credits,
      targetServerId: server.id,
      observedAtStateVersion: view.stateVersion,
      availableCorpCredits: view.own.credits,
      availableCorpClicks: view.own.clicks,
      availableCorpAgendaPoints: view.own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      requireCompleteRezAssessment: true,
    }),
  ).toMatchObject({ knowledge: "unknown", fundedProtection: false });
});
it.each(["run", "outer"] as const)(
  "revalidates the continuation assumption: %s",
  (change) => {
    const { input, inner, outer } = fixture();
    const post = inner.effectivePostRezRunQuote!;
    if (!post.complete || !post.unrezzedOuterContinuation)
      throw Error("Missing continuation");
    if (change === "run") post.unrezzedOuterContinuation.runId += 1;
    else
      input.playerView.servers
        .find((s) => s.id === "hq")!
        .ice.find((c) => c.instanceId === outer)!.rezzed = true;
    expect(exactCurrentRunFollowupStoppingRez(input, outer)).toBeUndefined();
  },
);
it.each(["missing", "stale", "source"] as const)(
  "does not certify an unbound inner post-rez packet: %s",
  (change) => {
    const { input, inner, outer } = fixture();
    if (change === "missing") delete inner.effectivePostRezRunQuote;
    else if (change === "stale")
      inner.effectivePostRezRunQuote!.expiresAtStateVersion--;
    else inner.effectivePostRezRunQuote!.cardId = outer;
    expect(exactCurrentRunFollowupStoppingRez(input, outer)).toBeUndefined();
  },
);
it("does not reserve an unaffordable inner ICE", () => {
  const { input, outer } = fixture(0);
  expect(exactCurrentRunFollowupStoppingRez(input, outer)).toBeUndefined();
});
