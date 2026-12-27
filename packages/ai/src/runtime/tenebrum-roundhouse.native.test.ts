import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { resetStrategicIntentMemory } from "../strategic-intent-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { runnerHardwareDiscountDevelopments } from "../runner/hand-development/hardware-discount-development";
import { addInstalledRunnerProgramForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import type { GameState } from "@netgrid/shared";
import {
  installRunnerProgramForTest,
  moveRunnerCardCopyToGrip,
  putCorpIceCopyOnServer,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  assertReplay,
  choose,
  install,
  installHost,
  roundhouseStart,
  rrRunnerDeck,
  switchDeck,
} from "../../../../tests/chrysalid-matrix/tenebrum-roundhouse/fixture";

beforeEach(() => {
  resetResidentPlanPortfolioMemory();
  resetStrategicIntentMemory();
});
function buildInput(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: rrRunnerDeck.id,
      side: "runner",
      cards: rrRunnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
}
function decide(state: GameState) {
  const input = buildInput(state);
  const result = chooseAiAction(input);
  expect(result.fallbackUsed).toBe(false);
  const chosen = input.legalActions.find((a) => a.actionId === result.actionId);
  expect(chosen).toBeDefined();
  return {
    input,
    result,
    action: chosen!,
    state: apply(state, chosen!, result.selectedChoices),
  };
}
function nativePosition(needsMemory: boolean) {
  const f = roundhouseStart();
  f.state.runner.credits = 28;
  const high = moveRunnerCardCopyToGrip(f.state, 334);
  let s = install(installHost(f), high, f.source);
  s = choose(switchDeck(s, f.source), `install:${f.first}`);
  s.runner.clicks = 2;
  for (const server of ["hq", "rd", "archives"] as const) {
    const id = putCorpIceCopyOnServer(s, server, 589);
    Object.assign(s.cardInstances[id]!, { faceup: true, rezzed: true });
  }
  if (needsMemory) {
    installRunnerProgramForTest(s, 274);
    installRunnerProgramForTest(s, 271);
    // The setup helper increments one per program; these two printed programs each require two MU.
    s.runner.memoryUsed = 4;
    moveRunnerCardCopyToGrip(s, 257);
  }
  return { ...f, high, state: s };
}

it("uses the currently bound switch to recover useful MU, then really turns up the parked Deck", () => {
  const f = nativePosition(true);
  const decision = decide(f.state);
  expect(decision.action.payload?.cardImplementationEffectKind).toBe(
    "park_and_switch_hosted_deck",
  );
  expect(decision.state.runner.clicks).toBe(1);
  const next = decide(decision.state);
  expect(next.result.selectedChoices?.selectedOptionIds).toEqual([
    `restore:${f.high}`,
  ]);
  expect(next.state.runner.rig.hardware).toContain(f.high);
  expect(next.state.specialZones?.setAside).toContain(f.first);
  expect(next.state.runner.clicks).toBe(1);
  expect(next.state.runner.credits).toBe(f.state.runner.credits);
  expect(
    next.input.playerView.specialZones?.setAside.some(
      (c) => c.instanceId === f.high && c.known,
    ),
  ).toBe(true);
  assertReplay(f.state, next.state);
  expect(AI_HINTS_BY_CARD.get(1051)?.functionSignals).toContain(
    "setup.deck_host",
  );
});

it("does not churn between playable Decks merely because a switch is legal", () => {
  const f = nativePosition(false);
  const d = decide(f.state);
  expect(
    d.input.legalActions.some(
      (a) =>
        a.payload?.cardImplementationEffectKind ===
        "park_and_switch_hosted_deck",
    ),
  ).toBe(true);
  expect(d.action.payload?.cardImplementationEffectKind).not.toBe(
    "park_and_switch_hosted_deck",
  );
});

it("binds one Roundhouse preparation plan to its strongest current native payment offer", () => {
  const { state, source } = roundhouseStart();
  state.runner.credits = 17;
  const agent = addInstalledRunnerProgramForTest(
    state,
    1039,
    "roundhouse-reserve",
  );
  addInstalledRunnerProgramForTest(state, 257, "roundhouse-full-mu");
  addInstalledRunnerProgramForTest(state, 1039, "roundhouse-empty-reserve");
  state.runner.memoryUsed = 4;
  state.cardInstances[agent]!.counters = { bit: 1 };

  const input = buildInput(state);
  const installOffers = input.legalActions.filter(
    (action) =>
      action.type === "install_card" &&
      action.source === source &&
      action.runnerInstallDiscountQuote?.complete,
  );
  expect(
    installOffers.map(
      (action) => action.payload?.runnerInstallPaymentHostedCredits,
    ).sort(),
  ).toEqual([0, 1]);
  const strongest = installOffers.find(
    (action) => action.payload?.runnerInstallPaymentHostedCredits === 1,
  )!;
  const weaker = installOffers.find(
    (action) => action.payload?.runnerInstallPaymentHostedCredits === 0,
  )!;
  const plans = runnerHardwareDiscountDevelopments(input);
  expect(plans).toHaveLength(1);
  expect(plans[0]!.actionIds).toEqual([strongest.actionId]);
  const reverse = runnerHardwareDiscountDevelopments({
    ...input,
    legalActions: [...input.legalActions].reverse(),
  });
  expect(reverse).toEqual(plans);
  expect(
    runnerHardwareDiscountDevelopments({
      ...input,
      legalActions: input.legalActions.filter(
        (candidate) => candidate.actionId !== strongest.actionId,
      ),
    })[0]?.actionIds,
  ).toEqual([weaker.actionId]);
  const installed = apply(state, strongest);
  expect(state.runner.credits - installed.runner.credits).toBe(1);
  expect(installed.cardInstances[agent]?.counters?.bit ?? 0).toBe(0);
  assertReplay(state, installed);
});
