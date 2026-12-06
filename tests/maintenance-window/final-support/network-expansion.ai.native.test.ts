import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { selectedCorpScoredIceInstallOptions } from "../../../packages/ai/src/runtime/corp-scored-ice-install-choice";
import { currentScoredIceInstallSelection } from "../../../packages/ai/src/corp/defense/scored-ice-install";
import {
  getLegalActions,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { apply, nativeInput, networkExpansionFixture as sequenceFixture, offered } from "./fixture";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import type { AiDecision } from "../../../packages/shared/src/index";

/** Both centrals need new, provable protection; existing sequence fixtures
 * also contain an unmodeled compound rez board and remain in Engine tests. */
function networkExpansionFixture() {
  const f = sequenceFixture();
  for (const id of f.before.corp.servers.flatMap((s) => s.ice)) {
    removeFromAllZones(f.before, id);
    f.before.corp.archives.push(id);
    Object.assign(f.before.cardInstances[id]!, { zone: { side: "corp", zone: "archives" }, faceup: true, rezzed: false });
  }
  f.before.corp.credits = 4;
  f.state = apply(f.before, offered(f.before, "corp", (a) => a.type === "score_agenda" && a.source === f.agenda));
  return f;
}

function optionIds(decision: AiDecision): string[] {
  const ids = decision.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string"))
    throw Error("Expected selected Engine option IDs");
  return ids as string[];
}

afterEach(resetResidentPlanPortfolioMemory);
it("hands a native Score action to Defense and installs on two distinct current forts", () => {
  const f = networkExpansionFixture();
  moveCorpCardToHq(f.before, 588);
  const initial = structuredClone(f.before);
  let state = f.before,
    input = nativeInput(state, "corp"),
    decision = chooseCorpAction(input),
    action = getLegalActions(state, "corp").find(
      (a) => a.actionId === decision.actionId,
    )!;
  expect(action.type).toBe("score_agenda");
  expect(action.source).toBe(f.agenda);
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("corp.score_agenda");
  state = apply(state, action, decision.selectedChoices);
  const destinations: string[] = [];
  for (let i = 0; i < 2; i++) {
    input = nativeInput(state, "corp");
    decision = chooseCorpAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    expect(
      decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    const option = state.pendingChoice!.options.find(
      (o) => o.id === optionIds(decision)[0],
    )!;
    expect(option).toBeDefined();
    destinations.push(String(option.metadata!.targetServerId));
    action = getLegalActions(state, "corp").find(
      (a) => a.actionId === decision.actionId,
    )!;
    state = apply(state, action, decision.selectedChoices);
  }
  expect(new Set(destinations).size).toBe(2);
  expect(destinations).toEqual(expect.arrayContaining(["hq", "rd"]));
  expect(state.pendingChoice).toBeUndefined();
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  if (!replay.ok) throw Error(JSON.stringify(replay.errors));
  expect(hashState(replay.state)).toBe(hashState(state));
});
it("uses the native Defense plan, step, route and exact option payment after a real score", () => {
  const f = networkExpansionFixture(),
    input = nativeInput(f.state, "corp"),
    original = hashState(f.state),
    decision = chooseCorpAction(input),
    debug = decision.decisionDebug!.planFirstDecision!;
  expect(hashState(f.state)).toBe(original);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(debug.selectedStep?.planInstanceId).toBe(
    debug.selectedPlan?.instanceId,
  );
  expect(debug.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: debug.selectedPlan!.instanceId,
    stepId: debug.selectedStep!.stepId,
  });
  const selected = optionIds(decision);
  expect(selected).toHaveLength(1);
  const option = f.state.pendingChoice!.options.find(
    (o) => o.id === selected![0],
  )!;
  const action = getLegalActions(f.state, "corp").find(
    (a) => a.actionId === decision.actionId,
  )!;
  const after = apply(f.state, action, decision.selectedChoices);
  expect(after.corp.credits).toBe(
    f.state.corp.credits - Number(option.metadata?.creditCost),
  );
  if (typeof option.value !== "string")
    throw Error("Expected a concrete HQ ICE ID");
  expect(after.cardInstances[option.value]!.zone).toMatchObject({
    zone: "serverIce",
    serverId: option.metadata?.targetServerId,
  });
  const replay = replayEvents(
    f.before,
    after.eventLog.slice(f.before.eventLog.length),
  );
  if (!replay.ok) throw Error(JSON.stringify(replay.errors));
  expect(hashState(replay.state)).toBe(hashState(after));
});
it("declines when only an empty new fort has been offered, instead of inventing future protection", () => {
  const f = networkExpansionFixture(),
    input = nativeInput(f.state, "corp"),
    choice = input.playerView.pendingChoice!;
  choice.options = choice.options.filter(
    (o) => o.metadata?.targetServerId === "new_remote",
  );
  const action = input.legalActions.find((a) => a.type === "resolve_choice")!;
  action.choiceRequirements![0]!.optionIds = choice.options.map((o) => o.id);
  expect(currentScoredIceInstallSelection(input)).toEqual({ kind: "decline" });
});
it.each(["version", "source", "target", "price", "executor"])(
  "does not transfer a selected option after %s drift",
  (drift) => {
    const f = networkExpansionFixture(),
      input = nativeInput(f.state, "corp"),
      decision = chooseCorpAction(input),
      portfolio = structuredClone(residentPlanPortfolioSnapshot(input)!),
      action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!,
      choice = input.playerView.pendingChoice!;
    if (drift === "version") portfolio.stateVersion--;
    if (drift === "source") choice.sourceCardInstanceId = "absent_agenda";
    if (drift === "target") {
      const id = choice.options.find(
        (o) => o.id === optionIds(decision)[0],
      )!.value;
      input.playerView.own.gripOrHq = input.playerView.own.gripOrHq.filter(
        (c) => c.instanceId !== id,
      );
    }
    if (drift === "price")
      choice.options.find(
        (o) => o.id === optionIds(decision)[0],
      )!.metadata!.creditCost! += 1;
    if (drift === "executor") delete portfolio.executorInstanceId;
    expect(() =>
      selectedCorpScoredIceInstallOptions(input, action, choice, portfolio),
    ).toThrow();
  },
);
