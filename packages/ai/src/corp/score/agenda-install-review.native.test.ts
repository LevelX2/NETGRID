import { expect, it } from "vitest";
import { hashState, quoteCorpAgendaInstallReviews } from "@netgrid/engine";
import {
  buildAiDecisionInput,
  buildCorpReview,
} from "../../runtime/ai-decision-input";
import { createForecastQuote } from "../../runtime/maestro-forecast";
import { readPlanReview } from "../../runtime/maestro-review";
import { buildAiDecisionInputDto } from "../../input-dto";
import { readCorpAgendaInstallFacts } from "../defense/agenda-install-risk-projection";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";
import { compareCorpAgendaInstallWindow } from "./score-agenda-window-comparison";

function position() {
  const game = agendaRiskFixture({ name: "agenda-review", agendasInHq: 2 });
  const ownDeckSnapshot = game.input().ownDeckSnapshot!;
  const options = {
    ownDeckSnapshot,
    profileId: "corp-maestro-v0.1-hard",
    difficulty: "hard" as const,
  };
  const start = buildAiDecisionInput(game.state, "corp", options);
  const forecast = createForecastQuote(
    game.state,
    start,
    ownDeckSnapshot,
    true,
  );
  const head = game.installIce().actionId;
  const state = game.state;
  const before = hashState(state);
  const full = buildAiDecisionInput(state, "corp", options);
  forecast({ kind: "start", head });
  const review = readPlanReview(start, forecast, head, []);
  expect(hashState(state)).toBe(before);
  return { state, full, review, options };
}

it("shrinks only Maestro reviews while preserving both menus, score facts and access prices", () => {
  const { state, full, review, options } = position();
  const oldboy = buildCorpReview(state, {
    ...options,
    profileId: "corp-ai-v0.9-hard",
  }).input;
  expect(full.planningStateIdentity).toBeDefined();
  expect(review).not.toHaveProperty("planningStateIdentity");
  const offers = full.legalActions.map((a) => [a.actionId, a.costs]);
  for (const list of [review.legalActions, review.playerView.legalActions]) {
    expect(list.map((a) => [a.actionId, a.costs])).toEqual(offers);
    const installs = list.filter(
      (a) => a.payload?.corpAgendaInstallRiskProjectionJson,
    );
    expect(new Set(installs.map((a) => a.source)).size).toBe(2);
    expect(new Set(installs.map((a) => a.payload!.serverId))).toEqual(
      new Set(["r1", "new_remote"]),
    );
    for (const offer of installs) {
      const current = full.legalActions.find(
        (a) => a.actionId === offer.actionId,
      )!;
      const fullFacts = readCorpAgendaInstallFacts(full, current);
      const short = readCorpAgendaInstallFacts(review, offer);
      const reference = fullFacts.projection;
      const compact = short.projection;
      if (
        !reference.complete ||
        !("projectedView" in reference) ||
        !("installation" in compact)
      )
        throw Error("wrong projection surface");
      expect(
        oldboy.legalActions.find((a) => a.actionId === offer.actionId)?.payload,
      ).toStrictEqual(current.payload);
      expect(offer.corpScoreDevelopmentQuote).toStrictEqual(
        current.corpScoreDevelopmentQuote,
      );
      expect(short.installed).toStrictEqual(fullFacts.installed);
      expect(compact.runnerWindow).toStrictEqual(reference.runnerWindow);
      expect(compact).not.toHaveProperty("projectedView");
      expect(compareCorpAgendaInstallWindow(review, offer, 0)).toStrictEqual(
        compareCorpAgendaInstallWindow(full, current, 0),
      );
      expect(() => readCorpAgendaInstallFacts(full, offer)).toThrow(
        /engine_quote_contract_failed/,
      );
    }
  }
  expect(buildAiDecisionInput(state, "corp", options)).toStrictEqual(full);
});

it("rejects foreign, incomplete and forged installation proofs and never imports one from a saved action", () => {
  const { review } = position();
  const action = review.legalActions.find(
    (a) => a.payload?.corpAgendaInstallRiskProjectionJson,
  )!;
  const quote = readCorpAgendaInstallFacts(review, action).projection;
  if (!("installation" in quote)) throw Error("expected a direct close");
  const { installation: step, runnerWindow: window } = quote;
  const other = position().review;
  expect(() => readCorpAgendaInstallFacts(other, action)).toThrow(
    /engine_quote_contract_failed/,
  );
  for (const invalid of [
    { ...quote, projectedServerId: "r99" },
    { ...quote, installation: { ...step, hqIds: [action.source] } },
    {
      ...quote,
      installation: {
        ...step,
        own: { ...step.own, clicks: step.own.clicks + 1 },
      },
    },
    {
      ...quote,
      installation: {
        ...step,
        agenda: { ...step.agenda, scoreContinuationQuote: undefined },
      },
    },
    { ...quote, runnerWindow: { ...window, additionalActions: 2 } },
    {
      ...quote,
      runnerWindow: {
        ...window,
        projectedView: { ...window.projectedView, servers: [] },
      },
    },
  ]) {
    const offer = {
      ...action,
      payload: {
        ...action.payload,
        corpAgendaInstallRiskProjectionJson: JSON.stringify(invalid),
      },
    };
    const forged = {
      ...review,
      legalActions: review.legalActions.map((a) => (a === action ? offer : a)),
    };
    expect(() => readCorpAgendaInstallFacts(forged, offer)).toThrow(
      /engine_quote_contract_failed/,
    );
  }
  expect(() => buildAiDecisionInputDto(review)).toThrow(
    /agenda-install risk quote binding/,
  );
});

it("filters both the native installation and the whole Runner window at the input boundary", () => {
  const { state, review } = position();
  const offer = review.legalActions.find(
    (a) => a.payload?.corpAgendaInstallRiskProjectionJson,
  )!;
  const action = structuredClone(offer);
  delete action.payload!.corpAgendaInstallRiskProjectionJson;
  const quotes = quoteCorpAgendaInstallReviews(state, [action]);
  const native = quotes.get(action);
  if (!native || !("installation" in native))
    throw Error("expected the native review");
  Object.assign(native.installation.agenda, { secret: "hidden-review" });
  Object.assign(native.runnerWindow.projectedView.opponent, {
    gripOrHq: [{ secret: "hidden-review" }],
  });
  const actions = [action];
  const clean = buildAiDecisionInputDto(
    {
      ...review,
      legalActions: actions,
      playerView: { ...review.playerView, legalActions: actions },
    },
    quotes,
  );
  expect(JSON.stringify(clean)).not.toContain("hidden-review");
  expect(clean.legalActions[0]!.payload).toStrictEqual(offer.payload);
});
