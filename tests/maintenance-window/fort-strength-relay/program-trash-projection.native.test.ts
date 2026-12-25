import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { afterEach, expect, it, vi } from "vitest";
import {
  fortFixture,
  encounter,
  apply,
  offered,
  assertReplay,
} from "./fixture";
import { nativeInput } from "../final-support/fixture";
import {
  applyAction,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { programTrashCoverageLosses } from "../../../packages/ai/src/corp/defense/program-trash-coverage";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { setHostedOn } from "../../../packages/engine/src/game/state/zone-mutation";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";

afterEach(() => {
  vi.restoreAllMocks();
  resetResidentPlanPortfolioMemory();
});

function windowFor(programs = [631, 227, 629, 630, 664]) {
  const f = fortFixture(programs);
  f.state.runner.credits = 4;
  let state = encounter(f);
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "continue_run"),
  );
  return { ...f, state };
}
function actor(state: ReturnType<typeof windowFor>["state"]) {
  const input = nativeInput(state, "corp");
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}

it.each([
  [3, 1, 3, 2],
  [4, 2, 3, 1],
])(
  "requotes the actual removed-program state for threshold %i and amount %i through the native Defense owner",
  (threshold, amount, beforeStrength, afterStrength) => {
    const original = registry.cardImplementationForDefinitionId;
    const base = original(670)!;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) =>
        id === 670
          ? {
              ...base,
              relativeIce: {
                ...base.relativeIce!,
                threshold,
                strengthBonusPerCount: amount,
              },
            }
          : original(id),
    );
    const f = windowFor();
    const before = structuredClone(f.state);
    const hash = hashState(f.state);
    const input = actor(f.state);
    const target = input.playerView.opponent.rig!.find(
      (c) => c.definitionId === 227,
    )!;
    const current = input.playerView.servers.find((s) => s.id === "hq")!
      .ice[0]!;
    const quote = input.playerView.pendingChoice!.options.find(
      (o) => o.value === target.instanceId,
    )!.runnerProgramTrashQuote!;
    expect(current.effectiveRunQuote!.effectiveStrength).toBe(beforeStrength);
    expect(quote.status).toBe("complete");
    if (quote.status !== "complete")
      throw Error("expected complete projection");
    expect(
      quote.servers.find((s) => s.id === "hq")!.ice[0]!.effectiveRunQuote!
        .effectiveStrength,
    ).toBe(afterStrength);
    expect(
      programTrashCoverageLosses(input, [target]).get(target.instanceId),
    ).toEqual({
      status: "complete",
      lostAffordableIce: 0,
      additionalCredits: 2,
    });
    expect(hashState(f.state)).toBe(hash);
    expect(f.state.pendingChoice!.options[0]).not.toHaveProperty(
      "runnerProgramTrashQuote",
    );
    expect(getPlayerView(f.state, "runner").pendingChoice).toBeUndefined();
    expect(
      JSON.stringify(getPlayerView(f.state, "runner").publicEvents),
    ).not.toContain("runnerProgramTrashQuote");
    const decision = chooseAiAction(input);
    const selected = decision.selectedChoices?.selectedOptionIds;
    if (
      !decision.actionId ||
      !decision.selectedChoices ||
      !Array.isArray(selected)
    )
      throw Error("Expected a bound program-trash choice");
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(
      portfolio.instances.find(
        (i) => i.instanceId === portfolio.executorInstanceId,
      )!.moduleId,
    ).toBe("corp.defend_servers");
    expect(decision.fallbackUsed).toBe(false);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
    expect(
      input.playerView.pendingChoice!.options.find((o) =>
        selected.includes(o.id),
      )!.value,
    ).toBe(target.instanceId);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      selectedChoices: decision.selectedChoices,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(result.error.message);
    expect(
      getPlayerView(result.state, "corp").servers.find((s) => s.id === "hq")!
        .ice[0]!.effectiveRunQuote!.effectiveStrength,
    ).toBe(afterStrength);
    const after = getPlayerView(result.state, "corp");
    const nativeQuote = getPlayerView(before, "corp").pendingChoice!.options.find(
      (option) => option.value === target.instanceId,
    )!.runnerProgramTrashQuote!;
    if (nativeQuote.status !== "complete") throw Error("expected complete Engine projection");
    expect(nativeQuote.runnerRig).toEqual(after.opponent.rig);
    expect(nativeQuote.runnerRig.some((card) => card.currentBreakerEncounter)).toBe(true);
    expect(quote.runnerRig).toEqual(actor(result.state).playerView.opponent.rig);
    for (const server of quote.servers) {
      expect(server.root.map((card) => card.instanceId)).toEqual(
        result.state.corp.servers.find((s) => s.id === server.id)!.root,
      );
      expect(server.ice.map((ice) => ice.effectiveRunQuote)).toEqual(
        after.servers
          .find((s) => s.id === server.id)!
          .ice.filter((ice) => ice.rezzed)
          .map((ice) => ice.effectiveRunQuote),
      );
    }
    assertReplay(before, result.state);
  },
);

