import { expectRecordedDraw } from "./recorded-draw.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
  quoteCorpPunishRoute,
} from "@netgrid/engine";
import type { AiDecisionInput, GameState } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import {
  corpScoreProjectHasCurrentProtectionRequote,
  corpFundedScoreProtectionNeed,
} from "../../corp/score/score-protection-needs";
import { corpMatureRemoteAffordableDefenseLayerCertification } from "../../corp/defense/corp-defense-layer-certification";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

function load(key: string, kind: string) {
  return JSON.parse(
    readFileSync(
      new URL(
        `./fixtures/meta-512-causes/${key}-${kind}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
}
function source(key: string, alter?: (state: GameState) => void) {
  const cp = load(key, "native");
  expect(Object.values(cp.validation)).toEqual(Array(9).fill(true));
  const state = load(key, "engine-state") as GameState;
  expect(hashGameState(state)).toBe(cp.stateHash);
  alter?.(state);
  const current = buildAiDecisionInput(state, cp.actor, {
    ownDeckSnapshot: cp.input.ownDeckSnapshot,
    difficulty: cp.input.difficulty,
    profileId: cp.input.profileId,
    eventTail: cp.input.eventTail,
  });
  const input: AiDecisionInput = {
    ...current,
    ...buildAiDecisionInputDto(current),
  };
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    cp.input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  return { cp, state, input };
}
function decide(input: AiDecisionInput, state: GameState) {
  const decision = chooseAiAction(input, {
    quoteCorpPunishRoute: (request) => quoteCorpPunishRoute(state, request),
  });
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  if (!decision.actionId)
    throw new Error("native decision must select an action");
  const pf = decision.decisionDebug!.planFirstDecision!;
  if (pf.leafExecutorInstanceId === "rules.window_resolution") {
    expect(input.legalActions).toHaveLength(1);
    expect(decision.reasonCode).toBe("plan_first.engine_window");
    expect(pf.selectedStep!.stepId).toBe(
      `${input.playerView.timingPoint}:${state.stateVersion}`,
    );
  } else {
    expect(pf.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
      stepId: pf.selectedStep!.stepId,
      planInstanceId: pf.leafExecutorInstanceId,
    });
  }
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId)
      ?.expiresAtStateVersion,
  ).toBe(state.stateVersion);
  return {
    decision: { ...decision, actionId: decision.actionId },
    pf,
    action: input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    )!,
  };
}
function take(state: GameState, side: "runner" | "corp", actionId: string) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("exact native Engine transition rejected");
  return result.state;
}
function liveInput(state: GameState, cp: ReturnType<typeof load>) {
  return buildAiDecisionInput(state, cp.actor, {
    difficulty: cp.input.difficulty,
    profileId: cp.input.profileId,
    decisionId: `${state.matchId}:${state.stateVersion}:${cp.actor}`,
    actionNumber: state.stateVersion + 1,
    ownDeckSnapshot: cp.input.ownDeckSnapshot,
  });
}
afterEach(resetResidentPlanPortfolioMemory);

it.each([
  ["g11d190", 9, 10, 5],
  ["g15d272", 9, 22, 9],
  ["g20d302", 9, 5, 4],
  ["g22d446", 14, 7, 10],
] as const)(
  "ranks and executes the complete mixed encounter at native %s without resetting subsequent memory",
  (key, steps, credits, hand) => {
    const r = source(key);
    let state = r.state;
    for (let i = 0; i < steps; i++) {
      const input = i === 0 ? r.input : liveInput(state, r.cp);
      const { decision, pf } = decide(input, state);
      if (i < steps - 1 || input.legalActions.length > 1)
        expect(pf.selectedPlan?.moduleId).toBe("runner.convert_run_window");
      else expect(pf.leafExecutorInstanceId).toBe("rules.window_resolution");
      if (i < steps - 1) expect(decision.actionId).toContain("c1rl");
      else
        expect(
          input.legalActions.find((a) => a.actionId === decision.actionId)
            ?.type,
        ).toBe("continue_run");
      state = take(state, "runner", decision.actionId);
    }
    expect(state.run?.phase).toBe("movement");
    expect(state.runner.credits).toBe(credits);
    expect(state.runner.grip).toHaveLength(hand);
  },
);
function sixActualKrashPumps(state: GameState) {
  for (let i = 0; i < 6; i++)
    state = take(
      state,
      "runner",
      getLegalActions(state, "runner").find(
        (a) => a.type === "pump_breaker" && a.source === "c1jt",
      )!.actionId,
    );
  return state;
}
it("keeps actually cheaper already-pumped Krash", () => {
  const original = source("g11d190");
  const pumped = sixActualKrashPumps(original.state);
  const r = source("g11d190", (state) => Object.assign(state, pumped));
  expect(decide(r.input, r.state).action).toMatchObject({
    type: "break_subroutine",
    source: "c1jt",
  });
});
it("retains partial Safety mitigation when the whole encounter cannot be funded", () => {
  const original = source("g11d190");
  const pumped = sixActualKrashPumps(original.state);
  pumped.runner.credits = 4;
  const r = source("g11d190", (state) => Object.assign(state, pumped));
  expect(decide(r.input, r.state).action).toMatchObject({
    type: "break_subroutine",
    source: "c1jt",
  });
});
it("keeps the cheaper nominal full route when run-only credits fund both", () => {
  const r = source("g11d190", (state) => {
    state.run!.badPublicityCredits = 20;
  });
  expect(decide(r.input, r.state).action).toMatchObject({
    type: "pump_breaker",
    source: "c1rl",
  });
});
it("does not invent a whole mixed encounter when even Worm cannot be funded", () => {
  const r = source("g11d190", (state) => {
    state.runner.credits = 10;
  });
  expect(decide(r.input, r.state).action.type).toBe("continue_run");
});
const permanent = "cq.c2s5.c2s5";
const temporary = "cq.c2s5.hq.c2s5.c3jx";
it("values same-ICE paid rez lifetime and actually preserves it over three Engine runs", () => {
  const r = source("g18d13"),
    { decision, pf } = decide(r.input, r.state);
  expect(pf.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(decision.actionId).toBe(permanent);
  let state = take(r.state, "corp", decision.actionId);
  for (let i = 0; i < 3; i++) {
    if (i > 0) {
      const run = currentOffer(getLegalActions(state, "runner"), "start_run", "hq");
      state = take(state, "runner", run.actionId);
    }
    const advance = currentOffer(getLegalActions(state, "runner"), "continue_run");
    state = take(state, "runner", advance.actionId);
    expect(state.run).toBeUndefined();
  }
  expect(state.corp.credits).toBe(3);
  expect(state.runner.clicks).toBe(0);
});
it.each(["only-one-credit", "last-current-run"])(
  "retains the admitted temporary route at %s",
  (name) => {
    const r = source("g18d13", (state) => {
      if (name === "only-one-credit") state.corp.credits = 1;
      else state.runner.clicks = 0;
    });
    expect(decide(r.input, r.state).decision.actionId).toBe(temporary);
  },
);
it("preserves the same generic paid lifetime for the three currently funded Quandary runs in G38", () => {
  const r = source("g38d46"),
    { decision, pf } = decide(r.input, r.state);
  expect(pf.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(decision.actionId).toBe("cq.c2xa.c2xa");
  let state = take(r.state, "corp", decision.actionId);
  for (let i = 0; i < 3; i++) {
    if (i > 0) {
      const run = currentOffer(getLegalActions(state, "runner"), "start_run", "rd");
      state = take(state, "runner", run.actionId);
    }
    const advance = currentOffer(getLegalActions(state, "runner"), "continue_run");
    state = take(state, "runner", advance.actionId);
    expect(state.run).toBeUndefined();
  }
  expect(state.corp.credits).toBe(6);
  expect(state.runner.clicks).toBe(0);
});
it("retains an actually free temporary Data Wall activation at G22", () => {
  const r = source("g22d10"),
    { decision } = decide(r.input, r.state);
  expect(decision.actionId).toBe("cq.c2rz.rd.c2rz.c3jx");
  expect(take(r.state, "corp", decision.actionId).corp.credits).toBe(
    r.state.corp.credits,
  );
});
it("keeps the mature fort unproven after mandatory draw with a public stack search", () => {
  const r = source("g23d400");
  const first = decide(r.input, r.state);
  expect(first.decision.actionId).toBe("ce");
  const state = take(r.state, "corp", first.decision.actionId);
  const next = load("g23d401", "native");
  expectRecordedDraw(state, load("g23d401", "engine-state"), next.stateHash);
  const input = liveInput(state, next);
  const { decision } = decide(input, state);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const projects = portfolio.instances
    .filter((instance) => instance.moduleId === "corp.score_agenda")
    .map(
      (instance) =>
        (instance.moduleState as { signal: CorpScoreProjectSignal }).signal,
    );
  const matureProjects = projects.filter(
    (project) => project.serverId === "r1",
  );
  expect(matureProjects.length).toBeGreaterThan(0);
  expect(
    matureProjects.every(
      (project) =>
        project.protectionNeed?.baseline.knowledge === "unknown" &&
        project.protectionNeed.baseline.evidence.includes(
          "protectionUnknownReason:unsupported_runner_access_effect",
        ),
    ),
  ).toBe(true);
  take(state, "corp", decision.actionId);
});
it("revalidates the mature fort after native mandatory draw independently of the selected scoring fort", () => {
  const r = source("g23d400"),
    first = decide(r.input, r.state);
  expect(first.decision.actionId).toBe("ce");
  const state = take(r.state, "corp", first.decision.actionId),
    next = load("g23d401", "native");
  expectRecordedDraw(state, load("g23d401", "engine-state"), next.stateHash);
  RealEngineFixtureBuilder.forState(state).withRunnerCardInGrip(271);
  const input = liveInput(state, next);
  const second = decide(input, state);
  expect(second.pf.selectedPlan?.moduleId).toBe("corp.score_agenda");
  take(state, "corp", second.decision.actionId);
  const current = residentPlanPortfolioSnapshot(input)!
    .instances.filter((i) => i.moduleId === "corp.score_agenda")
    .map((i) => (i.moduleState as { signal: CorpScoreProjectSignal }).signal)
    .find(
      (p) =>
        p.serverId === "r1" &&
        p.agendaInstanceId ===
          input.legalActions.find(
            (action) => action.actionId === second.decision.actionId,
          )!.source,
    )!;
  expect(current).toBeDefined();
  expect(corpScoreProjectHasCurrentProtectionRequote(input, current)).toBe(
    false,
  );
});

it("requires the exact current mature-horizon certificate when a hard current-turn reserve cannot finish", () => {
  const { state, input } = corpVisibleBoardCompanion(
    readCompactReplay<{ input: AiDecisionInputWithDeckCapabilities }>(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-475-r2-g20-d355.json",
        import.meta.url,
      ),
    ).input,
  );
  resetResidentPlanPortfolioMemory();
  decide(input, state);
  const action = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.payload?.serverId === "r1" &&
      input.playerView.own.gripOrHq.some(
        (c) => c.instanceId === action.source && c.definitionId === 6,
      ),
  )!;
  const current = residentPlanPortfolioSnapshot(input)!
    .instances.filter((p) => p.moduleId === "corp.score_agenda")
    .map((p) => (p.moduleState as { signal: CorpScoreProjectSignal }).signal)
    .find((p) => p.serverId === "r1" && p.agendaInstanceId === action.source)!;
  expect(current).toBeDefined();
  const agenda = input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === action.source,
  )!;
  const candidate = buildActionSemanticCandidates({
    legalActions: [action],
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: {
      [agenda.instanceId]: agenda.definitionId!,
    },
  })[0]!;
  const project: CorpScoreProjectSignal = {
    ...current,
    protectionNeed: corpFundedScoreProtectionNeed(
      input,
      candidate,
      agenda,
      current.projectId,
      "r1",
      current.terminalScore,
      true,
    ),
    scoreHorizonCertification:
      corpMatureRemoteAffordableDefenseLayerCertification(
        input,
        candidate,
        "r1",
      )!,
  };
  expect(project.scoreHorizonCertification).toBeDefined();
  expect(project.protectionNeed?.baseline).toMatchObject({
    knowledge: "known",
    fundedProtection: false,
    preservesHardClickReserve: false,
  });
  expect(corpScoreProjectHasCurrentProtectionRequote(input, project)).toBe(
    true,
  );
  const stale = structuredClone(project);
  stale.scoreHorizonCertification = {
    ...stale.scoreHorizonCertification!,
    observedAtStateVersion: state.stateVersion - 1,
  };
  expect(corpScoreProjectHasCurrentProtectionRequote(input, stale)).toBe(false);
  const wrongServer = structuredClone(project);
  wrongServer.scoreHorizonCertification = {
    ...wrongServer.scoreHorizonCertification!,
    serverId: "r2",
  };
  expect(corpScoreProjectHasCurrentProtectionRequote(input, wrongServer)).toBe(
    false,
  );
  const duplicateLayer = structuredClone(project);
  duplicateLayer.scoreHorizonCertification = {
    ...duplicateLayer.scoreHorizonCertification!,
    layerInstanceIds: ["c311", "c311"],
  };
  expect(
    corpScoreProjectHasCurrentProtectionRequote(input, duplicateLayer),
  ).toBe(false);
  const exposed = structuredClone(project);
  if (exposed.protectionNeed!.baseline.knowledge !== "known")
    throw new Error("known native baseline required");
  exposed.protectionNeed = {
    ...exposed.protectionNeed!,
    baseline: {
      ...exposed.protectionNeed!.baseline,
      protection: {
        ...exposed.protectionNeed!.baseline.protection,
        runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
        protectsScore: false,
      },
    },
  };
  expect(corpScoreProjectHasCurrentProtectionRequote(input, exposed)).toBe(
    false,
  );
  const poor = structuredClone(input);
  poor.playerView.own.credits = 0;
  expect(corpScoreProjectHasCurrentProtectionRequote(poor, project)).toBe(
    false,
  );
  const agendaPayment = structuredClone(project);
  agendaPayment.scoreHorizonCertification = {
    ...agendaPayment.scoreHorizonCertification!,
    requiredAgendaPoints: input.playerView.own.agendaPoints + 1,
  };
  expect(
    corpScoreProjectHasCurrentProtectionRequote(input, agendaPayment),
  ).toBe(false);
});
