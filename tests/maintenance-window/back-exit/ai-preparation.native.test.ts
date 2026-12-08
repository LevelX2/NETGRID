import { uninstallCorpInstalledCardToHq } from "../../../packages/engine/src/game/state/zone-mutation";
import { visibleCorpRootToHqQuote } from "../../../packages/engine/src/game/view/visible-corp-root-to-hq-quote";
import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  applyAction,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  moveCorpCardToArchives,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { currentCorpRootToHqQuote } from "../../../packages/ai/src/corp/defense/root-to-hq-preparation";
import { apply, offer, corpDeck, assertReplay } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
function preparationFixture() {
  let state = createGameAfterSetup({
    seed: "back-exit-preparation",
    corpDeck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 30;
  state.runner.credits = 30;
  state.corp.clicks = 5;
  const target = moveCorpCardToHq(state, 599);
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === target &&
        a.payload?.serverId === "new_remote",
    ),
  );
  const zone = state.cardInstances[target]!.zone;
  if (zone.zone !== "serverRoot") throw Error("fixture root missing");
  const source = moveCorpCardToHq(state, 700);
  for (const id of [...state.corp.hq])
    if (id !== source) {
      state.corp.hq = state.corp.hq.filter((v) => v !== id);
      state.corp.rd.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
  state.corp.clicks = 1;
  return { state, target, source, serverId: zone.serverId };
}
function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    decisionId: "back-exit-preparation-native",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const before = structuredClone(input),
    decision = chooseAiAction(input);
  expect(input).toEqual(before);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  return { input, decision, action };
}
function execute(state: GameState, d: ReturnType<typeof decide>) {
  const debug = d.decision.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(debug.route).toMatchObject({
    actionId: d.action.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: d.action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(d.decision.selectedChoices
      ? { selectedChoices: d.decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
it("prepares the existing fort through native installation, rez and paid repair heads", () => {
  const f = preparationFixture(),
    before = structuredClone(f.state);
  let s = f.state;
  const install = decide(s);
  expect(install.action).toMatchObject({
    type: "install_card",
    source: f.source,
    payload: { serverId: f.serverId },
  });
  expect(install.action.corpRootToHqQuote).toMatchObject({
    complete: true,
    context: "install",
    currentCost: { credits: 0, clicks: 1 },
    remainingRezCredits: 1,
    activationCredits: 1,
  });
  s = execute(s, install);
  const rez = decide(s);
  expect(rez.action).toMatchObject({ type: "rez_card", source: f.source });
  s = execute(s, rez);
  expect(s.cardInstances[f.source]!.rezzed).toBe(true);
  assertReplay(before, s);
  // New native fixture frame: the same installed source is now overloaded.
  s.cardInstances[f.source]!.maintenance = true;
  s.corp.clicks = 1;
  const repairBefore = structuredClone(s),
    repair = decide(s);
  expect(repair.action).toMatchObject({
    type: "repair_card",
    source: f.source,
  });
  expect(repair.action.corpRootToHqQuote).toMatchObject({
    context: "repair",
    currentCost: { credits: 2, clicks: 1 },
  });
  s = execute(s, repair);
  expect(s.cardInstances[f.source]!.maintenance).toBeUndefined();
  assertReplay(repairBefore, s);
});
it("offers preparation only for the existing eligible root and binds source, board, version and price", () => {
  const f = preparationFixture(),
    { input } = decide(f.state);
  const actions = input.legalActions.filter(
    (a) => a.type === "install_card" && a.source === f.source,
  );
  expect(actions).toHaveLength(4);
  for (const action of actions) {
    const q = currentCorpRootToHqQuote(input, action)!;
    expect(q.complete).toBe(true);
    if (q.complete)
      expect(q.targets.map((t) => t.cardInstanceId)).toEqual(
        q.targetServerId === f.serverId ? [f.target] : [],
      );
  }
  const action = actions.find((a) => a.payload?.serverId === f.serverId)!;
  for (const field of [
    "stateVersion",
    "sourceCardInstanceId",
    "capabilityId",
    "activationCredits",
    "rootOrder",
  ] as const) {
    const drift = structuredClone(action);
    Object.assign(drift.corpRootToHqQuote!, {
      [field]:
        field === "rootOrder"
          ? []
          : field === "sourceCardInstanceId"
            ? f.target
            : 999999,
    });
    expect(() => currentCorpRootToHqQuote(input, drift)).toThrow();
  }
});
it("does not prepare an unaffordable complete install, rez and activation route", () => {
  const f = preparationFixture();
  f.state.corp.credits = 1;
  const { action } = decide(f.state);
  expect(action.source).not.toBe(f.source);
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "install_card" && a.source === f.source,
    ),
  ).toBe(true);
});

it.each([0, 1])(
  "respects the install/rez-only reserve with %s unrestricted credits",
  (unrestricted) => {
    const f = preparationFixture();
    f.state.corp.credits = 10 + unrestricted;
    const reserveSource = moveCorpCardToHq(f.state, 117);
    moveCorpCardToArchives(f.state, 117);
    f.state.corpTemporaryInstallRezCredits = {
      sourceCardInstanceId: reserveSource,
      sourceDefinitionId: 117,
      remaining: 10,
      usableFor: "corp_install_or_rez",
      returnUnusedAtTurnEnd: true,
    };
    const { action, input } = decide(f.state);
    const install = input.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.serverId === f.serverId,
    )!;
    expect(install.corpRootToHqQuote).toMatchObject({
      complete: true,
      activationFundedAfterPreparation: unrestricted === 1,
    });
    if (unrestricted === 0) expect(action.source).not.toBe(f.source);
    else expect(action.actionId).toBe(install.actionId);
  },
);

it("does not install a rescue source without a current eligible receiver", () => {
  const f = preparationFixture();
  uninstallCorpInstalledCardToHq(f.state, f.target);
  expect(decide(f.state).action.source).not.toBe(f.source);
});
it("does not disclose a random preparation outcome or read opposing sources after that boundary", () => {
  const f = preparationFixture(),
    before = structuredClone(f.state);
  const action = getLegalActions(f.state, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.source === f.source &&
      a.payload?.serverId === f.serverId,
  )!;
  const q = visibleCorpRootToHqQuote(
    f.state,
    action,
    () => {
      throw Error("No opposing budget may be read past the random boundary");
    },
    () => {
      const projected = structuredClone(f.state);
      projected.randomCounter++;
      return projected;
    },
  );
  expect(q).toMatchObject({
    complete: false,
    reason: "preparation_continuation_required",
  });
  expect(q).not.toHaveProperty("targets");
  expect(f.state).toEqual(before);
});

it("declines an overloaded Back Exit repair when its fort has no rescue receiver", () => {
  const f = preparationFixture();
  let state = execute(f.state, decide(f.state));
  state = execute(state, decide(state));
  state.cardInstances[f.source]!.maintenance = true;
  state.corp.clicks = 1;
  uninstallCorpInstalledCardToHq(state, f.target);
  const repair = getLegalActions(state, "corp").find(
    (a) => a.type === "repair_card" && a.source === f.source,
  )!;
  expect(repair).toBeDefined();
  expect(repair.corpRootToHqQuote).toMatchObject({
    complete: true,
    context: "repair",
    targets: [],
  });
  const selected = decide(state);
  expect(
    selected.input.playerView.servers
      .find((s) => s.id === f.serverId)!
      .root.find((c) => c.instanceId === f.source)?.title,
  ).toBe("Back Exit");
  expect(selected.action.actionId).not.toBe(repair.actionId);
  expect(
    selected.decision.decisionDebug!.planFirstDecision!.dispositions,
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        actionId: repair.actionId,
        ownerModuleId: "corp.defend_servers",
        disposition: "explicitly_nonproductive",
      }),
    ]),
  );
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: selected.action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selected.decision.selectedChoices
      ? { selectedChoices: selected.decision.selectedChoices }
      : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.error.code);
  expect(result.state.cardInstances[f.source]!.maintenance).toBe(true);
});
