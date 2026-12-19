import {
  printedCard,
  printedPlay,
} from "../test-fixtures/printed-card.test-support";
import * as planningCards from "@netgrid/cards/planning";
import * as implementations from "../../../engine/src/card-implementations/registry";
import { afterEach, expect, it, vi } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  onrV1Game,
  toRunnerTurn,
  apply,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
  addInstalledRunnerProgramForTest,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "./match-runtime-memory";
import {
  projectRunnerRunActions,
  runnerRunProjectionPreservesNormalAccess,
} from "../actions/run-action-projection";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";
import { selectedRunnerOptionalRunChoice } from "../runner/run-window/run-window-optional-choices";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { mockOnPlayEffects } from "../../../engine/src/test-fixtures/mock-on-play-effects";

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
  vi.restoreAllMocks();
});
function fixture(
  mode: "ordinary" | "known_root" | "income" | "rez_root" = "ordinary",
) {
  let state = toRunnerTurn(onrV1Game(`optional-credit-${mode}`));
  const id = "optional-credit-event";
  for (const card of state.runner.grip) {
    state.runner.stack.push(card);
    state.cardInstances[card]!.zone = { side: "runner", zone: "stack" };
  }
  state.runner.grip = [id];
  state.cardInstances[id] = {
    instanceId: id,
    definitionId: 681,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state.runner.credits = 12;
  state.runner.clicks = 1;
  state.corp.credits = 0;
  if (mode === "known_root")
    for (const fort of ["hq", "rd"] as const)
      addRezzedCorpRootForTest(state, 28, fort, `known-${fort}`);
  if (mode === "income" || mode === "rez_root") {
    for (const card of state.corp.hq.splice(0)) {
      state.corp.rd.push(card);
      state.cardInstances[card]!.zone = { side: "corp", zone: "rd" };
    }
    addRezzedCorpIceForTest(state, 444, "rd", "closed-rd");
  }
  const root =
    mode === "rez_root"
      ? addRezzedCorpRootForTest(state, 28, "hq", "later-rez")
      : undefined;
  if (root) {
    state.cardInstances[root]!.rezzed = false;
    state.cardInstances[root]!.faceup = false;
    state.corp.credits = 10;
  }
  expect(validateGameState(state).ok).toBe(true);
  return { state, id, root };
}
function input(state: GameState) {
  matches.add(state.matchId);
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  const i = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "optional-credit-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  Object.assign(i, buildAiDecisionInputDto(i));
  expect(i).not.toHaveProperty("testOnlyGameState");
  return i;
}
function candidates(i: ReturnType<typeof input>) {
  return buildActionSemanticCandidates({
    legalActions: i.legalActions,
    observerSide: "runner",
    stateVersion: i.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      i.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}
function step(state: GameState) {
  const i = input(state),
    before = hashState(state),
    d = chooseAiAction(i);
  expect(hashState(state)).toBe(before);
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const a = i.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(a).toBeDefined();
  const p = d.decisionDebug!.planFirstDecision!;
  if (p.route) {
    expect(p.route).toMatchObject({
      actionId: a.actionId,
      stateVersion: state.stateVersion,
    });
    expect(p.selectedStep?.planInstanceId).toBe(p.leafExecutorInstanceId);
  } else expect(i.legalActions).toHaveLength(1);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: a.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state).ok).toBe(true);
  return { i, d, a, after: result.state };
}
function replay(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
}
const replacement = printedCard(681)
  .abilities!.flatMap((a) => a.effects)
  .find((e) => e.kind === "make_run")!;
const reward = replacement.successfulRunRunnerCreditGain!;
it.each(["ordinary", "known_root"] as const)(
  "keeps the card and credit when a basic run provides the planned %s access",
  (mode) => {
    const f = fixture(mode),
      before = structuredClone(f.state),
      i = input(before),
      cs = candidates(i);
    const targets = evaluateRunnerRunTargets({
      input: i,
      actionCandidates: cs,
    });
    const events = targets.filter(
      (t) => t.runActionProjection.sourceCardId === 681,
    );
    expect(events).toHaveLength(2);
    for (const t of events) {
      expect(t.runActionProjection).toMatchObject({
        accessReplacement: "optional_runner_gain_credits",
        successfulRunRunnerCreditGain: reward,
      });
      const preserves = runnerRunProjectionPreservesNormalAccess(
        i,
        t.runActionProjection,
      );
      if (mode === "known_root" || t.targetServerId === "rd")
        expect(preserves).toBe(true);
      expect(t.runActionPayoff.economyValue).toBe(preserves ? 0 : reward * 8);
    }
    const head = step(before);
    expect(head.a).toMatchObject({ type: "start_run", source: "basic_action" });
    expect(
      head.d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.pressure_central");
    let state = head.after;
    for (let n = 0; state.run?.phase !== "access" && n < 8; n++)
      state =
        state.activeSide === "corp"
          ? apply(state, "corp", (a) => a.type === "continue_run")
          : step(state).after;
    expect(state.run?.breach).toBeDefined();
    expect(state.runner.credits).toBe(12);
    expect(state.runner.grip).toContain(f.id);
    replay(before, state);
  },
);

it.each([4, 7])(
  "binds the real %s-credit alternative through start, success, choice and replay",
  (amount) => {
    mockOnPlayEffects(681, (effects) =>
      effects.map((effect) =>
        effect.kind === "make_run"
          ? { ...effect, successfulRunRunnerCreditGain: amount }
          : effect,
      ),
    );
    const originalPlanning = planningCards.planningCardByDefinitionId,
      originalImpl = implementations.cardImplementationForDefinitionId;
    vi.spyOn(planningCards, "planningCardByDefinitionId").mockImplementation(
      (id) => {
        const card = originalPlanning(id);
        return id !== 681 || !card
          ? card
          : {
              ...card,
              engine: {
                ...card.engine,
                abilities: card.engine.abilities!.map((a) => ({
                  ...a,
                  effects: a.effects.map((e) =>
                    e.kind === "make_run"
                      ? { ...e, successfulRunRunnerCreditGain: amount }
                      : e,
                  ),
                })),
              },
            };
      },
    );
    vi.spyOn(
      implementations,
      "cardImplementationForDefinitionId",
    ).mockImplementation((id) => {
      const card = originalImpl(id);
      return id !== 681 || !card
        ? card
        : {
            ...card,
            abilities: card.abilities!.map((a) => ({
              ...a,
              effects: a.effects.map((e) =>
                e.kind === "make_run"
                  ? { ...e, successfulRunRunnerCreditGain: amount }
                  : e,
              ),
            })),
          };
    });
    const f = fixture("income"),
      before = structuredClone(f.state),
      i = input(before),
      cs = candidates(i);
    const target = evaluateRunnerRunTargets({
      input: i,
      actionCandidates: cs,
    }).find(
      (t) =>
        t.runActionProjection.sourceCardId === 681 && t.targetServerId === "hq",
    )!;
    expect(target.runActionPayoff.economyValue).toBe(amount * 8);
    expect(target.accessFacts.knownTargetDefinitionIds).toEqual([]);
    expect(
      runnerRunProjectionPreservesNormalAccess(i, target.runActionProjection),
    ).toBe(false);
    const head = step(before);
    expect(head.a).toMatchObject({
      type: "play_event",
      source: f.id,
      payload: { serverId: "hq" },
    });
    const root = head.d.decisionDebug!.planFirstDecision!.rootPlanInstanceId;
    let state = head.after;
    expect(state.runner.credits).toBe(before.runner.credits - printedPlay(681));
    for (let n = 0; !state.pendingChoice && n < 8; n++)
      state =
        state.activeSide === "corp"
          ? apply(state, "corp", (a) => a.type === "continue_run")
          : step(state).after;
    expect(state.pendingChoice?.source).toContain(
      "successful_run.credit_gain_replacement:",
    );
    const choice = step(state),
      portfolio = residentPlanPortfolioSnapshot(choice.i)!;
    expect(portfolio.runnerOptionalRunChoice).toMatchObject({
      actionId: choice.a.actionId,
      stateVersion: state.stateVersion,
      rootPlanInstanceId: root,
      selectedOptionIds: ["gain_credits"],
    });
    expect(choice.d.selectedChoices?.selectedOptionIds).toEqual([
      "gain_credits",
    ]);
    expect(
      selectedRunnerOptionalRunChoice(
        choice.i,
        choice.a,
        choice.i.playerView.pendingChoice!,
        portfolio,
      ),
    ).toEqual(["gain_credits"]);
    expect(() =>
      selectedRunnerOptionalRunChoice(
        choice.i,
        choice.a,
        choice.i.playerView.pendingChoice!,
        undefined,
      ),
    ).toThrow();
    expect(choice.after.run).toBeUndefined();
    expect(choice.after.runner.credits).toBe(
      before.runner.credits - printedPlay(681) + amount,
    );
    expect(choice.after.cardInstances[f.id]!.zone).toMatchObject({
      side: "special",
      zone: "removed_from_game",
    });
    replay(before, choice.after);
  },
);

it.each([0, 1])(
  "does not borrow the future reward to pay a two-credit encounter with %s current credits",
  (credits) => {
    const f = fixture("income");
    f.state.runner.credits = credits;
    addRezzedCorpIceForTest(f.state, 642, "hq", "paystop");
    const before = structuredClone(f.state),
      i = input(before);
    const target = evaluateRunnerRunTargets({
      input: i,
      actionCandidates: candidates(i),
    }).find(
      (t) =>
        t.runActionProjection.sourceCardId === 681 && t.targetServerId === "hq",
    )!;
    expect(target.routeQuote!.fundingGap).toBeGreaterThan(0);
    const head = step(before);
    expect(head.a.type).not.toBe("play_event");
    expect(head.after.runner.grip).toContain(f.id);
    replay(before, head.after);
  },
);

it.each(["capability", "ability_id", "replacement"])(
  "rejects a conflicting %s binding instead of silently dropping replacement semantics",
  (drift) => {
    const f = fixture(),
      i = input(f.state),
      action = i.legalActions.find(
        (a) => a.type === "play_event" && a.source === f.id,
      )!;
    if (drift === "capability")
      action.payload!.cardImplementationAbilityKey = "another_capability";
    if (drift === "ability_id")
      action.payload!.cardImplementationAbilityId =
        Number(action.payload!.cardImplementationAbilityId) + 1;
    if (drift === "replacement")
      action.payload!.successfulRunAccessReplacement = "private_look_top_rd";
    expect(() => projectRunnerRunActions({ input: i })).toThrow();
  },
);
