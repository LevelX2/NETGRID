import {
  applyRandomizedTurnPlanSelection,
  createCorpTurnForecast,
  hashState,
  quoteRandomizedTurnPlanSelection,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  createMaestroQuote,
  type ForecastQuote,
} from "../runtime/maestro-forecast";
import { readPlanReview } from "../runtime/maestro-review";
import { readCorpAgendaInstallFacts } from "../corp/defense/agenda-install-risk-projection";
import { reviewPrefix } from "../runtime/maestro-review-prefix";
import {
  hasCorpActionRiskProjection,
  readCorpActionRiskProjection,
} from "../corp/defense/corp-action-risk-projection";
import { buildPlanningStateIdentity } from "../plans/turn-planning-contracts";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { assertAiInputIsSideSafe } from "./side-safe-input";
import { assessOpeningVariation } from "./corp-opening-variation";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  twoProjectFork,
} from "./meister-money-clicks.test-support";
import { meisterOpening } from "./meister-opening.test-support";

function projectedFork() {
  const state = twoProjectFork();
  const input = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: corp,
    decisionId: "review-risks",
    difficulty: "hard",
    profileId: "corp-maestro-v0.1-hard",
  });
  const quote = createMaestroQuote(state, input, corp);
  const credit = read(state, "corp", "gain_credit");
  const head = credit.actionId;
  const start = quote({ kind: "start", head });
  if (start.kind !== "step" || !start.value.known)
    throw Error("missing_credit");
  return { state, input, quote, credit, head, start: start.value };
}

it("keeps all actions for matching and only prices requested risks on the certified board", () => {
  const { state, input, quote, credit, head, start } = projectedFork();
  const asked: string[] = [];
  const exchange: ForecastQuote = (request) => {
    if (request.kind === "risk") asked.push(request.actionId);
    return structuredClone(quote(structuredClone(request)));
  };
  const review = readPlanReview(input, exchange, head, []);
  const after = play(state, credit);
  const full = buildAiDecisionInput(after, "corp", {
    ownDeckSnapshot: corp,
    decisionId: input.decisionId + ":projected:" + after.stateVersion,
    actionNumber: input.actionNumber + 1,
    difficulty: input.difficulty,
    profileId: input.profileId,
  });
  const action = review.legalActions.find((a) => a.type === "gain_credit")!;
  const handle = start.continuations.find(
    (a) => a.type === "gain_credit",
  )!.handle;
  expect(review).not.toHaveProperty("planningStateIdentity");
  expect(action.payload).not.toHaveProperty("corpActionRiskProjectionJson");
  expect(hasCorpActionRiskProjection(review, action)).toBe(true);
  expect(exchange({ kind: "matches", handle, action })).toEqual({
    kind: "matches",
    value: true,
  });
  expect(asked).toEqual([]);
  const expected = readCorpActionRiskProjection(
    full,
    full.legalActions.find((a) => a.actionId === action.actionId)!,
  );
  expect(readCorpActionRiskProjection(review, action)).toEqual(expected);
  const copy = review.playerView.legalActions.find(
    (a) => a.actionId === action.actionId,
  )!;
  expect(readCorpActionRiskProjection(review, copy)).toEqual(expected);
  expect(asked).toEqual([action.actionId]);

  const hydrated = structuredClone(review);
  for (const actions of [review.legalActions, review.playerView.legalActions]) {
    const target =
      actions === review.legalActions
        ? hydrated.legalActions
        : hydrated.playerView.legalActions;
    for (const [i, a] of actions.entries()) {
      // Restore only the intentionally omitted board after checking every
      // retained installation fact against the native live representation.
      if (a.payload?.corpAgendaInstallRiskProjectionJson) {
        const { projection: short } = readCorpAgendaInstallFacts(review, a);
        if ("installation" in short) {
          const current = full.legalActions[i]!;
          const { projection: live, installed } = readCorpAgendaInstallFacts(full, current);
          if (!live.complete || !("projectedView" in live)) throw Error("missing_live_install");
          const { projectedView, schemaVersion: _live, ...binding } = live;
          const { installation, schemaVersion: _review, ...actual } = short;
          expect(actual).toStrictEqual(binding);
          expect(installation).toStrictEqual({
            stateVersion: projectedView.stateVersion,
            agenda: installed,
            hqIds: projectedView.own.gripOrHq.map((card) => card.instanceId),
            own: { credits: projectedView.own.credits, clicks: projectedView.own.clicks },
          });
          target[i]!.payload!.corpAgendaInstallRiskProjectionJson =
            current.payload!.corpAgendaInstallRiskProjectionJson!;
        }
        continue;
      }
      if (
        a.payload?.corpActionRiskProjectionJson !== undefined ||
        !hasCorpActionRiskProjection(review, a)
      )
        continue;
      const risk = readCorpActionRiskProjection(review, a);
      target[i]!.payload!.corpActionRiskProjectionJson = JSON.stringify(risk);
    }
  }
  expect(new Set(asked).size).toBe(asked.length);
  expect(asked.length).toBeGreaterThan(1);
  expect(assertAiInputIsSideSafe(hydrated)).toBe(true);
  expect(hydrated.legalActions).toEqual(full.legalActions);
  expect(hydrated.playerView).toEqual(full.playerView);
  expect(buildPlanningStateIdentity(hydrated)).toEqual(
    full.planningStateIdentity,
  );
  verifyReplay(state, after);
});

