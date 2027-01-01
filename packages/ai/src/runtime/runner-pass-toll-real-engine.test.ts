import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { beforeEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import catalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseRunnerAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
} from "./ai-decision-input";

const decks = Object.fromEntries(
  (["corp", "runner"] as const).map((side) => {
    const id =
      side === "corp"
        ? "standard_proteus_corp_hidden_node_control_2026_05_25"
        : "standard_proteus_runner_breaker_lab_2026_05_25";
    const d = catalog.decks.find((d) => d.standardDeckId === id)!;
    return [
      side,
      {
        id,
        name: d.name,
        side,
        identity: d.identityCardId,
        cards: d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
      },
    ];
  }),
);
const tollKind = "runner_pay_or_end_run_after_passing_ice_on_this_fort";
beforeEach(() => resetResidentPlanPortfolioMemory());
function apply(s: GameState, side: Side, actionId: string | undefined) {
  if (!actionId) throw Error("fixture action ID missing");
  const result = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function fixture(
  credits: number,
  lethalRemainingIce = false,
  withKnownSentry = false,
  runnerDeck = decks.runner!,
) {
  let s = createGameAfterSetup({
    seed: "runner-current-pass-toll",
    corpDeck: decks.corp!,
    runnerDeck,
    traceRulesProfile: "modern_open",
  });
  s = apply(s, "corp", currentOffer(getLegalActions(s, "corp"), "mandatory_draw").actionId);
  const f = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(62)
    .withCorpCardInHq(63)
    .withRunnerCredits(credits)
    .withCorpRemoteRoot("hq", 128, 0, {
      rezzed: true,
      faceup: true,
    });
  if (lethalRemainingIce)
    f.withRunnerGripSize(0).withRezzedCorpIceOnServer(
      "hq",
      91,
    );
  if (withKnownSentry)
    f.withRunnerProgramInstalled(
      138,
    ).withRezzedCorpIceOnServer("hq", 98);
  f.withCorpIceOnServer("hq", 75);
  if (withKnownSentry) {
    const breakerId = s.runner.rig.programs.find(
      (id) =>
        s.cardInstances[id]?.definitionId === 138,
    )!;
    s.cardInstances[breakerId]!.selectedCardId = s.corp.servers
      .find((server) => server.id === "hq")!
      .ice.at(-1)!;
  }
  s.corp.clicks = 0;
  s = apply(s, "corp", currentOffer(getLegalActions(s, "corp"), "end_turn").actionId);
  s = apply(s, "runner", currentOffer(getLegalActions(s, "runner"), "start_run", "hq").actionId);
  for (let i = 0; !s.run?.postPassPayOrEndRun && i < 10; i++) {
    const selection = selectAiDecisionSideForState(s);
    if (selection.terminal || !selection.side)
      throw Error("unexpected terminal fixture");
    const action =
      selection.legalActions.find((a) => a.type === "decline_rez") ??
      selection.legalActions.find((a) => a.type === "continue_run");
    if (!action) throw Error(`unexpected fixture window ${s.timingPoint}`);
    s = apply(s, selection.side, action.actionId);
  }
  expect(s.run?.postPassPayOrEndRun?.amount).toBe(1);
  return s;
}
function input(s: GameState, runnerDeck = decks.runner!) {
  return buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}

it("pays an affordable current fort toll under the run owner and really preserves access", () => {
  let s = fixture(10);
  const initial = structuredClone(s),
    start = s.eventLog.length,
    before = hashState(s);
  expect(
    getLegalActions(s, "runner").some(
      (action) => typeof action.payload?.passedIceId === "string",
    ),
  ).toBe(true);
  const projected = input(s);
  for (const action of projected.legalActions) {
    expect(action.payload?.fortRunWindowAbility).toBe(tollKind);
    expect(action.payload?.passedIceId).toBeUndefined();
    expect(action.payload?.passedIceDefinitionId).toBeUndefined();
  }
  const decision = chooseRunnerAction(projected);
  const selected = getLegalActions(s, "runner").find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(selected.payload).toMatchObject({
    fortRunWindowAbility: tollKind,
    decision: "pay",
    paymentAmount: 1,
  });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.convert_run_window");
  expect(hashState(s)).toBe(before);
  s = apply(s, "runner", selected.actionId);
  expect(s.runner.credits).toBe(9);
  expect(s.run?.postPassPayOrEndRun).toBeUndefined();
  expect(s.run).toBeDefined();
  const access = getLegalActions(s, "runner").find(
    (a) => a.type === "continue_run",
  )!;
  s = apply(s, "runner", access.actionId);
  expect(s.run?.successful).toBe(true);
  const replay = replayEvents(initial, s.eventLog.slice(start));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(s));
});

