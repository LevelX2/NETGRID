import {
  createGameAfterSetup,
  quoteRunnerPublicityCloseout,
} from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import {
  apply,
  choose,
  corpDeck,
  dept,
  offer,
  sysopDef,
  assertReplay,
} from "../../../../../tests/chrysalid-matrix/plausible-deniability/fixture";
import {
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  auditMaterialization,
  auditRunnerDeck,
  nativeRunnerAuditFrame,
  runnerAuditContext,
  applyNativeAuditAction,
} from "../../test-fixtures/runner-plan-audit.test-support";
import { runnerTerminalWinSignals } from "./terminal-win-signals";
import { createRunnerTerminalWinModule } from "./terminal-win-plan-module";

afterEach(resetResidentPlanPortfolioMemory);
const hit = 166;
const deck = {
  ...auditRunnerDeck,
  cards: [...auditRunnerDeck.cards, { id: hit, quantity: 1 }],
};

function position(
  points: number,
  size: number,
  defense?: "hidden" | "dummy" | "open",
) {
  const start = createGameAfterSetup({
    seed: "publicity-terminal",
    runnerDeck: deck,
    corpDeck: {
      ...corpDeck,
      cards: [...corpDeck.cards, { id: 525, quantity: 1 }],
    },
  });
  const main = apply(
    start,
    offer(start, "corp", (a) => a.type === "mandatory_draw"),
  );
  let source, sysop;
  if (defense) {
    RealEngineFixtureBuilder.forState(main).withCorpHqSize(0);
    source = putCorpRootInRemote(main, defense === "dummy" ? 525 : dept);
    sysop = putCorpRootInRemote(main, sysopDef);
    Object.assign(main.cardInstances[sysop]!, { rezzed: true, faceup: true });
    if (defense === "open")
      Object.assign(main.cardInstances[source]!, {
        rezzed: true,
        faceup: true,
      });
  }
  const state = toRunnerTurnFromCorpMain(main);
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(hit)
    .withRunnerCredits(5)
    .withRunnerClicks(1);
  if (size === 3)
    RealEngineFixtureBuilder.forState(state)
      .withRunnerCardInGrip(169)
      .withRunnerCardInGrip(304);
  state.corp.badPublicity = points;
  state.corp.credits = 2;
  if (defense) state.reinforcedWindowHold = { corp: true };
  const frame = nativeRunnerAuditFrame(state, deck);
  const event = frame.input.legalActions.find(
    (a) => state.cardInstances[a.source]?.definitionId === hit,
  )!;
  const signals = runnerTerminalWinSignals(
    frame.input,
    frame.actionCandidates,
    [],
  );
  return { ...frame, event, signals, source, sysop };
}

it.each(["normal", "hard"] as const)(
  "binds the seventh point before simultaneous flatline on %s",
  (difficulty) => {
    for (const size of [1, 3]) {
      const { state, input, event, signals } = position(6, size);
      expect(signals).toMatchObject([
        {
          terminalCondition: "runner_immediate_bad_publicity",
          proof: {
            handCountDelta: -size,
            handCapacityDelta: size === 1 ? 0 : -2,
          },
        },
      ]);
      resetResidentPlanPortfolioMemory();
      const d = chooseAiAction({
        ...input,
        difficulty,
        profileId: "runner-ai-v0.9-" + difficulty,
      });
      expect(d).toMatchObject({
        actionId: event.actionId,
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const plan = d.decisionDebug!.planFirstDecision!;
      expect(plan.selectedPlan?.moduleId).toBe("runner.secure_terminal_win");
      expect(plan.route).toMatchObject({
        actionId: event.actionId,
        planInstanceId: plan.selectedPlan!.instanceId,
      });
      expect(plan.dispositions.some((x) => x.actionId === event.actionId)).toBe(
        false,
      );
      const end = applyNativeAuditAction(state, event, d.selectedChoices);
      expect(end).toMatchObject({
        winner: "runner",
        gameEndReason: "bad_publicity_7",
      });
      expect(end.eventLog.at(-1)?.publicPayload.flatline).toBe(size === 1);
    }
  },
);

it.each([1, 3])(
  "keeps the damage exclusion at five points with %i cards",
  (size) => {
    const { state, input, event, signals } = position(5, size);
    expect(signals).toEqual([]);
    const d = chooseAiAction(input);
    expect(d.actionId).not.toBe(event.actionId);
    expect(d.decisionDebug!.planFirstDecision!.dispositions).toContainEqual(
      expect.objectContaining({
        actionId: event.actionId,
        evidenceCode:
          "runner_self_damage_economy_requires_bound_parent_funding",
      }),
    );
    const end = applyNativeAuditAction(state, event);
    expect(end.corp.badPublicity).toBe(6);
    expect(end.runner.grip).toHaveLength(0);
    expect(end.winner).toBe(size === 1 ? "corp" : null);
  },
);

it("does not convert six publicity into a six-point agenda victory", () => {
  const { state, event } = position(5, 1);
  state.agendaPointsToWin = 6;
  const { input, actionCandidates } = nativeRunnerAuditFrame(state, deck);
  expect(runnerTerminalWinSignals(input, actionCandidates, [])).toEqual([]);
  expect(applyNativeAuditAction(state, event).winner).toBe("corp");
});

it("rejects stale proofs and changed payments, sources, abilities and response windows", () => {
  const original = position(6, 1);
  const check = (frame: typeof original) =>
    auditMaterialization(
      createRunnerTerminalWinModule(),
      runnerAuditContext(frame, { terminalWins: original.signals }),
    );
  expect(check(original).materialized.candidates).toHaveLength(1);
  for (const change of [
    (f: typeof original) => f.input.playerView.stateVersion++,
    (f: typeof original) => f.event.expiresAtStateVersion++,
    (f: typeof original) => (f.event.costs[0]!.credits = 4),
    (f: typeof original) => (f.event.payload!.cardId = "other"),
    (f: typeof original) => (f.event.payload!.cardImplementationAbilityId = 0),
    (f: typeof original) => (f.event.payload!.damageAmount = 1),
    (f: typeof original) =>
      (f.input.playerView.servers = position(
        6,
        1,
        "hidden",
      ).input.playerView.servers),
    (f: typeof original) =>
      (f.input.playerView.opponent.identity!.counterDisplays = []),
  ]) {
    const frame = structuredClone(original);
    change(frame);
    const result = check(frame);
    expect(result.assessment.readiness).toBe("blocked");
    expect(result.materialized.candidates).toEqual([]);
  }
});

it("keeps indistinguishable hidden roots equal and requires paid prevention after rez", () => {
  const hidden = position(6, 1, "hidden"),
    dummy = position(6, 1, "dummy");
  expect(hidden.input).toEqual(dummy.input);
  for (const f of [hidden, dummy, position(6, 1, "open")]) {
    expect(
      quoteRunnerPublicityCloseout(f.input.playerView, f.event),
    ).toBeUndefined();
    expect(f.signals).toEqual([]);
  }
  const { state, event, source, sysop } = hidden;
  const window = apply(state, event);
  const rez = choose(window, "rez:" + source);
  const through = choose(rez, "decline");
  const paid = choose(rez, "prevent:" + source + ":" + sysop);
  expect(through.winner).toBe("runner");
  expect(paid.winner).toBe("corp");
  expect(paid.corp.badPublicity).toBe(6);
  assertReplay(state, through);
  assertReplay(state, paid);
});