it("keeps development and completion facts while deferring their independent risks", () => {
  const { state, input, quote } = projectedFork();
  const install = input.legalActions.find(
    (a) => a.type === "install_card" && a.payload?.serverId === "new_remote" &&
      input.playerView.own.gripOrHq.some(
        (c) => c.instanceId === a.source && c.type === "agenda",
      ),
  )!;
  const head = install.actionId;
  const start = quote({ kind: "start", head });
  if (start.kind !== "step" || !start.value.known) throw Error("missing install");
  const after = play(state, read(state, "corp", "install_card", install.source, "new_remote"));
  const asked: string[] = [];
  const exchange: ForecastQuote = (r) => {
    if (r.kind === "risk") asked.push(r.actionId);
    return structuredClone(quote(structuredClone(r)));
  };
  function compare(
    board: typeof state,
    path: number[],
    type: "advance_card" | "end_turn",
  ) {
    const review = readPlanReview(input, exchange, head, path);
    const full = buildAiDecisionInput(board, "corp", {
      ownDeckSnapshot: corp,
      profileId: input.profileId,
      difficulty: input.difficulty,
    });
    const action = review.legalActions.find(
      (a) => a.type === type &&
        a.source === (type === "advance_card" ? install.source : "game_rule"),
    )!;
    const expected = full.legalActions.find((a) => a.actionId === action.actionId)!;
    const field = type === "advance_card" ? "corpScoreDevelopmentQuote" : "corpTurnCompletionQuote";
    expect(expected[field]).toBeDefined();
    expect(action[field]).toEqual(expected[field]);
    expect(action.payload).not.toHaveProperty("corpActionRiskProjectionJson");
    expect(hasCorpActionRiskProjection(review, action)).toBe(true);
    expect(asked).toEqual([]);
    const risk = readCorpActionRiskProjection(full, expected);
    for (const list of [review.legalActions, review.playerView.legalActions]) {
      const current = list.find((a) => a.actionId === action.actionId)!;
      expect(readCorpActionRiskProjection(review, current)).toEqual(risk);
    }
    expect(asked.splice(0)).toEqual([action.actionId]);
    return action;
  }
  const advance = compare(after, [], "advance_card");
  const step = start.value.continuations.find(
    (o) => o.type === "advance_card" &&
      quote({ kind: "matches", action: advance, handle: o.handle }).value === true,
  )!;
  quote({ kind: "next", handle: step.handle });
  const end = play(after, read(after, "corp", "advance_card", install.source));
  compare(end, [step.handle], "end_turn");
  verifyReplay(state, end);
});