it("keeps a selected fort toll bound while the bank payment window resolves", () => {
  const runnerDeck = {
    ...decks.runner!,
    cards: [...decks.runner!.cards, { id: 191, quantity: 1 }],
  };
  let state = fixture(10, false, false, runnerDeck);
  RealEngineFixtureBuilder.forState(state).withRunnerResourceInstalled(191);
  const initial = structuredClone(state);
  const toll = chooseRunnerAction(input(state, runnerDeck));
  expect(toll.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.convert_run_window",
  );
  state = apply(state, "runner", toll.actionId);
  const window = state.runnerCostPenaltySupportWindow;
  expect(window?.originalActionId).toBe(toll.actionId);
  const offers = getLegalActions(state, "runner");
  expect(offers.some((a) => a.payload?.decision === "end_run")).toBe(false);
  const next = chooseRunnerAction(input(state, runnerDeck));
  const chosen = offers.find((a) => a.actionId === next.actionId)!;
  if (chosen.type === "activated_card_ability") {
    expect(chosen.payload?.costPenaltySupportOriginalActionId).toBe(toll.actionId);
    state = apply(state, "runner", chosen.actionId);
    const resume = chooseRunnerAction(input(state, runnerDeck));
    expect(resume.actionId).toBe(toll.actionId);
    state = apply(state, "runner", resume.actionId);
  } else {
    expect(chosen.actionId).toBe(toll.actionId);
    expect(chosen.payload?.runnerCostPenaltySupportContinuation).toBe(true);
    state = apply(state, "runner", chosen.actionId);
  }
  expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
  expect(state.run).toBeDefined();
  expect(state.run?.postPassPayOrEndRun).toBeUndefined();
  const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});

it("uses the available toll exit instead of paying into known lethal remaining ICE", () => {
  const s = fixture(10, true);
  const decision = chooseRunnerAction(input(s));
  expect(
    getLegalActions(s, "runner").find((a) => a.actionId === decision.actionId)
      ?.payload?.decision,
  ).toBe("end_run");
  expect(apply(s, "runner", decision.actionId).run).toBeUndefined();
});

it("ends the run when the real payment is unaffordable", () => {
  const s = fixture(0);
  expect(
    getLegalActions(s, "runner").some((a) => a.payload?.decision === "pay"),
  ).toBe(false);
  const decision = chooseRunnerAction(input(s));
  expect(
    getLegalActions(s, "runner").find((a) => a.actionId === decision.actionId)
      ?.payload?.decision,
  ).toBe("end_run");
});

it("accounts for the current fee before committing the remaining breaker budget", () => {
  // Black Widow, bound to the outer ICE, needs three 2-credit pumps and one 1-credit break
  // against Sumo 2008. Paying this fee leaves only six credits.
  const s = fixture(7, false, true);
  expect(
    getLegalActions(s, "runner").some((a) => a.payload?.decision === "pay"),
  ).toBe(true);
  const decision = chooseRunnerAction(input(s));
  expect(
    getLegalActions(s, "runner").find((a) => a.actionId === decision.actionId)
      ?.payload?.decision,
  ).toBe("end_run");
});

it("continues when the known remaining breaker path remains funded after the fee", () => {
  const s = fixture(10, false, true);
  const decision = chooseRunnerAction(input(s));
  expect(
    getLegalActions(s, "runner").find((a) => a.actionId === decision.actionId)
      ?.payload?.decision,
  ).toBe("pay");
});

it("uses real bad-publicity run credits for an offered payment", () => {
  const s = fixture(0);
  s.run!.badPublicityCredits = 1;
  const decision = chooseRunnerAction(input(s));
  expect(
    getLegalActions(s, "runner").find((a) => a.actionId === decision.actionId)
      ?.payload?.decision,
  ).toBe("pay");
  const after = apply(s, "runner", decision.actionId);
  expect(after.run?.badPublicityCredits).toBe(0);
  expect(after.runner.credits).toBe(0);
  expect(after.run).toBeDefined();
});

