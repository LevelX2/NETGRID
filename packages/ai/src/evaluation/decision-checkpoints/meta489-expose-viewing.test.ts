import { withApproachedInstallations } from "../../test-fixtures/recorded-approach-window.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import {
  DEMO_DECKS,
  type DeckDefinition,
  type GameState,
} from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { runnerExposeInformationSignals } from "../../runner/expose-information/expose-information-signals";
import { applyPostSetupDeckOrder } from "./post-setup-deck-order.test-support";

const read = (name: string) =>
  withApproachedInstallations(
    JSON.parse(
      readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"),
    ),
  );
const root = expectedPlanId("runner.pressure_central", "central:hq");
const SMARTEYE = 277;
const BLOCKS = 75;
const runnerDeck: DeckDefinition = {
  ...DEMO_DECKS.demo_runner_001,
  id: "current-smarteye-viewing-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[242, 266, 226, SMARTEYE, 341].map((id) => ({ id, quantity: 1 })),
  ],
};
const corpDeck: DeckDefinition = {
  ...DEMO_DECKS.demo_corp_001,
  id: "current-smarteye-viewing-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[BLOCKS, 490, 502].map((id) => ({ id, quantity: 1 })),
  ],
};

function apply(state: GameState, side: "runner" | "corp", actionId: string) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function checkpoint(withCorpRunStartResponse = false) {
  // A fresh Engine prefix replaces the obsolete positive counterline whose
  // unrelated Hunt event predates the complete public expose contract.
  let state = createGameAfterSetup({
    seed: "current-smarteye-viewing",
    runnerDeck,
    corpDeck: withCorpRunStartResponse
      ? {
          ...corpDeck,
          cards: [
            ...corpDeck.cards,
            { id: 1028, quantity: 1 },
            { id: 1020, quantity: 1 },
          ],
        }
      : corpDeck,
  });
  const runnerGrip = ["c23t", "c3o9", "c1pl", "c3pf", "c3oa"];
  const gripIds = new Set(runnerGrip);
  applyPostSetupDeckOrder(state, {
    runnerGrip,
    runnerStack: [...state.runner.grip, ...state.runner.stack].filter(
      (id) => !gripIds.has(id),
    ),
    corpHq: state.corp.hq,
    corpRd: state.corp.rd,
  });
  state = apply(state, "corp", "ce");
  RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
  state = apply(state, "corp", "c9");
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(20)
    .withRunnerGripSize(5)
    .withRunnerProgramInstalled(242)
    .withRunnerProgramInstalled(266)
    .withRunnerProgramInstalled(226)
    .withRunnerProgramInstalled(SMARTEYE)
    .withRunnerCardInGrip(341)
    .withCorpCardInHq(588)
    .withCorpCardInHq(502)
    .withCorpIceOnServer("hq", BLOCKS)
    .withRezzedCorpIceOnServer("rd", 490)
    .withCorpCredits(6);
  if (withCorpRunStartResponse) {
    RealEngineFixtureBuilder.forState(state)
      .withCorpIceOnServer("r1", 1028)
      .withRezzedCorpIceOnServer("r2", 1020);
  }
  state.runner.memoryUsed = 4;
  const interfaceAction = getLegalActions(state, "runner").find(
    (a) =>
      a.type === "install_card" &&
      typeof a.payload?.cardId === "string" &&
      state.cardInstances[a.payload.cardId]?.definitionId === 341,
  )!;
  state = apply(state, "runner", interfaceAction.actionId);
  const build = (s: GameState) =>
    buildAiDecisionInput(s, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: runnerDeck.id,
        side: "runner",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
  const startInput = build(state);
  const start = chooseAiAction(startInput);
  expect(start.actionId).toBe(
    currentOffer(startInput, "start_run", "hq").actionId,
  );
  expect(start.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(root);
  state = apply(state, "runner", start.actionId!);
  if (withCorpRunStartResponse) {
    const choice = state.pendingChoice!;
    expect(choice.source).toMatch(/^corp\.start_of_run_self_ice_move:/);
    expect(
      choice.options.some((option) => option.id.startsWith("ice_self_move_")),
    ).toBe(true);
    const action = getLegalActions(state, "corp").find(
      (offer) => offer.type === "resolve_choice",
    )!;
    const response = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: ["pass"],
      },
    });
    if (!response.ok) throw new Error(response.error.message);
    state = response.state;
    const current = build(state);
    expect(current.eventTail.at(-1)).toMatchObject({
      type: "resolve_choice",
      visibilityClass: "private_to_side",
      publicPayload: { actor: "corp", redactedKind: "choice" },
    });
    // Counterprobes modify only the side-safe binding, not the native state.
    const before = exportAiRuntimeCheckpoint(current, runnerDeck.id);
    const wrongRun = structuredClone(current);
    wrongRun.playerView.run!.runId!++;
    expect(() =>
      runnerExposeInformationSignals(
        wrongRun,
        [],
        before.residentPlanPortfolio,
      ),
    ).toThrow("window_origin_missing");
    const wrongReceipt = structuredClone(current);
    wrongReceipt.eventTail.at(-1)!.publicPayload.actor = "runner";
    expect(() =>
      runnerExposeInformationSignals(
        wrongReceipt,
        [],
        before.residentPlanPortfolio,
      ),
    ).toThrow("window_origin_missing");
    // Synthetic public-receipt counterprobes on the native private-window
    // checkpoint; the actual public redirect is independently checked on
    // its original P2-05 journal, not simulated by editing Engine state.
    const publicResponse = structuredClone(current);
    const receipt = publicResponse.eventTail.at(-1)!;
    receipt.visibilityClass = "public";
    receipt.publicPayload = {
      actor: "corp",
      actionType: "resolve_choice",
      choiceId: `corp_start_of_run_redirect_${receipt.stateVersionBefore}`,
      targets: { choiceVisibility: "public" },
    };
    expect(
      runnerExposeInformationSignals(
        publicResponse,
        [],
        before.residentPlanPortfolio,
      ),
    ).toHaveLength(1);
    for (const change of [
      "run",
      "actor",
      "choice_type",
      "choice_version",
      "server",
      "visibility",
    ]) {
      const bad = structuredClone(publicResponse);
      const event = bad.eventTail.at(-1)!;
      if (change === "run") bad.playerView.run!.runId!++;
      if (change === "actor") event.publicPayload.actor = "runner";
      if (change === "choice_type")
        event.publicPayload.choiceId = `other_choice_${event.stateVersionBefore}`;
      if (change === "choice_version")
        event.publicPayload.choiceId = `corp_start_of_run_redirect_${event.stateVersionBefore - 1}`;
      if (change === "server")
        bad.eventTail.at(-2)!.publicPayload.serverId = "rd";
      if (change === "visibility")
        event.publicPayload.targets = { choiceVisibility: "private_to_side" };
      expect(() =>
        runnerExposeInformationSignals(bad, [], before.residentPlanPortfolio),
      ).toThrow("window_origin_missing");
    }
  }
  const expose = chooseAiAction(build(state));
  expect(expose.actionId).toContain(".expose");
  state = apply(state, "runner", expose.actionId!);
  const input = build(state);
  expect(input.playerView.run?.approachedIce).toMatchObject({
    definitionId: BLOCKS,
    effectiveRezCostQuote: { complete: true, finalCredits: 6 },
  });
  const runtime = exportAiRuntimeCheckpoint(input, runnerDeck.id);
  expect(
    runtime.residentPlanPortfolio?.runnerExposeInformationMemory,
  ).toHaveLength(1);
  const leaf = planInstanceIdForProposal({
    moduleId: "runner.convert_run_window",
    dedupeKey: `run:${input.playerView.run!.runId}`,
  });
  resetResidentPlanPortfolioMemory();
  return {
    input,
    runtime,
    deckSnapshotId: runnerDeck.id,
    leaf,
  };
}