it("rejects foreign, missing and stale risks even when two paths have the same version", () => {
  const { state, input, quote, head } = projectedFork();
  const first = readPlanReview(input, quote, head, []);
  const otherHead = input.legalActions.find(
    (a) => a.type === "install_card" && a.payload?.placement === "ice",
  )!.actionId;
  quote({ kind: "start", head: otherHead });
  const other = readPlanReview(input, quote, otherHead, []);
  const version = first.playerView.stateVersion;
  expect(other.playerView.stateVersion).toBe(version);
  const action = first.legalActions.find((a) => a.type === "gain_credit")!;
  const query = {
    kind: "risk" as const,
    prefix: reviewPrefix(input, head, []),
    version,
    actionId: action.actionId,
  };
  expect(() => readCorpActionRiskProjection(other, action)).toThrow(
    PlanResolutionFailure,
  );
  expect(() => quote({ ...query, version: version + 1 })).toThrow(
    "maestro:risk_binding",
  );
  expect(() => quote({ ...query, actionId: "absent" })).toThrow(
    "maestro:risk_binding",
  );
  expect(() => createMaestroQuote(state, input, corp)(query)).toThrow(
    "maestro:uncertified_risk",
  );
  for (const fault of ["foreign", "missing", "malformed"]) {
    const broken = readPlanReview(
      input,
      (r) => {
        if (r.kind !== "risk") return quote(r);
        if (fault === "missing") return { kind: "matches", value: false };
        if (fault === "malformed")
          return { kind: "risk", prefix: r.prefix, value: "{}" };
        const foreign = other.legalActions.find(
          (a) => a.type === "gain_credit",
        )!;
        return quote({
          ...r,
          prefix: reviewPrefix(input, otherHead, []),
          actionId: foreign.actionId,
        });
      },
      head,
      [],
    );
    const current = broken.legalActions.find(
      (a) => a.actionId === action.actionId,
    )!;
    expect(() => readCorpActionRiskProjection(broken, current)).toThrow(
      fault === "malformed" ? PlanResolutionFailure : "maestro:risk_quote",
    );
  }
});

// Two controlled income clicks. Every legal head is available at the fork.
function lastClick(credits: number, seed?: string) {
  let state = meisterOpening(45, credits, undefined, seed);
  for (let i = 0; i < 2; i++)
    state = play(state, read(state, "corp", "gain_credit"));
  return state;
}

function compare(state: ReturnType<typeof lastClick>, reverse = false) {
  const run = diagnose(state, "Maestro", corp, true, false, reverse);
  const c = run.summary.probe.search!.strategicChoice!;
  const forecast = createCorpTurnForecast(state, true);
  const assess = (choice: typeof c) =>
    assessOpeningVariation(run.input, run.decision, choice, forecast);
  return { ...run, c, assess, variation: assess(c) };
}

it("certifies a real HQ stop against the earlier score without drawing in the comparison", () => {
  const state = lastClick(9);
  const before = hashState(state);
  const { variation, summary, c, assess } = compare(state);
  expect(variation.reason).toBe("eligible");
  if (variation.reason !== "eligible") throw Error(variation.reason);
  const { request } = variation;
  expect(variation).toMatchObject({
    earlierScores: 4,
    remainingCards: 45,
    hq: { hq: 0, jointRez: 6, funds: 5 },
    remote: { jointRez: 6, funds: 5 },
  });
  expect(variation.difference).toBeCloseTo((3 * 4) / 45);
  expect(summary.choice).toBe(request.candidates[0]!.actionId);
  expect(summary.after.randomCounter).toBe(state.randomCounter);
  expect(request.candidates.map((c) => c.weight)).toEqual([3, 1]);
  const quote = quoteRandomizedTurnPlanSelection(state, request);
  if (!quote.ok) throw Error(quote.error.code);
  expect(compare(state, true).variation).toEqual(variation);
  expect(hashState(state)).toBe(before);
  expect(assess({ ...c, block: "priority" }).reason).toBe("not_free");
  expect(assess({ ...c, version: c.version - 1 }).reason).toBe("not_free");
  const expensive = structuredClone(c);
  const lower = expensive.competition!.rows!.find(
    (p) => p.index === c.reference,
  )!;
  lower.total -= 1;
  expect(assess(expensive).reason).toBe("outside_band");

  // Isolated execution proof. Never replace the live plan's selected route.
  const command = {
    kind: "engine_randomized_turn_plan_selection",
    quote: quote.quote,
  } as const;
  const result = applyRandomizedTurnPlanSelection(state, command);
  if (!result.ok) throw Error(result.error.code);
  expect(
    request.candidates.some(
      (a) => a.actionId === result.receipt.selectedLegalAction.actionId,
    ),
  ).toBe(true);
  verifyReplay(state, result.state);
  expect(applyRandomizedTurnPlanSelection(result.state, command).ok).toBe(
    false,
  );

  const wall = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === 450,
  )!;
  const hq = read(state, "corp", "install_card", wall, "hq");
  expect(request.candidates[1]!.actionId).toBe(hq.actionId);
  let stop = play(state, hq);
  stop = play(stop, read(stop, "corp", "end_turn"));
  stop = play(stop, read(stop, "runner", "start_run", undefined, "hq"));
  stop = play(stop, read(stop, "corp", "rez_ice", wall));
  stop = play(stop, read(stop, "corp", "decline_rez"));
  stop = play(stop, read(stop, "runner", "continue_run"));
  expect(stop.run).toBeUndefined();
  expect(stop.corp.credits).toBe(9);
  verifyReplay(state, stop);
});