it.each([false, true])(
  "honours the toll after the passed ICE returns to HQ (inner ICE: %s)",
  (inner) => {
    const runner = {
      ...decks.runner!,
      cards: [...decks.runner!.cards, { id: 235, quantity: 1 }],
    };
    const corp = {
      ...decks.corp!,
      cards: [...decks.corp!.cards, { id: 87, quantity: 1 }],
    };
    let s = createGameAfterSetup({
      seed: "pass-toll-after-return",
      corpDeck: corp,
      runnerDeck: runner,
      traceRulesProfile: "modern_open",
    });
    s = apply(
      s,
      "corp",
      currentOffer(getLegalActions(s, "corp"), "mandatory_draw").actionId,
    );
    const f = RealEngineFixtureBuilder.forState(s)
      .withCorpHqSize(0)
      .withCorpCardInHq(62)
      .withCorpCardInHq(63)
      .withRunnerProgramInstalled(235)
      .withRunnerCredits(18)
      .withCorpRemoteRoot("hq", 128, 0, { rezzed: true, faceup: true });
    if (inner) f.withCorpIceOnServer("hq", 75);
    f.withRezzedCorpIceOnServer("hq", 87);
    s.corp.clicks = 0;
    s = apply(
      s,
      "corp",
      currentOffer(getLegalActions(s, "corp"), "end_turn").actionId,
    );
    const initial = structuredClone(s);
    s = apply(
      s,
      "runner",
      currentOffer(getLegalActions(s, "runner"), "start_run", "hq").actionId,
    );
    for (let i = 0; s.run?.phase !== "encounter_ice" && i < 6; i++) {
      const selection = selectAiDecisionSideForState(s);
      if (selection.terminal || !selection.side)
        throw Error("missing approach");
      const action = selection.legalActions.find(
        (a) => a.type === "decline_rez" || a.type === "continue_run",
      );
      s = apply(s, selection.side, action?.actionId);
    }
    for (const index of [0, 1]) {
      const offer = getLegalActions(s, "runner").find(
        (a) =>
          a.type === "break_subroutine" && a.payload?.subroutineIndex === index,
      );
      s = apply(s, "runner", offer?.actionId);
    }
    s = apply(
      s,
      "runner",
      currentOffer(getLegalActions(s, "runner"), "continue_run").actionId,
    );
    const passed = s.run!.postPassPayOrEndRun!.passedIceId;
    s = apply(
      s,
      "corp",
      getLegalActions(s, "corp").find(
        (a) => a.payload?.decision === "return_to_hq",
      )?.actionId,
    );
    expect(s.corp.hq).toContain(passed);
    expect(s.run?.postPassPayOrEndRun?.passedIceId).toBe(passed);
    const view = input(s, runner);
    expect(view.playerView.run?.hasPassedIce).toBe(true);
    expect(view.playerView.run?.position?.kind).toBe(inner ? "ice" : "server");
    expect(
      view.playerView.servers.find((x) => x.id === "hq")?.ice,
    ).toHaveLength(inner ? 1 : 0);
    const decision = chooseRunnerAction(view);
    const trace = decision.decisionDebug?.planFirstDecision;
    expect(trace?.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(trace?.selectedStep?.stepId).toBeTruthy();
    expect(trace?.selectedStep?.planInstanceId).toBe(
      trace?.leafExecutorInstanceId,
    );
    expect(trace?.route).toMatchObject({
      stepId: trace?.selectedStep?.stepId,
      actionId: decision.actionId,
      actionType: "continue_run",
      stateVersion: s.stateVersion,
    });
    const offer = view.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(offer.payload?.passedIceId).toBeUndefined();
    expect(offer.payload?.decision).toBe("pay");
    const before = s.runner.credits;
    s = apply(s, "runner", offer.actionId);
    expect(s.runner.credits).toBe(before - 1);
    expect(s.run).toBeDefined();
    expect(s.run?.postPassPayOrEndRun).toBeUndefined();
    const replay = replayEvents(
      initial,
      s.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(s));
  },
);

it("rejects a toll without passage evidence or with an invalid remaining position", () => {
  const state = fixture(10);
  const missing = input(state);
  expect(missing.playerView.run?.hasPassedIce).toBe(true);
  delete missing.playerView.run!.hasPassedIce;
  expect(() => chooseRunnerAction(missing)).toThrow(/step_target_mismatch/);
  const invalid = input(state);
  invalid.playerView.run!.position = {
    kind: "ice",
    serverId: "hq",
    iceIndex: 1,
  };
  expect(() => chooseRunnerAction(invalid)).toThrow(/step_target_mismatch/);
});

it("fails visibly for a current fort offer bound to a different server", () => {
  const projected = input(fixture(10));
  for (const action of projected.legalActions)
    if (action.payload?.decision === "pay") action.payload.serverId = "rd";
  expect(() => chooseRunnerAction(projected)).toThrow(/step_target_mismatch/);
});
