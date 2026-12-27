import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import {
  readCorpPublicOffServerAccessThreat,
  corpCurrentRunAccessServerId,
} from "../../corp/defense/corp-central-defense-facts-adapter";
import { allocateCorpCentralDefenseFromAiFacts } from "../../corp/defense/corp-central-defense-facts-adapter";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { corpGlobalDefenseInstallRouteAssessment } from "../../corp/defense/corp-defense-domain-signals";
import { CORP_DEFENSE_DOMAIN_SIGNAL_FACTS } from "../../corp/defense/defense-discovery-support";

function load(key: string) {
  return readCompactReplay(
    new URL(
      "./fixtures/meta-ten-repairs/508-" + key + ".json",
      import.meta.url,
    ),
  );
}
function loadRecord(key: string) {
  return JSON.parse(
    readFileSync(
      new URL(`./fixtures/meta-ten-repairs/508-${key}.json`, import.meta.url),
      "utf8",
    ),
  );
}
function decide(
  cp: ReturnType<typeof load>,
  expectedOwner = "corp.defend_servers",
) {
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const result = chooseAiAction(input),
    pf = result.decisionDebug!.planFirstDecision!;
  expect(result.fallbackUsed).toBe(false);
  expect(result.timeoutUsed).toBe(false);
  expect(pf.selectedPlan?.moduleId).toBe(expectedOwner);
  expect(pf.route).toMatchObject({
    actionId: result.actionId,
    stateVersion: cp.stateVersion,
    planInstanceId: pf.selectedStep!.planInstanceId,
    stepId: pf.selectedStep!.stepId,
  });
  expect(
    input.legalActions.find(
      (a: { actionId: string }) => a.actionId === result.actionId,
    )?.expiresAtStateVersion,
  ).toBe(cp.stateVersion);
  return result;
}
afterEach(resetResidentPlanPortfolioMemory);
it.each([
  ["g1d9", "rd", "decline_rez"],
  ["g4d81", "hq", "rez_ice"],
] as const)(
  "keeps current native future-effect ownership for %s",
  (key, server, type) => {
    const cp = load(key),
      { playerView: view, legalActions } = cp.input;
    const ice = view.servers
      .find((s) => s.id === server)!
      .ice.find((c) => c.definitionId === 489)!;
    expect(view.run).toMatchObject({
      attackedServerId: server,
      phase: "approach_ice",
    });
    const offer = legalActions.find(
      (a) => a.type === "rez_ice" && a.source === ice.instanceId,
    );
    expect(offer?.costs).toEqual([{ credits: 2 }]);
    const decision = decide(cp);
    const selected = legalActions.find((a) => a.actionId === decision.actionId);
    expect(selected?.type).toBe(type);
    if (type === "rez_ice") expect(selected).toBe(offer);
    else expect(selected?.costs).toEqual([]);
  },
);
it("uses the public actual HQ access destination on the physical Archives path and stops the native terminal access", () => {
  const cp = load("g29d316");
  let state = loadRecord("g29d316-engine") as GameState;
  expect(hashGameState(state)).toBe(cp.stateHash);
  // Current public-rig companion of the old state. Current run depth and all
  // exact post-rez/source quotes come from the Engine, including the override.
  for (const id of [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ])
    state.cardInstances[id]!.faceup = true;
  cp.input.playerView = getPlayerView(state, "corp");
  cp.input.legalActions = getLegalActions(state, "corp");
  const original = structuredClone(cp);
  delete original.input.playerView.run!.accessServerOverride;
  delete original.input.playerView.corpCurrentCentralAccessQuote;
  const declined = decide(original);
  expect(
    original.input.legalActions.find((a) => a.actionId === declined.actionId)
      ?.type,
  ).toBe("decline_rez");
  const decision = decide(cp);
  const ice = cp.input.playerView.servers
    .find((s) => s.id === "archives")!
    .ice.find((c) => c.definitionId === 464)!;
  expect(
    cp.input.legalActions.find((a) => a.actionId === decision.actionId),
  ).toMatchObject({
    type: "rez_ice",
    source: ice.instanceId,
    costs: [{ credits: 4 }],
  });
  const before = getPlayerView(state, "runner").own.agendaPoints;
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(state, side);
    expect(view.run).toMatchObject({
      attackedServerId: "archives",
      accessServerOverride: "hq",
    });
    expect(view.opponent).not.toHaveProperty("gripOrHq");
    expect(
      buildAiDecisionInputDto({
        ...cp.input,
        side,
        playerView: view,
        legalActions: getLegalActions(state, side),
      }).playerView.run?.accessServerOverride,
    ).toBe("hq");
  }
  for (let i = 0; i < 8 && state.run; i++) {
    const actions = getLegalActions(state, state.activeSide);
    const action =
      i === 0
        ? actions.find((a) => a.actionId === decision.actionId)
        : (actions.find((a) => a.type === "pump_breaker") ??
          actions.find((a) => a.type === "continue_run"));
    expect(action).toBeDefined();
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: state.activeSide,
      actionId: action!.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw new Error("actual Engine control rejected");
    state = applied.state;
  }
  expect(state.run).toBeUndefined();
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(before);
});
it("binds possible off-server paths to real current own agenda exposure, without predicting a next target", () => {
  const positive = load("g4d192").input,
    negative = load("g5d172").input;
  expect(readCorpPublicOffServerAccessThreat(positive, "archives")).toMatchObject({
    threat: "terminal",
    accessServerIds: ["hq"],
  });
  const action = positive.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.payload?.serverId === "archives" &&
      positive.playerView.own.gripOrHq.some(
        (c: { instanceId: string; definitionId?: number }) =>
          c.instanceId === a.source && c.definitionId === 462,
      ),
  );
  if (!action) throw Error("No Archives installation offered");
  const candidate = buildActionSemanticCandidates({
    legalActions: [action],
    observerSide: "corp",
    stateVersion: positive.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: {
      [action.source]: 462,
    },
  })[0]!;
  const assess = (input: typeof positive) =>
    corpGlobalDefenseInstallRouteAssessment(
      input,
      candidate,
      "archives",
      allocateCorpCentralDefenseFromAiFacts({ input }),
      CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
    );
  expect(assess(positive)).toMatchObject({
    // This is now an authored current position with complete installation and
    // explicitly empty public Heap evidence, rather than the old raw capture.
    knowledge: "known",
    projection: {
      knowledge: "known",
      actionId: action.actionId,
      sourceCardInstanceId: action.source,
      targetServerId: "archives",
    },
    disposition: expect.stringMatching(/^(productive|funding_only)$/),
  });
  const noPath = structuredClone(positive);
  noPath.playerView.opponent.rig = [];
  expect(assess(noPath)).toMatchObject({
    knowledge: "known",
    disposition: "effect_missing",
    evidenceCode: "corp_archives_ice_install_has_no_visible_agenda_pressure",
  });
  expect(readCorpPublicOffServerAccessThreat(negative, "archives")).toMatchObject({
    threat: "none",
    accessServerIds: ["hq"],
  });
  expect(readCorpPublicOffServerAccessThreat(positive, "hq")).toMatchObject({
    threat: "none",
    accessServerIds: [],
  });
  const missing = structuredClone(positive);
  delete missing.playerView.corpCentralAccessQuotes;
  expect(
    readCorpPublicOffServerAccessThreat(missing, "archives"),
  ).toBeUndefined();
  const stale = structuredClone(positive);
  stale.playerView.corpCentralAccessQuotes![0]!.stateVersion--;
  expect(
    readCorpPublicOffServerAccessThreat(stale, "archives"),
  ).toBeUndefined();
  const inventory = structuredClone(positive);
  delete inventory.ownDeckSnapshot;
  expect(
    readCorpPublicOffServerAccessThreat(inventory, "archives"),
  ).toBeUndefined();
  const absent = structuredClone(positive);
  absent.playerView.opponent.rig = [];
  expect(readCorpPublicOffServerAccessThreat(absent, "archives")).toMatchObject({
    threat: "none",
    accessServerIds: [],
  });
  const hidden = structuredClone(positive);
  hidden.playerView.opponent.rig!.forEach(
    (card: { known: boolean }) => (card.known = false),
  );
  expect(readCorpPublicOffServerAccessThreat(hidden, "archives")).toMatchObject({
    threat: "none",
    accessServerIds: [],
  });
  // The current authored fixture has a complete, explicitly empty Heap.
  // Deliberately declare an unmatched physical discard count for the negative.
  expect(negative.playerView.opponent.discardCount).toBe(
    negative.playerView.opponent.discardCards!.length,
  );
  const incompleteHeap = structuredClone(negative);
  incompleteHeap.playerView.opponent.discardCount++;
  expect(() => decide({ ...load("g5d172"), input: incompleteHeap })).toThrow(
    "corp_public_heap_preparation:incomplete_public_heap",
  );
  // A separate, explicitly action-constrained companion has no recovery +
  // install prefix before the reserved run. Its current exposure stays exact.
  const noRecoveryPrefix = structuredClone(negative);
  noRecoveryPrefix.playerView.runnerNextTurnCreditClicks = 1;
  const control = decide({ ...load("g5d172"), input: noRecoveryPrefix });
  expect(
    noRecoveryPrefix.legalActions.find(
      (a: { actionId: string }) => a.actionId === control.actionId,
    ),
  ).not.toMatchObject({
    type: "install_card",
    payload: { serverId: "archives" },
  });
});
it("uses the current breach destination and validates the public DTO destination fail-closed", () => {
  const cp = load("g29d316"),
    input = cp.input;
  expect(corpCurrentRunAccessServerId(input)).toBe("hq");
  input.playerView.run!.breach = {
    breachId: "b",
    serverId: "rd",
    currentIndex: 0,
    remainingCount: 1,
    completed: false,
  };
  expect(corpCurrentRunAccessServerId(input)).toBe("rd");
  // @ts-expect-error Verify rejection of a destination outside the server ID domain.
  input.playerView.run!.accessServerOverride = "nonexistent";
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "Invalid Engine public run access destination.",
  );
});
