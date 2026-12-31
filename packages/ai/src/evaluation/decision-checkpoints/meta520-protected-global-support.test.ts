import { moveCard } from "../../../../engine/src/game/state/move-card";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta520-g3d213.json";
import nativeState from "./fixtures/meta520-g3d213-state.json";
import { afterEach, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import { projectRootRezCostAfterInstall } from "../../../../engine/src/game/payment/root-support-post-install-rez-quote";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { corpGlobalIceSupportAssetInstallSignal } from "../../corp/defense/defense-install-discovery";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

const source = "c39p";
function fixture() {
  const state = structuredClone(nativeState) as unknown as GameState;
  const cp = structuredClone(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  const input = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: cp.input.ownDeckSnapshot!,
    difficulty: cp.input.difficulty,
    eventTail: cp.input.eventTail,
  });
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      input.playerView.own.gripOrHq.map((c) => [c.instanceId, c.definitionId!]),
    ),
  });
  const action = input.legalActions.find(
    (a) =>
      a.source === source &&
      a.type === "install_card" &&
      a.payload?.serverId === "r1",
  )!;
  const candidate = candidates.find((c) => c.actionId === action.actionId)!;
  return { cp, state, input, candidates, candidate, action };
}
afterEach(resetResidentPlanPortfolioMemory);
it("quotes protected placement but keeps the native scoring slot free, rezzes global support separately and retains all four funded ICE", () => {
  const { cp, state, input, action } = fixture();
  expect(Object.values(checkpoint.validation)).toEqual(Array(9).fill(true));
  expect(hashGameState(state)).toBe(checkpoint.stateHash);
  expect(action.payload).toMatchObject({
    postInstallRezQuoteComplete: true,
    postInstallRezQuoteCardId: source,
    postInstallRezQuoteTargetServerId: "r1",
    postInstallRezQuoteProjectedServerId: "r1",
    postInstallRezQuoteExpiresAtStateVersion: state.stateVersion,
    postInstallRezQuoteFinalCredits: 1,
  });
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  verifySupport(state, input, "new_remote");
  expect(hashGameState(state)).toBe(checkpoint.stateHash);
});

