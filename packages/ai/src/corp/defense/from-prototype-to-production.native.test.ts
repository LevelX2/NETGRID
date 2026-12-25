import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  getPlayerView,
  hashState,
  buildMatchPlayerOffer,
} from "@netgrid/engine";
import { addInstalledRunnerProgramForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import {
  prototypeFixture,
  score,
  choose,
  apply,
  assertReplay,
  addIce,
} from "../../../../engine/src/index-tests/maintenance-window/from-prototype-to-production.test-support";
import { scoredIceInstallProtection } from "./scored-ice-install-protection";
import { scoredIceInstallFacts } from "./scored-ice-install";
afterEach(resetResidentPlanPortfolioMemory);

it("chooses the native score head and applies its evaluated paid Defense continuation", () => {
  const f = prototypeFixture({ definitionId: 697 });
  const gate = addIce(f.state, "rd", 590);
  Object.assign(f.state.cardInstances[gate]!, { rezzed: true, faceup: true });
  addInstalledRunnerProgramForTest(f.state, 226, "prototype_codecracker");
  f.state.runner.memoryUsed++;
  f.state.runner.credits = 10;
  const before = hashState(f.state);
  const input = nativeInput(f.state, "corp");
  const head = chooseAiAction(input);
  const action = input.legalActions.find((a) => a.actionId === head.actionId)!;
  expect(action).toMatchObject({ type: "score_agenda", source: f.agenda });
  expect(head.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId).toBe(
    "corp.score_agenda",
  );
  expect(hashState(f.state)).toBe(before);
  const scored = apply(f.state, action);
  const continuation = nativeInput(scored, "corp"),
    decision = chooseAiAction(continuation);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  const ids = decision.selectedChoices!.selectedOptionIds as string[];
  expect(ids).toHaveLength(1);
  const option = continuation.playerView.pendingChoice!.options.find(
    (o) => o.id === ids[0],
  )!;
  expect(option.metadata).toMatchObject({
    targetServerId: "rd",
    creditCost: 1,
  });
  const route = decision.decisionDebug!.planFirstDecision!.route!;
  expect(route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: scored.stateVersion,
  });
  const selected = continuation.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(selected.type).toBe("resolve_choice");
  expect(decision.selectedChoices!.choiceId).toBe(scored.pendingChoice!.choiceId);
  const oldIce = scored.corp.servers.find((s) => s.id === "rd")!.ice;
  const cost = oldIce.length; // normal install: one credit per existing ICE
  expect(option.metadata?.creditCost).toBe(cost);
  const after = apply(scored, selected, ids);
  expect(after.corp.credits).toBe(scored.corp.credits - cost);
  expect(after.corp.clicks).toBe(scored.corp.clicks);
  expect(
    after.corp.servers.find((s) => s.id === "rd")!.ice[
      option.metadata!.iceInstallIndex!
    ],
  ).toBe(f.source);
  expect(after.pendingChoice).toBeUndefined();
  assertReplay(f.state, after);
});

it("declines an affordable optional installation when all agenda exposure is already protected", () => {
  const f = prototypeFixture({ definitionId: 697 });
  for (const server of ["hq", "rd"] as const) {
    const ice = addIce(f.state, server, 589);
    Object.assign(f.state.cardInstances[ice]!, { rezzed: true, faceup: true });
  }
  const state = score(f),
    input = nativeInput(state, "corp");
  expect(
    input.playerView.pendingChoice!.options.some(
      (o) => o.metadata?.creditCost === 1,
    ),
  ).toBe(true);
  expect(state.corp.credits).toBeGreaterThan(1);
  const decision = chooseAiAction(input);
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  expect(decision.selectedChoices!.selectedOptionIds).toEqual([]);
  const after = choose(state, []);
  expect(after.corp.credits).toBe(state.corp.credits);
  expect(after.corp.hq).toContain(f.source);
  assertReplay(f.state, after);
});