it("projects hosted program removal with the same recursive leave-play mutation as execution", () => {
  const daemon = CARD_DEFINITIONS.find(
    (d) => d.type === "program" && d.subtypes?.includes("daemon"),
  )!;
  const f = fortFixture([daemon.id, 631, 629, 630, 664]);
  const host = f.ids[0]!,
    child = f.ids[1]!;
  setHostedOn(f.state, child, host);
  f.state.runner.memoryUsed -= 1;
  let state = encounter(f);
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "continue_run"),
  );
  expect(state.pendingChoice!.options.some(o => o.value === host)).toBe(true);
  expect(state.cardInstances[child]!.hostedOn).toBe(host);
  const hostRef = publicInstallationOf(state, host);
  const childRef = publicInstallationOf(state, child);
  expect(hostRef).not.toBe(childRef);
  const input = actor(state);
  expect(input.playerView.opponent.rig!.map(c => c.instanceId)).toEqual(expect.arrayContaining([hostRef, childRef]));
  const option = input.playerView.pendingChoice!.options.find(
    (o) => o.value === hostRef,
  )!;
  const quote = option.runnerProgramTrashQuote!;
  expect(quote.status).toBe("complete");
  if (quote.status !== "complete") throw Error("expected complete");
  expect(quote.runnerRig.map((c) => c.instanceId)).not.toContain(hostRef);
  expect(quote.runnerRig.map((c) => c.instanceId)).not.toContain(childRef);
  const action = input.legalActions.find((a) => a.type === "resolve_choice")!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [option.id],
    },
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.rig.programs).not.toContain(host);
  expect(result.state.runner.rig.programs).not.toContain(child);
  expect(result.state.runner.memoryUsed).toBeLessThan(state.runner.memoryUsed);
  assertReplay(state, result.state);
});

it("carries an explicit unknown projection for concealed installed state without exposing it", () => {
  const f = fortFixture([631, 227, 629, 630, 664]);
  f.state.cardInstances[f.state.runner.rig.hardware[0]!]!.faceup = false;
  let state = encounter(f);
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "continue_run"),
  );
  const input = actor(state);
  const quotes = input.playerView.pendingChoice!.options.map(
    (o) => o.runnerProgramTrashQuote!,
  );
  expect(
    quotes.every((q) => q.status === "unknown" && !("runnerRig" in q)),
  ).toBe(true);
  expect(
    [
      ...programTrashCoverageLosses(
        input,
        input.playerView.opponent.rig!.filter((c) =>
          input.playerView.pendingChoice!.options.some(
            (o) => o.value === c.instanceId,
          ),
        ),
      ).values(),
    ].every((q) => q.status === "unknown" && !("lostAffordableIce" in q)),
  ).toBe(true);
  const decision = chooseAiAction(input);
  const selected = decision.selectedChoices?.selectedOptionIds;
  if (
    !decision.actionId ||
    !decision.selectedChoices ||
    !Array.isArray(selected)
  )
    throw Error("Expected a bound program-trash choice");
  expect(decision.fallbackUsed).toBe(false);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: decision.selectedChoices,
  });
  expect(result.ok).toBe(true);
});

it("fails closed for missing or stale projected facts instead of using the previous ICE strength", () => {
  const f = windowFor();
  const input = actor(f.state);
  const target = input.playerView.opponent.rig!.find(
    (c) => c.definitionId === 227,
  )!;
  const option = input.playerView.pendingChoice!.options.find(
    (o) => o.value === target.instanceId,
  )!;
  delete option.runnerProgramTrashQuote;
  expect(() =>
    programTrashCoverageLosses(input, input.playerView.opponent.rig!),
  ).toThrow("missing_action_semantics");
  for (const field of [
    "stateVersion",
    "choiceId",
    "choiceSource",
    "optionId",
    "targetProgramInstanceId",
  ] as const) {
    const bad = actor(f.state);
    const q =
      bad.playerView.pendingChoice!.options[0]!.runnerProgramTrashQuote!;
    if (field === "stateVersion") q.stateVersion--;
    else q[field] = "wrong_binding";
    expect(() => buildAiDecisionInputDto(bad)).toThrow(
      "invalid_runner_program_trash_projection",
    );
  }
  for (const mutate of [
    (q: Record<string, unknown>) => {
      q.servers = [null];
    },
    (q: Record<string, unknown>) => {
      q.status = "unknown";
      q.reason = "unproven_runner_visibility";
    },
    (q: Record<string, unknown>) => {
      q.hiddenCards = ["private"];
    },
  ]) {
    const bad = actor(f.state);
    mutate(
      bad.playerView.pendingChoice!.options[0]!
        .runnerProgramTrashQuote as unknown as Record<string, unknown>,
    );
    expect(() => buildAiDecisionInputDto(bad)).toThrow(
      "invalid_runner_program_trash_projection",
    );
  }
});

it("keeps projected facts independent of concealed Runner hand and stack identities", () => {
  const { state } = windowFor();
  const altered = structuredClone(state);
  const handCard = altered.cardInstances[altered.runner.grip[0]!]!;
  const stackCard = altered.runner.stack
    .map((id) => altered.cardInstances[id]!)
    .find((card) => card.definitionId !== handCard.definitionId)!;
  [handCard.definitionId, stackCard.definitionId] = [
    stackCard.definitionId,
    handCard.definitionId,
  ];
  expect(getPlayerView(altered, "corp").pendingChoice).toEqual(
    getPlayerView(state, "corp").pendingChoice,
  );
});
