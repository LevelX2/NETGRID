import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
} from "@netgrid/engine";
import type { AiDecisionInput, GameState, PlayerAction } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { runnerDefenseHandBufferFacts } from "../../runner/defense-recovery/defense-signals";
import {
  buildRunnerEconomyPosture,
  evaluateRunnerRunTargets,
} from "../../runner-run-target-evaluation";
import { runnerCreditBankSignals } from "../../runner/credit-bank/credit-bank-signals";

function load(key: string, kind = "native") {
  return JSON.parse(
    readFileSync(
      new URL(
        `./fixtures/meta-514-hand-floor/${key}-${kind}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
}
function native(key: string) {
  const cp = load(key);
  assertReplayFacts(cp.validation);
  const input: AiDecisionInput = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  };
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    cp.input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  const state = load(key, "engine-state") as GameState;
  expect(hashGameState(state)).toBe(cp.stateHash);
  return { cp, input, state };
}
function installFromGrip(input: AiDecisionInput, definitionId: number) {
  const sources = input.playerView.own.gripOrHq
    .filter((card) => card.definitionId === definitionId)
    .map((card) => card.instanceId);
  const offers = input.legalActions.filter(
    (action) => action.type === "install_card" && sources.includes(action.source),
  );
  for (const offer of offers) {
    expect(offer.expiresAtStateVersion).toBe(input.playerView.stateVersion);
    expect(offer.costs).toEqual([{ clicks: 1, credits: 1 }]);
  }
  return offers;
}

function developmentInstall(input: AiDecisionInput) {
  const offers = installFromGrip(input, 389);
  expect(offers).toHaveLength(1);
  return offers[0]!;
}

function decide(input: AiDecisionInput) {
  const d = chooseAiAction(input),
    pf = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).not.toBe(true);
  const legal = input.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(legal).toBeDefined();
  expect(legal.expiresAtStateVersion).toBe(input.playerView.stateVersion);
  if (pf.leafExecutorInstanceId !== "rules.window_resolution")
    expect(pf.route).toMatchObject({
      actionId: d.actionId,
      stateVersion: input.playerView.stateVersion,
      stepId: pf.selectedStep!.stepId,
      planInstanceId: pf.leafExecutorInstanceId,
    });
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  return { d, pf };
}
function apply(
  state: GameState,
  side: "runner" | "corp",
  actionId: string,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  return r.state;
}
function next(state: GameState, cp: ReturnType<typeof load>) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: cp.input.difficulty,
    profileId: cp.input.profileId,
    decisionId: `${state.matchId}:${state.stateVersion}:runner`,
    actionNumber: state.stateVersion + 1,
    ownDeckSnapshot: cp.input.ownDeckSnapshot,
  });
}
function endRunner(state: GameState, cp: ReturnType<typeof load>) {
  for (let i = 0; getLegalActions(state, "runner").length > 0 && i < 4; i++) {
    const { d } = decide(next(state, cp));
    state = apply(state, "runner", d.actionId!, d.selectedChoices);
  }
  expect(getLegalActions(state, "runner")).toHaveLength(0);
  return state;
}
function operation(state: GameState, source: string) {
  const actions = getLegalActions(state, "corp").filter(
    (a) => a.type === "play_operation" && a.source === source,
  );
  expect(actions).toHaveLength(1);
  return apply(state, "corp", actions[0]!.actionId);
}
function traceZero(state: GameState) {
  for (const side of ["corp", "runner"] as const) {
    const ch = getPlayerView(state, side).pendingChoice!;
    expect(ch.options.some((o) => o.id === "bid_0")).toBe(true);
    const actions = getLegalActions(state, side);
    expect(actions).toHaveLength(1);
    state = apply(state, side, actions[0]!.actionId, {
      choiceId: ch.choiceId,
      selectedOptionIds: ["bid_0"],
    });
  }
  return state;
}
afterEach(resetResidentPlanPortfolioMemory);

it("rejects G9/D18 last-action bank installation at the existing four-card hand floor", () => {
  const { input } = native("g9d18"),
    { d, pf } = decide(input);
  const selected = input.legalActions.find(
    (action) => action.actionId === d.actionId,
  )!;
  expect(selected.type).not.toBe("install_card");
  expect(pf.dispositions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        ownerModuleId: "runner.credit_bank",
        evidenceCode: "runner_credit_bank_last_action_install_hand_floor",
      }),
    ]),
  );
});
it("rejects G27/D109 optional installation and an automatic load with no marginal income advantage", () => {
  const { input } = native("g27d109"),
    { d, pf } = decide(input);
  expect(d.actionId).toBe(currentOffer(input, "gain_credit").actionId);
  expect(pf.selectedPlan?.moduleId).toBe("runner.economy");
  const bank = pf.portfolio.find(
    (instance) => instance.moduleId === "runner.credit_bank",
  )!;
  expect(bank.evidenceCodes).toContain(
    "runner_credit_bank_automatic_load_not_profitable_within_horizon",
  );
  expect(
    input.legalActions.some(
      (action) => action.payload?.cardImplementationAbilityId === 271,
    ),
  ).toBe(true);
  expect(pf.dispositions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        actionId: developmentInstall(input).actionId,
        ownerModuleId: "runner.develop_board_and_hand",
        disposition: "explicitly_nonproductive",
      }),
    ]),
  );
});
it("retains G34/D307 development with a genuine spare hand and followup action", () => {
  const { input } = native("g34d307"),
    { d, pf } = decide(input);
  expect(d.actionId).toBe(developmentInstall(input).actionId);
  expect(pf.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
});
it("keeps safe last-action development after an actual native G34 credit action", () => {
  const { cp, state } = native("g34d307"),
    afterGain = apply(state, "runner", currentOffer(getLegalActions(state, "runner"), "gain_credit").actionId),
    input = next(afterGain, cp),
    { d, pf } = decide(input);
  expect(input.playerView.own.clicks).toBe(1);
  expect(input.playerView.own.gripOrHq).toHaveLength(8);
  expect(d.actionId).toBe(developmentInstall(input).actionId);
  expect(pf.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(apply(afterGain, "runner", d.actionId!).runner.grip).toHaveLength(7);
});
it("admits the real G9/D16 bank after Draw when installation preserves the four-card floor", () => {
  const { cp, state } = native("g9d16"),
    afterDraw = apply(state, "runner", currentOffer(getLegalActions(state, "runner"), "draw_card").actionId),
    input = next(afterDraw, cp),
    targets = evaluateRunnerRunTargets({ input }),
    facts = runnerDefenseHandBufferFacts(input, targets, () => false);
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    projectionMode: "basic_semantics",
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const unrelated = () => {
    throw Error(
      "An in-hand bank installation must not request unrelated funding",
    );
  };
  const signals = runnerCreditBankSignals(
    input,
    candidates,
    input.ownDeckCapabilities!,
    buildRunnerEconomyPosture({ input }),
    targets,
    [],
    facts.minimumHandBuffer,
    {
      hasExactRunUrgency: unrelated,
      turnLiquidityFundingNeeds: [],
      requiredPostRunReserve: unrelated,
      terminalVisibleHazardFundingGap: unrelated,
      isDirectlyMandatoryRun: unrelated,
      terminalKnownPathFundingGap: unrelated,
      quoteRunAfterCashout: unrelated,
      quoteRunAfterCashoutRoute: unrelated,
      runFundingAfterCashout: unrelated,
      developmentFundingRoute: unrelated,
    },
  );
  expect(facts.minimumHandBuffer).toBe(4);
  const bank = installFromGrip(input, 208).find((offer) =>
    signals.some((signal) => signal.phase === "install" && signal.actionIds?.includes(offer.actionId)),
  );
  expect(bank).toBeDefined();
  const id = bank!.actionId;
  expect(signals).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        phase: "install",
        actionIds: expect.arrayContaining([id]),
      }),
    ]),
  );
  const installed = apply(afterDraw, "runner", id);
  expect(installed.runner.grip).toHaveLength(4);
  expect(installed.runner.clicks).toBe(0);
});
it.each(["g9d18", "g27d109"])(
  "executes %s's actual changed AI route and survives the original legal Manhunt/Scorched continuation",
  (key) => {
    const { cp, input, state: original } = native(key),
      first = decide(input);
    let state = endRunner(
      apply(original, "runner", first.d.actionId!, first.d.selectedChoices),
      cp,
    );
    expect(state.runner.grip).toHaveLength(4);
    state = apply(state, "corp", "ce");
    if (key === "g9d18") state = apply(state, "corp", "cb");
    else state = operation(state, "c33r");
    state = traceZero(operation(state, key === "g9d18" ? "co5" : "co6"));
    state = operation(state, key === "g9d18" ? "c36d" : "c36f");
    expect(state.runner.grip).toHaveLength(0);
    expect(state.winner).toBeNull();
  },
);