it("preserves each placement through DTO, whole-fort assessment and exact native execution", () => {
  const f = prototypeFixture({ definitionId: 697 }, true),
    state = score(f),
    input = nativeInput(state, "corp");
  const view = getPlayerView(state, "corp");
  expect(
    input.playerView.pendingChoice!.options.map((o) => o.corpIceInstallQuote),
  ).toEqual(view.pendingChoice!.options.map((o) => o.corpIceInstallQuote));
  const choice = input.playerView.pendingChoice!,
    action = input.legalActions[0]!;
  const facts = scoredIceInstallFacts(input, action, choice);
  const originalIce = state.corp.servers.find((s) => s.id === "hq")!.ice;
  const hqOptions = facts.options.filter((o) => o.serverId === "hq");
  expect(hqOptions).toHaveLength(originalIce.length + 1);
  const positions = hqOptions.map((option) =>
    choice.options.find((o) => o.id === option.optionId)!.corpIceInstallQuote!.iceInstallIndex!,
  );
  expect(positions.sort((a, b) => a - b)).toEqual(
    Array.from({ length: originalIce.length + 1 }, (_, index) => index),
  );
  for (const option of hqOptions) {
    const offered = choice.options.find((o) => o.id === option.optionId)!;
    const route = scoredIceInstallProtection(input, f.agenda, option);
    expect(route.knowledge).toBe("known");
    const after = apply(state, action, [option.optionId]);
    const expectedIce = [...originalIce];
    expectedIce.splice(offered.corpIceInstallQuote!.iceInstallIndex!, 0, f.source);
    expect(after.corp.servers.find((s) => s.id === "hq")!.ice).toEqual(expectedIce);
    expect(after.corp.credits).toBe(state.corp.credits - originalIce.length);
    expect(after.corp.clicks).toBe(state.corp.clicks);
  }
  expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain(
    "corpIceInstallQuote",
  );
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  const tampered = structuredClone(input);
  const target = tampered.playerView.pendingChoice!.options.find(
    (o) => o.metadata?.targetServerId === "hq",
  )!;
  target.corpIceInstallQuote!.iceInstallIndex = 99;
  expect(() =>
    scoredIceInstallProtection(
      tampered,
      f.agenda,
      facts.options.find((o) => o.optionId === target.id)!,
    ),
  ).toThrow();
});

it("resolves scored ICE installation with an empty, already rezzed Scrap Eater guarding HQ", () => {
  const f = prototypeFixture({ definitionId: 697 }, false, [1319]);
  const guard = addIce(f.state, "hq", 1319);
  const state = score(f);
  const input = nativeInput(state, "corp");
  const hq = input.playerView.servers.find((s) => s.id === "hq")!;
  expect(
    hq.ice.find((c) => c.instanceId === guard)?.effectiveRunQuote?.subroutines,
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        type: "corp_burn_hosted_ice_trash_program",
        publicHostedIceForProgramTrash: 0,
      }),
      expect.objectContaining({ type: "end_the_run" }),
    ]),
  );
  const choice = input.playerView.pendingChoice!;
  expect(input.legalActions.map((action) => action.type)).toEqual([
    "resolve_choice",
  ]);
  const decision = chooseAiAction(input);
  const selectedIds = decision.selectedChoices?.selectedOptionIds as string[];
  expect(decision).toMatchObject({
    actionId: input.legalActions[0]!.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [expect.any(String)],
    },
  });
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(plan).toMatchObject({
    selectedPlan: { moduleId: "corp.defend_servers" },
    route: { stateVersion: state.stateVersion, actionId: decision.actionId },
  });
  const option = choice.options.find((o) => o.id === selectedIds[0])!;
  expect(option.metadata).toMatchObject({
    targetServerId: "rd",
    creditCost: expect.any(Number),
  });
  const cost = state.corp.servers.find((s) => s.id === "rd")!.ice.length;
  expect(option.metadata?.creditCost).toBe(cost);
  const after = apply(state, input.legalActions.find((a) => a.actionId === decision.actionId)!, selectedIds);
  expect(after.corp.clicks).toBe(state.corp.clicks);
  expect(after.corp.servers.find((s) => s.id === "rd")!.ice).toContain(
    f.source,
  );
  expect(after.corp.credits).toBe(state.corp.credits - cost);
  expect(after.cardInstances[guard]!.rezzed).toBe(true);
  expect(after.pendingChoice).toBeUndefined();
  assertReplay(f.state, after);
});
