import { applyAction } from "@netgrid/engine";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import {
  corpFundedCentralProtectionReserve,
  corpServerProtectionClaims,
} from "../../corp/defense/corp-server-protection-reserve";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);
function checkpoint() {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-493-r1-g24-d96.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
}
function decide(cp: ReturnType<typeof checkpoint>) {
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    cp.input,
    cp.input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const before = JSON.stringify([cp.input.playerView, cp.input.legalActions]),
    decision = chooseAiAction(cp.input);
  expect(decision.fallbackUsed).toBe(false);
  expect(
    cp.input.legalActions.some((a) => a.actionId === decision.actionId),
  ).toBe(true);
  expect(
    JSON.stringify([cp.input.playerView, cp.input.legalActions]) === before,
  ).toBe(true);
  return decision;
}
function currentFixedEtrControl(credits: number, rezzed: boolean) {
  const cp = checkpoint();
  const { input, state } = corpVisibleBoardCompanion(cp.input, {
    missingVisibility: "standard_installation",
    modify: (state) => {
      state.corp.credits = credits;
      // Isolate the equal one-point Score stake from HQ overflow and a separate
      // higher-point agenda. The old Sleeper offer lacked a current source quote.
      for (const id of ["c3h2", "c2nh", "c2z9"]) {
        state.corp.hq = state.corp.hq.filter((card) => card !== id);
        state.corp.rd.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
      const source = state.corp.rd.find(
        (id) => state.cardInstances[id]!.definitionId === 457,
      );
      if (!source)
        throw new Error(
          "Current fixed ETR control requires its declared Fire Wall.",
        );
      state.corp.rd = state.corp.rd.filter((id) => id !== source);
      state.corp.hq.push(source);
      state.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
      for (const id of state.corp.servers.find((server) => server.id === "r1")!
        .ice) {
        state.cardInstances[id]!.rezzed = true;
        state.cardInstances[id]!.faceup = true;
      }
      const hq = state.corp.servers.find((server) => server.id === "hq")!;
      const triggerman = hq.ice.find(
        (id) => state.cardInstances[id]!.definitionId === 485,
      )!;
      state.cardInstances[triggerman]!.rezzed = rezzed;
      state.cardInstances[triggerman]!.faceup = rezzed;
    },
  });
  cp.input = input;
  const install = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.payload?.serverId === "r1" &&
      input.playerView.own.gripOrHq.find(
        (card) => card.instanceId === action.source,
      )?.definitionId === 457,
  )!;
  if (!install) throw new Error("Missing actual Fire Wall installation.");
  const sibling = input.legalActions.find(
    (action) =>
      action.source === install.source &&
      action.payload?.placement === "ice" &&
      action.payload.serverId === "new_remote",
  );
  expect(sibling).toBeDefined();
  return { cp, install, state };
}

function applyDecision(
  state: ReturnType<typeof currentFixedEtrControl>["state"],
  decision: ReturnType<typeof decide>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.corp.servers.map((s) => s.id)).toEqual(
    state.corp.servers.map((s) => s.id),
  );
  return result.state.corp;
}

it.each([6, 7])(
  "does not turn reserve-policy allowance into an unquoted Score installation at %i credits",
  (credits) => {
    const { cp, install, state } = currentFixedEtrControl(credits, false);
    const triggerman = cp.input.playerView.servers
      .find((s) => s.id === "hq")!
      .ice.find((c) => c.definitionId === 485)!;
    expect(triggerman.rezzed).toBe(false);
    const quote = triggerman.effectiveRezCostQuote;
    if (quote?.complete !== true)
      throw Error("current_complete_native_rez_quote_required");
    expect(quote.finalCredits).toBe(7);
    const decision = decide(cp),
      plan = decision.decisionDebug!.planFirstDecision!;
    // Reserve policy permits this stake comparison, but cannot create a
    // missing higher-cash source-rez frame for the independent Score expenses.
    expect(corpServerProtectionClaims(cp.input).claims).toContainEqual(
      expect.objectContaining({
        serverId: "hq",
        credits: 7,
      }),
    );
    expect(
      corpServerProtectionClaims(cp.input).claims.find(
        (claim) => claim.serverId === "hq",
      )!.expectedPoints,
    ).toBeLessThanOrEqual(1);
    expect(corpFundedCentralProtectionReserve(cp.input, undefined, 1)).toBe(0);
    expect(decision.actionId).not.toBe(install.actionId);
    expect(plan.selectedPlan?.moduleId).toBe("corp.economy");
    const selected = cp.input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(selected).toMatchObject({
      type: "gain_credit",
      payload: { gainCreditsAmount: 1 },
    });
    const after = applyDecision(state, decision);
    expect(after.credits).toBe(
      credits + Number(selected.payload?.gainCreditsAmount),
    );
    expect(after.hq).toContain(install.source);
    const installCredits = install.costs.reduce(
      (n, c) => n + (c.credits ?? 0),
      0,
    );
    expect(installCredits).toBe(1);
    const sourceQuote = JSON.parse(
      String(install.payload?.postInstallSourceRezBranchesQuoteJson),
    );
    expect(sourceQuote).toMatchObject({
      complete: true,
      expiresAtStateVersion: cp.input.playerView.stateVersion,
    });
    expect(sourceQuote.branches[0].funding).toMatchObject({
      availableCreditsAfterInstall: credits - installCredits,
      creditsAfterSourceRez:
        credits - installCredits - sourceQuote.branches[0].sourceRez.credits,
    });
    expect(
      cp.input.playerView.own.clicks -
        selected.costs.reduce((n, c) => n + (c.clicks ?? 0), 0),
    ).toBe(1);
  },
);
it.each([
  [8, false, "corp.score_agenda"],
  [6, true, "corp.establish_scoring_remote"],
] as const)(
  "retains exact Score-to-Defense delegation with %i credits and rezzed=%s",
  (credits, rezzed, parentOwner) => {
    const { cp, install, state } = currentFixedEtrControl(credits, rezzed);
    const decision = decide(cp),
      plan = decision.decisionDebug!.planFirstDecision!;
    expect(decision.actionId).toBe(install.actionId);
    expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(
      plan.portfolio.find(
        (instance) => instance.instanceId === plan.rootPlanInstanceId,
      )?.moduleId,
    ).toBe(parentOwner);
    expect(plan.selectedPlan?.parentInstanceId).toBe(plan.rootPlanInstanceId);
    expect(plan.selectedStep?.parentInstanceId).toBe(plan.rootPlanInstanceId);
    expect(plan.route).toMatchObject({
      actionId: install.actionId,
      stateVersion: cp.input.playerView.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    expect(decision.reasonCode).toBe("plan_first.corp.defend_servers");
    const after = applyDecision(state, decision);
    expect(after.hq).not.toContain(install.source);
    expect(after.servers.find((s) => s.id === "r1")!.ice).toContain(
      install.source,
    );
    expect(after.credits).toBe(
      credits -
        install.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    );
  },
);

it("keeps the original exact one-point reserve comparison independently of its unquoted install offer", () => {
  const cp = checkpoint();
  expect(corpServerProtectionClaims(cp.input).claims).toContainEqual(
    expect.objectContaining({ serverId: "hq", credits: 7, expectedPoints: 1 }),
  );
  expect(corpFundedCentralProtectionReserve(cp.input, undefined, 1)).toBe(0);
});
