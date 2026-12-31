import { withApproachedInstallations } from "../../test-fixtures/recorded-approach-window.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import type { ExposeInformationState } from "../../runner/expose-information/expose-information-types";
import { visibleCard } from "../../semantic-ai-runtime-cutover.test-support";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";

const checkpoints = {
  88: "cp-meta-736-r3-g24-d088.json",
  171: "cp-meta-736-r1-g37-d171.json",
  173: "cp-meta-736-r2-g16-d173.json",
  174: "cp-meta-736-g37-control-d174.json",
} as const;

function loadCheckpoint(decision: keyof typeof checkpoints = 171): {
  input: AiDecisionInputWithDeckCapabilities;
  portfolio: ResidentPlanPortfolio;
} {
  const fixture = withApproachedInstallations(JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/${checkpoints[decision]}`,
        import.meta.url,
      ),
      "utf8",
    ),
  ));
  assertReplayFacts(fixture.validation);
  return {
    input: { ...fixture.input, ...buildAiDecisionInputDto(fixture.input) },
    portfolio: fixture.runtime.residentPlanPortfolio,
  };
}

type Position = ReturnType<typeof loadCheckpoint>;

function runFamily({ input, portfolio }: Position) {
  const run = input.playerView.run!;
  const root = portfolio.instances.find(
    (p) => p.instanceId === portfolio.rootForegroundInstanceId,
  )!;
  expect(root).toMatchObject({
    moduleId: "runner.pressure_central",
    target: { kind: "server", id: run.attackedServerId },
  });
  const windows = portfolio.instances.filter(
    (p) =>
      p.moduleId === "runner.convert_run_window" &&
      p.target?.kind === "window" &&
      p.target.id === "run:" + run.runId &&
      p.parentInstanceId === root.instanceId,
  );
  expect(windows).toHaveLength(1);
  return { root, window: windows[0]!, run };
}

function expectApproach(
  position: Position,
  serverId: "hq" | "rd",
  iceIndex: number,
  mode: "decline" | "expose",
) {
  const { input, portfolio } = position;
  const { root, window, run } = runFamily(position);
  const { stateVersion } = input.playerView;
  expect(run).toMatchObject({
    attackedServerId: serverId,
    position: { kind: "ice", serverId, iceIndex },
  });
  const sources = input.playerView.own.rig!.filter(
    (c) => c.definitionId === 277,
  );
  expect(sources).toHaveLength(1);
  const cardId = sources[0]!.instanceId;
  // The view masks unrezzed ICE. Both legal modes must bind the same approach target.
  const offers = input.legalActions.filter(
    (a) => a.source === cardId && a.payload?.approachIceExposeDecision,
  );
  expect(offers).toHaveLength(2);
  const expose = offers.find(
    (a) => a.payload?.approachIceExposeDecision === "expose",
  )!;
  const decline = offers.find(
    (a) => a.payload?.approachIceExposeDecision === "decline",
  )!;
  const iceId = expose.payload!.iceId;
  expect(iceId).toEqual(expect.any(String));
  for (const offer of [expose, decline])
    expect(offer).toMatchObject({
      type: "trigger_ability",
      costs: [],
      expiresAtStateVersion: stateVersion,
      payload: { cardId, iceId },
    });
  const previous = portfolio.instances.find(
    (p) => p.instanceId === portfolio.executorInstanceId,
  )!;
  if (previous.moduleId === "runner.expose_information") {
    const prior = (previous.moduleState as ExposeInformationState).signal;
    expect(prior).toMatchObject({
      sourceCardInstanceId: cardId,
      serverId,
      runId: run.runId,
      phase: "decline_known_ice",
      targetIceInstanceId: expect.any(String),
      selectedActionId:
        portfolio.turnPlanExecutionLease!.currentBinding.actionId,
    });
    expect(iceId).not.toBe(prior.targetIceInstanceId);
  }
  restoreResidentPlanPortfolioMemorySnapshot(input, portfolio);
  const selected = chooseAiAction(input);
  const current = expectCurrentPlanBinding(input, selected, {
    root: "runner.pressure_central",
    target: { kind: "server", id: serverId },
    executor: "runner.expose_information",
  });
  expect(current.action.actionId).toBe(
    mode === "expose" ? expose.actionId : decline.actionId,
  );
  expect(current.root.instanceId).toBe(root.instanceId);
  expect(current.executor).toMatchObject({
    parentInstanceId: window.instanceId,
    target: { kind: "card", id: iceId },
    moduleState: {
      signal: {
        kind: "run_window",
        sourceCardInstanceId: cardId,
        targetIceInstanceId: iceId,
        runId: run.runId,
        serverId,
        phase: mode === "expose" ? "expose_unknown_ice" : "decline_known_ice",
        selectedActionId: current.action.actionId,
      },
    },
  });
  expect(current.plan).toMatchObject({
    selectedStep: { parentInstanceId: window.instanceId },
    executionOrigin: { rootPlanInstanceId: root.instanceId, stateVersion },
  });
}

describe("SP-469: a later approach window after a declined exposure", () => {
  beforeEach(resetResidentPlanPortfolioMemory);

  it("binds the private success intervention to its public installation at the same fort", () => {
    const position = loadCheckpoint(173);
    const { input, portfolio } = position;
    const hq = input.playerView.servers.find(s => s.id === "hq")!;
    hq.root.push(visibleCard("reserve", "corp", "upgrade", { definitionId: 1229, rezzed: true }));
    const ice = hq.ice[0]!;
    ice.rezzed = false;
    ice.faceup = false;
    input.playerView.run!.position = {kind: "ice", serverId: "hq", iceIndex: 0};
    for (const action of input.legalActions) {
      action.payload!.iceId = ice.instanceId;
      action.payload!.approachedIceInstallation = ice.instanceId;
    }
    const before = portfolio.stateVersion;
    portfolio.turnPlanExecutionLease!.currentBinding.stateVersion = before;
    input.playerView.stateVersion = before + 2;
    for (const action of input.legalActions) {
      action.expiresAtStateVersion = input.playerView.stateVersion;
    }
    const base = {
      ...input.eventTail.at(-1)!,
      stateVersionBefore: before + 1,
      stateVersionAfter: before + 2,
    };
    const receipt = { serverId: "hq", sourceDefinitionId: 1229, redactedKind: "hidden_zone" } as const;
    input.eventTail = [
      { ...base, eventId: base.eventId - 1, stateVersionBefore: before, stateVersionAfter: before + 1,
        type: "continue_run", visibilityClass: "hidden_info_barrier",
        publicPayload: { ...receipt, actor: "runner", actionType: "continue_run", result: "continued",
          hiddenZoneAction: "p3_54_delayed_success_intervention_choice" } },
      { ...base, type: "resolve_choice", visibilityClass: "hidden_info_barrier",
        publicPayload: { ...receipt, actor: "corp", actionType: "resolve_choice",
          hiddenZoneAction: "successful_run_install_approach" } },
    ];
    input.playerView.publicEvents = input.eventTail;
    for (const fault of ["source", "gap", "server", "installation"]) {
      const bad = structuredClone(position);
      const tail = bad.input.eventTail;
      if (fault === "source") tail[1]!.publicPayload.sourceDefinitionId = 1233;
      if (fault === "server") tail[1]!.publicPayload.serverId = "rd";
      if (fault === "gap") tail.shift();
      if (fault === "installation") bad.input.legalActions[0]!.payload!.approachedIceInstallation = "other";
      restoreResidentPlanPortfolioMemorySnapshot(bad.input, bad.portfolio);
      expect(() => chooseAiAction(bad.input)).toThrow(/window_origin_missing/);
    }
    expectApproach(position, "hq", 0, "decline");
  });

  it("hands the later target to the same live run parent", () => {
    const { input, portfolio } = loadCheckpoint();
    const { window } = runFamily({ input, portfolio });
    const passed = input.playerView.servers.find((s) => s.id === "rd")!.ice[2]!;
    const previous = portfolio.instances.find(
      (p) => p.instanceId === portfolio.executorInstanceId,
    )!;
    expect(previous).toMatchObject({
      moduleId: "runner.expose_information",
      parentInstanceId: window.instanceId,
      moduleState: { signal: { targetIceInstanceId: passed.instanceId } },
    });
    expect(input.eventTail.slice(-4)).toMatchObject([
      {
        type: "trigger_ability",
        publicPayload: { hiddenZoneAction: "approach_ice_expose_decline" },
      },
      { type: "rez_ice" },
      { type: "continue_run", publicPayload: { encounterContinue: true } },
      { type: "continue_run" },
    ]);
    expect(portfolio.turnPlanExecutionLease).toMatchObject({
      actionType: "trigger_ability",
      currentBinding: { stateVersion: input.playerView.stateVersion - 4 },
    });
    expectApproach({ input, portfolio }, "rd", 1, "decline");
  });

  it("reaches the third ICE after the Engine reports a targetless Corp rez decline", () => {
    const { input, portfolio } = loadCheckpoint(174);
    const declined = input.eventTail.at(-2);
    expect(declined?.type).toBe("decline_rez");
    expect(declined?.publicPayload.serverId).toBeUndefined();
    expectApproach({ input, portfolio }, "rd", 0, "expose");
  });

  it("rejects a Corp rez decline explicitly attached to another server", () => {
    const { input, portfolio } = loadCheckpoint(174);
    const declined = input.eventTail.at(-2)!;
    declined.publicPayload.serverId = "hq";
    restoreResidentPlanPortfolioMemorySnapshot(input, portfolio);
    expect(() => chooseAiAction(input)).toThrow(/window_origin_missing/);
  });

  it.each(["lease", "run", "server", "gap", "decline", "parent"] as const)(
    "rejects a continuation with an invalid %s binding",
    (defect) => {
      const { input, portfolio } = loadCheckpoint();
      if (defect === "lease") delete portfolio.turnPlanExecutionLease;
      if (defect === "run")
        input.playerView.run!.runId = input.playerView.stateVersion + 1;
      if (defect === "server") {
        const encounter = input.eventTail.at(-2)!;
        encounter.publicPayload.serverId = "hq";
      }
      if (defect === "gap") {
        input.eventTail = input.eventTail.filter(
          (event) => event !== input.eventTail.at(-2),
        );
      }
      if (defect === "decline") {
        const earlier = input.eventTail.at(-4)!;
        earlier.publicPayload.hiddenZoneAction = "approach_ice_expose";
      }
      if (defect === "parent") {
        const windowId = runFamily({ input, portfolio }).window.instanceId;
        portfolio.instances = portfolio.instances.filter(
          (instance) => instance.instanceId !== windowId,
        );
      }
      restoreResidentPlanPortfolioMemorySnapshot(input, portfolio);
      expect(() => chooseAiAction(input)).toThrow(/window_origin_missing/);
    },
  );
});

describe("SP-469: nonterminal encounter and automatic movement", () => {
  beforeEach(resetResidentPlanPortfolioMemory);

  it("lets Smarteye expose the next ICE under the same run parent", () => {
    const { input, portfolio } = loadCheckpoint(173);
    const { stateVersion } = input.playerView;
    expect(portfolio.executorInstanceId).toBe(
      runFamily({ input, portfolio }).window.instanceId,
    );
    expect(portfolio.turnPlanExecutionLease).toMatchObject({
      actionType: "continue_run",
      currentBinding: { stateVersion: stateVersion - 2 },
    });
    expect(input.eventTail.slice(-2)).toMatchObject([
      {
        type: "continue_run",
        stateVersionBefore: stateVersion - 2,
        publicPayload: { encounterContinue: true, encounterWillEndRun: false },
      },
      {
        type: "continue_run",
        stateVersionBefore: stateVersion - 1,
        publicPayload: { actor: "runner", serverId: "hq", result: "continued" },
      },
    ]);
    expect(input.observedTurnPlanAction).toMatchObject({
      actionType: "continue_run",
      source: "game_rule",
      stateVersionBefore: stateVersion - 1,
      stateVersionAfter: stateVersion,
    });
    expectApproach({ input, portfolio }, "hq", 2, "expose");
  });

  it.each([
    "lease",
    "run",
    "server",
    "gap",
    "terminal",
    "extra encounter",
    "observation",
  ] as const)("rejects an unbound automatic movement with %s", (defect) => {
    const { input, portfolio } = loadCheckpoint(173);
    const encounter = input.eventTail.at(-2)!;
    const movement = input.eventTail.at(-1)!;
    if (defect === "lease") delete portfolio.turnPlanExecutionLease;
    if (defect === "run")
      input.playerView.run!.runId = input.playerView.stateVersion + 1;
    if (defect === "server") movement.publicPayload.serverId = "rd";
    if (defect === "gap")
      input.eventTail = input.eventTail.filter((event) => event !== movement);
    if (defect === "terminal")
      encounter.publicPayload.encounterWillEndRun = true;
    if (defect === "extra encounter")
      movement.publicPayload.encounterContinue = true;
    if (defect === "observation") delete input.observedTurnPlanAction;
    restoreResidentPlanPortfolioMemorySnapshot(input, portfolio);
    expect(() => chooseAiAction(input)).toThrow(/window_origin_missing/);
  });
});

describe("SP-469: an initial expose child directly under the pressure root", () => {
  beforeEach(resetResidentPlanPortfolioMemory);

  it("moves the next exact ICE window under the resident same-run parent", () => {
    const { input, portfolio } = loadCheckpoint(88);
    const initialChild = portfolio.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    expect(initialChild?.moduleId).toBe("runner.expose_information");
    expect(initialChild?.parentInstanceId).toBe(
      runFamily({ input, portfolio }).root.instanceId,
    );
    expectApproach({ input, portfolio }, "hq", 0, "decline");
  });

  it.each(["missing", "different run"] as const)(
    "rejects a direct-root child with a %s run parent",
    (defect) => {
      const { input, portfolio } = loadCheckpoint(88);
      if (defect === "missing") {
        const runParent = runFamily({ input, portfolio }).window.instanceId;
        portfolio.instances = portfolio.instances.filter(
          (instance) => instance.instanceId !== runParent,
        );
      } else {
        input.playerView.run!.runId = input.playerView.stateVersion + 1;
      }
      restoreResidentPlanPortfolioMemorySnapshot(input, portfolio);
      expect(() => chooseAiAction(input)).toThrow(/window_origin_missing/);
    },
  );
});