it("can execute each priced alternative on the private Engine stream", () => {
  const selected = new Set<string>();
  for (const seed of [
    "meister-synthetic-second",
    "meister-variation-a",
    "meister-variation-b",
    // Native witness for the less likely HQ-stop branch at the 3:1 ratio.
    "meister-variation-q",
  ]) {
    const state = lastClick(9, seed);
    const { variation } = compare(state);
    if (variation.reason !== "eligible") throw Error(variation.reason);
    const quote = quoteRandomizedTurnPlanSelection(state, variation.request);
    if (!quote.ok) throw Error(quote.error.code);
    const result = applyRandomizedTurnPlanSelection(state, {
      kind: "engine_randomized_turn_plan_selection",
      quote: quote.quote,
    });
    if (!result.ok) throw Error(result.error.code);
    selected.add(result.receipt.selectedCandidate.familyKey);
    expect(result.receipt.randomDraw.domain).toBe("ai_turn_plan_selection");
    expect(result.state.aiTurnPlanRandomCounter).toBe(
      (state.aiTurnPlanRandomCounter ?? 0) + 1,
    );
    expect(result.state.randomCounter).toBe(state.randomCounter);
    expect(result.state.randomDrawRecords).toEqual(state.randomDrawRecords);
    verifyReplay(state, result.state);
  }
  expect(selected).toEqual(new Set(["earlier_score", "hq_stop"]));
});

it("binds two identical income continuations to different installations and expires both at the next version", () => {
  const state = meisterOpening(45);
  const input = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: corp,
    profileId: "corp-maestro-v0.1-hard",
    difficulty: "hard",
    decisionId: "two-prefixes",
    actionNumber: state.stateVersion,
  });
  const quote = createMaestroQuote(state, input, corp);
  const wall = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === 450,
  )!;
  const advance = (site: string) => {
    const install = read(state, "corp", "install_card", wall, site);
    const head = install.actionId;
    const start = quote({ kind: "start", head });
    if (start.kind !== "step" || !start.value.known)
      throw Error("missing_install");
    const handle = start.value.continuations.find(
      (c) => c.type === "gain_credit",
    )!.handle;
    const step = quote({ kind: "next", handle });
    expect(quote({ kind: "next", handle })).toEqual(step);
    const position = quote({ kind: "position", head, path: [handle] });
    if (position.kind !== "position") throw Error("missing_position");
    const after = play(state, install);
    const native = play(after, read(after, "corp", "gain_credit"));
    const actual = buildAiDecisionInput(native, "corp", {
      ownDeckSnapshot: corp,
      profileId: input.profileId,
      difficulty: input.difficulty,
      decisionId: input.decisionId + ":projected:" + native.stateVersion,
      actionNumber: input.actionNumber + 2,
    });
    expect(assertAiInputIsSideSafe(position.value)).toBe(true);
    expect(position.value.legalActions).toEqual(actual.legalActions);
    expect(position.value.playerView.servers).toEqual(
      actual.playerView.servers,
    );
    expect(position.value.playerView.own).toEqual(actual.playerView.own);
    return { head, handle, native };
  };
  const hq = advance("hq");
  const remote = advance("new_remote");
  expect(() =>
    quote({ kind: "position", head: hq.head, path: [remote.handle] }),
  ).toThrow("maestro:uncertified_prefix");
  const later = buildAiDecisionInput(remote.native, "corp", {
    ownDeckSnapshot: corp,
    profileId: input.profileId,
    difficulty: input.difficulty,
  });
  expect(() =>
    createMaestroQuote(
      remote.native,
      later,
      corp,
    )({ kind: "next", handle: remote.handle }),
  ).toThrow("maestro:unknown_option");
});

it("loses the funded counterchance one credit below the deadline", () => {
  const { variation, c, summary } = compare(lastClick(8));
  expect(variation.reason).toBe("no_earlier_score");
  expect(variation).not.toHaveProperty("request");
  const remote = summary.legal.find(
    (a) => a.definition === 450 && a.target === "new_remote",
  )!;
  const slot = c.bindings.findIndex((b) => b.action === remote.id);
  expect(
    c.competition!.rows!.find((p) => p.index === slot)?.fort,
  ).toMatchObject({
    status: "protected",
    jointRez: 6,
    funds: 4,
    earlierScores: 0,
  });
});