describe("native expose-viewing continuation (SP-472)", () => {
  beforeEach(resetResidentPlanPortfolioMemory);

  it("keeps the selected run owner across a native private Corp run-start response", () => {
    const { input, runtime, leaf } = checkpoint(true);
    restoreAiRuntimeCheckpoint(input, runnerDeck.id, runtime);
    const selected = chooseAiAction(input);
    expect(selected.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: root,
      leafExecutorInstanceId: leaf,
    });
  });

  it("preserves both actual Engine window facts and drops unrelated payload data", () => {
    const native = read("meta489-g4-d92");
    expect(
      native.input.legalActions.find((a: { type: string }) => a.type === "trigger_ability")!.payload.approachIceExposeViewDecision,
    ).toBeUndefined();
    const { input } = checkpoint();
    input.legalActions.find(a => a.type === "trigger_ability")!.payload!.untrustedHiddenHand = "secret";
    const projected = buildAiDecisionInputDto(input);
    expect(projected.legalActions.find(a => a.type === "trigger_ability")!.payload).toMatchObject({
      approachIceExposeViewDecision: "finish",
    });
    expect(projected.legalActions.find(a => a.type === "jack_out")!.payload).toMatchObject({
      approachIceExposeJackOut: true,
    });
    expect(
      projected.legalActions.find(a => a.type === "trigger_ability")!.payload!.untrustedHiddenHand,
    ).toBeUndefined();
  });

  it("finishes the revealed window with the native Root and Run executor", () => {
    const { input, runtime, deckSnapshotId, leaf } = checkpoint();
    restoreAiRuntimeCheckpoint(input, deckSnapshotId, runtime);
    const selected = chooseAiAction(input);
    expect(selected.actionId).toBe(input.legalActions.find(a => a.type === "trigger_ability" && a.payload?.approachIceExposeViewDecision === "finish")!.actionId);
    expect(selected.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: root,
      leafExecutorInstanceId: leaf,
      executionOrigin: {
        rootPlanInstanceId: root,
        leafPlanInstanceId: leaf,
        stateVersion: input.playerView.stateVersion,
      },
    });
    expect(
      selected.decisionDebug?.planFirstDecision?.assessmentEvidenceCodes.join(
        "|",
      ),
    ).toContain(
      "runner_expose_viewing_continuation_bound_to_selected_information",
    );
  });

  it.each([
    "memory",
    "source",
    "target",
    "version",
    "run",
    "root",
    "event",
    "parent",
  ] as const)("fails closed for a changed %s binding", (boundary) => {
    const { input, runtime, deckSnapshotId, leaf } = checkpoint();
    const p = runtime.residentPlanPortfolio!;
    const remembered = p.runnerExposeInformationMemory?.[0];
    if (!remembered) throw new Error("Fresh native expose memory is missing");
    if (boundary === "memory") p.runnerExposeInformationMemory = [];
    if (boundary === "source")
      p.runnerExposeInformationMemory = [
        { ...remembered, sourceCardInstanceId: "different_source" },
      ];
    if (boundary === "target")
      p.runnerExposeInformationMemory = [
        { ...remembered, iceInstallation: "different_ice" },
      ];
    if (boundary === "version")
      p.runnerExposeInformationMemory = [
        {
          ...remembered,
          selectedAtStateVersion: remembered.selectedAtStateVersion - 1,
        },
      ];
    if (boundary === "run")
      input.playerView.run!.runId = input.playerView.stateVersion + 1;
    if (boundary === "root") p.rootForegroundInstanceId = "different_root";
    if (boundary === "event") input.eventTail = input.eventTail!.slice(0, -1);
    if (boundary === "parent") {
      const parent = p.instances.find(
        (i: { instanceId: string }) => i.instanceId === leaf,
      )!;
      const state = parent.moduleState as { signal: Record<string, unknown> };
      parent.moduleState = {
        ...state,
        signal: { ...state.signal, windowId: "run:different_parent" },
      };
    }
    restoreAiRuntimeCheckpoint(input, deckSnapshotId, runtime);
    expect(() => chooseAiAction(input)).toThrow(/window_origin_missing/);
  });

  it("does not create an unrelated run root for an unbound viewing window", () => {
    const { input } = checkpoint();
    expect(() => chooseAiAction(input)).toThrow(/window_origin_missing/);
  });

  it("retains the existing safety exit after material reserve degradation", () => {
    const { input, runtime, deckSnapshotId } = checkpoint();
    const server = input.playerView.servers.find((s) => s.id === "hq")!;
    server.ice.unshift({
      instanceId: "new_inner_ice",
      known: false,
      rezzed: false,
    });
    const position = input.playerView.run!.position!;
    if (position.kind !== "ice")
      throw new Error("native approach position missing");
    position.iceIndex = 1;
    input.playerView.own.credits = 0;
    input.playerView.own.gripOrHq = [];
    input.playerView.opponent.credits = 10;
    restoreAiRuntimeCheckpoint(input, deckSnapshotId, runtime);
    const selected = chooseAiAction(input);
    expect(selected.actionId).toBe(input.legalActions.find(a => a.type === "jack_out" && a.payload?.approachIceExposeJackOut === true)!.actionId);
    expect(
      selected.decisionDebug?.planFirstDecision?.assessmentEvidenceCodes.join(
        "|",
      ),
    ).toContain("runner_run_risk_contract_degraded:hq");
    expect(selected.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      root,
    );
  });
});