function verifySupport(
  state: GameState,
  input: ReturnType<typeof buildAiDecisionInput>,
  expectedTarget: "new_remote" | "r2",
) {
  const chosen = chooseAiAction(input);
  const selectedAction = input.legalActions.find(
    (a) => a.actionId === chosen.actionId,
  )!;
  expect(selectedAction).toMatchObject({
    type: "install_card",
    source,
    payload: { serverId: expectedTarget, postInstallRezQuoteFinalCredits: 1 },
  });
  expect(chosen.decisionDebug?.planFirstDecision?.selectedStep?.stepId)
    .toMatch(/:allocate$/);
  expect(chosen.fallbackUsed).toBe(false);
  expect(
    chosen.decisionDebug?.planFirstDecision?.portfolio.find(
      (instance) => instance.instanceId === chosen.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    )?.moduleId,
  ).toBe("corp.defend_servers");
  expect(chosen.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: selectedAction.actionId,
    stateVersion: state.stateVersion,
  });
  if (!chosen.actionId) throw Error("native_install_action_missing");
  let result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: chosen.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error("native_install_rejected");
  const installed = result.state;
  const nextInput = buildAiDecisionInput(installed, "corp", {
    ownDeckSnapshot: input.ownDeckSnapshot!,
    difficulty: input.difficulty,
  });
  const rez = chooseAiAction(nextInput);
  const selected = nextInput.legalActions.find(
    (a) => a.actionId === rez.actionId,
  )!;
  expect(rez.fallbackUsed).toBe(false);
  if (expectedTarget === "r2") {
    // On the last click Oldboy can wait for an approach. Exercise the
    // immediate rez separately as a controlled funding check below.
    expect(selected.type).toBe("end_turn");
    expect(installed.corp.clicks).toBe(0);
    expect(installed.cardInstances[source]!.rezzed).toBe(false);
  } else {
    expect(selected).toMatchObject({ type: "rez_card", source });
    expect(
      rez.decisionDebug?.planFirstDecision?.portfolio.find(
        (instance) =>
          instance.instanceId ===
          rez.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
      )?.moduleId,
    ).toBe("corp.defend_servers");
  }
  const immediate = nextInput.legalActions.find(
    (a) => a.type === "rez_card" && a.source === source,
  )!;
  result = applyAction(installed, {
    matchId: state.matchId,
    side: "corp",
    actionId: immediate.actionId,
    clientKnownStateVersion: installed.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error("native_rez_rejected");
  expect(result.state.corp.credits).toBe(11);
  expect(result.state.corp.clicks).toBe(state.corp.clicks - 1);
  const fort = getPlayerView(result.state, "corp").servers.find(
    (s) => s.id === "r1",
  )!;
  expect(fort.ice).toHaveLength(4);
  expect(
    getPlayerView(result.state, "corp")
      .servers.flatMap((s) => s.root)
      .find((c) => c.instanceId === source)?.rezzed,
  ).toBe(true);
  expect(
    fort.ice.reduce((n, c) => {
      const quote = c.effectiveRezCostQuote;
      if (!quote?.complete) throw Error("native_ice_rez_quote_incomplete");
      return n + quote.finalCredits;
    }, 0),
  ).toBe(11);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.errors).toEqual([]);
  expect(hashGameState(replay.state)).toBe(hashGameState(result.state));
  return result.state;
}
it.each([
  "missing",
  "stale",
  "source",
  "target",
  "projected",
  "additional",
  "unfunded",
  "no_funded_local_ice",
  "occupied",
] as const)(
  "rejects an unbound or unsupported protected placement: %s",
  (variant) => {
    const { input, action, candidate, candidates } = fixture();
    const p = action.payload!;
    if (variant === "missing") delete p.postInstallRezQuoteComplete;
    if (variant === "stale")
      p.postInstallRezQuoteExpiresAtStateVersion =
        input.playerView.stateVersion - 1;
    if (variant === "source") p.postInstallRezQuoteCardId = "another_source";
    if (variant === "target")
      p.postInstallRezQuoteTargetServerId = "new_remote";
    if (variant === "projected")
      p.postInstallRezQuoteProjectedServerId = "r999";
    if (variant === "additional")
      p.postInstallRezQuoteMandatoryAgendaPointCost = 1;
    if (variant === "unfunded") input.playerView.own.credits = 0;
    const fort = input.playerView.servers.find((s) => s.id === "r1")!;
    if (variant === "no_funded_local_ice")
      for (const ice of fort.ice) {
        ice.rezzed = false;
        delete ice.effectiveRezCostQuote;
      }
    if (variant === "occupied")
      fort.root = [
        input.playerView.own.gripOrHq.find((c) => c.type === "agenda")!,
      ];
    expect(
      corpGlobalIceSupportAssetInstallSignal(input, candidate, [], candidates),
    ).toBeUndefined();
  },
);
it("reuses a bare remote at equal cost but retains the new route when reuse costs more", () => {
  const { input, candidates, candidate, action } = fixture();
  input.playerView.servers.find((s) => s.id === "r1")!.ice = [];
  const fresh = candidates.find(
    (c) =>
      input.legalActions.find((a) => a.actionId === c.actionId)?.source ===
        source &&
      input.legalActions.find((a) => a.actionId === c.actionId)?.payload
        ?.serverId === "new_remote",
  )!;
  const placement = (site: typeof candidate) =>
    corpGlobalIceSupportAssetInstallSignal(input, site, [], candidates);
  expect(placement(candidate)).toMatchObject({ serverId: "r1" });
  expect(placement(fresh)).toBeUndefined();
  const agenda = input.playerView.own.gripOrHq.find(
    (c) => c.type === "agenda",
  )!;
  expect(
    corpGlobalIceSupportAssetInstallSignal(
      input,
      candidate,
      [
        {
          projectId: "deadline",
          agendaInstanceId: agenda.instanceId,
          agendaPoints: agenda.agendaPoints!,
          serverId: "r1",
          phase: "install_agenda",
          routeAssessment: "corp_last_click_score_install_deferred",
          sameTurnCloseout: false,
          terminalScore: false,
          feasible: false,
          deadlinePressure: true,
          evidenceCode: "deadline",
        },
      ],
      candidates,
    ),
  ).toBeUndefined();
  action.payload!.postInstallRezQuoteFinalCredits = 2;
  expect(placement(fresh)).toMatchObject({ serverId: "new_remote" });
});
it("reuses an open upgrade fort for global support while preserving the scoring fort", () => {
  const { state, input } = fixture();
  // Last click, five cards in HQ, no overflow. A deferred agenda can use
  // either fort, but only the first one has a prepared ICE position.
  const duplicate = state.corp.hq.find(
    (id) => id !== source && state.cardInstances[id]?.definitionId === 529,
  )!;
  moveCard(
    state,
    duplicate,
    { side: "corp", zone: "rd" },
    { faceup: false, rezzed: false },
  );
  state.corp.clicks = 1;
  const upgrade = state.corp.rd.find(
    (id) => state.cardInstances[id]?.definitionId === 578,
  )!;
  state.corp.rd = state.corp.rd.filter((id) => id !== upgrade);
  state.cardInstances[upgrade]!.zone = {
    side: "corp",
    zone: "serverRoot",
    serverId: "r2",
  };
  state.corp.servers.push({
    id: "r2",
    label: "Remote 2",
    kind: "remote",
    ice: [],
    root: [upgrade],
  });
  const current = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: input.ownDeckSnapshot!,
    difficulty: input.difficulty,
  });
  expect(current.legalActions).toContainEqual(
    expect.objectContaining({
      type: "install_card",
      source,
      payload: expect.objectContaining({
        serverId: "new_remote",
        postInstallRezQuoteFinalCredits: 1,
      }),
    }),
  );
  const rezzed = verifySupport(state, current, "r2");
  expect(rezzed.corp.servers.find((s) => s.id === "r2")?.root).toEqual(
    expect.arrayContaining([upgrade, source]),
  );
  expect(rezzed.corp.servers.find((s) => s.id === "r1")?.root).toEqual([]);
});
it("fails closed at the producer for existing central, missing and occupied asset slots", () => {
  const { state } = fixture();
  expect(
    projectRootRezCostAfterInstall(state, source, "hq"),
  ).toMatchObject({ complete: false });
  expect(
    projectRootRezCostAfterInstall(state, source, "r999"),
  ).toMatchObject({ complete: false });
  state.corp.servers.find((s) => s.id === "r1")!.root.push(source);
  expect(
    projectRootRezCostAfterInstall(state, source, "r1"),
  ).toMatchObject({ complete: false });
});
