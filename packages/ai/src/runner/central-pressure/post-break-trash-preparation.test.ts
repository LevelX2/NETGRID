import { currentStoredAiInputs } from "../../evaluation/decision-checkpoints/stored-ai-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { describe, expect, it, afterEach } from "vitest";
import {
  createGameAfterSetup,
  getPlayerView,
  getLegalActions,
  applyAction,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type CardDefinitionId,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { removeEverywhere } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { runnerPostBreakTrashPreparationSignals } from "./post-break-trash-preparation";
import type { RunnerPressureSignal } from "../../plans/runner-tactical-plan-contracts";
import { readFileSync } from "node:fs";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { buildAiDecisionInputDto } from "../../input-dto";

const runnerDeck = {
  ...ORIGINALSET_DEFAULT_DECKS.runner,
  cards: [
    { id: 280, quantity: 3 },
    { id: 251, quantity: 3 },
    { id: 320, quantity: 3 },
  ],
};
function fixture(iceDefinitionId: CardDefinitionId = 450) {
  const state = createGameAfterSetup({
    seed: "sp350-preparation",
    runnerDeck,
    corpDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.corp,
      cards: [
        { id: iceDefinitionId, quantity: 3 },
        { id: 400, quantity: 6 },
      ],
    },
  });
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.runner.credits = 14;
  state.runner.clicks = 4;
  const find = (definitionId: CardDefinitionId) =>
    Object.values(state.cardInstances).find(
      (card) => card.definitionId === definitionId,
    )!;
  const startup = find(280),
    krash = find(251),
    ice = find(iceDefinitionId);
  for (const card of [startup, krash, ice])
    removeEverywhere(state, card.instanceId);
  krash.zone = { side: "runner", zone: "rig" };
  krash.faceup = true;
  state.runner.rig.programs.push(krash.instanceId);
  startup.zone = { side: "runner", zone: "grip" };
  state.runner.grip.push(startup.instanceId);
  while (state.runner.grip.length < 6) {
    const id = state.runner.stack.pop()!;
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
    state.runner.grip.push(id);
  }
  ice.zone = { side: "corp", zone: "serverIce", serverId: "hq" };
  ice.rezzed = true;
  ice.faceup = true;
  state.corp.servers.find((s) => s.id === "hq")!.ice.push(ice.instanceId);
  return { state, startup, ice };
}
function inputFor(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    profileId: "sp350",
    decisionId: `sp350:${state.matchId}:${state.stateVersion}`,
    ownDeckSnapshot: {
      deckSnapshotId: "sp350-runner",
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
const pressure: RunnerPressureSignal = {
  pressureId: "central:hq",
  serverId: "hq",
  purpose: "access",
  strategyLineIds: [],
  priorityClass: "P4",
  reachable: true,
  marginalValue: 100,
  evidenceCode: "test_admitted_hq_access",
};
function hqPressure(input: ReturnType<typeof inputFor>): RunnerPressureSignal {
  return {
    ...pressure,
    runActionIds: [currentOffer(input, "start_run", "hq").actionId],
  };
}
function signals(state: GameState) {
  const input = inputFor(state);
  return runnerPostBreakTrashPreparationSignals(
    input,
    buildActionSemanticCandidates(input),
    [hqPressure(input)],
  );
}
afterEach(resetResidentPlanPortfolioMemory);
describe("SP-350 current Engine post-break trash preparation", () => {
  it.each(["source_removed", "target_changed", "unaffordable", "cost_changed"])(
    "revalidates a paused installed commitment against current facts: %s",
    (condition) => {
      const checkpoints = currentStoredAiInputs(JSON.parse(
        readFileSync(
          new URL(
            "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r7-sp350-g30-preparation.json",
            import.meta.url,
          ),
          "utf8",
        ),
      ));
      const first = checkpoints[0];
      restoreAiRuntimeCheckpoint(
        first.input,
        first.input.ownDeckSnapshot.deckSnapshotId,
        first.runtime,
      );
      chooseAiAction(first.input);
      chooseAiAction(checkpoints[1].input);
      const previous = residentPlanPortfolioSnapshot(checkpoints[1].input)!;
      const input = checkpoints[2].input;
      const prior = previous.instances.find(
        (i) =>
          i.moduleId === "runner.pressure_central" && i.target?.id === "rd",
      )!;
      const signal = (prior.moduleState as { signal: RunnerPressureSignal })
        .signal;
      const run = currentOffer(input, "start_run", "rd");
      const currentSignal = {
        ...signal,
        reachable: true,
        runActionIds: [run.actionId],
      };
      const quote = JSON.parse(run.payload!.runnerPostBreakTrashQuoteJson as string);
      if (condition === "source_removed")
        input.playerView.own.rig = input.playerView.own.rig.filter(
          (c: { instanceId: string }) =>
            c.instanceId !==
            signal.postBreakTrashCommitment!.sourceCardInstanceId,
        );
      if (condition === "target_changed")
        input.playerView.servers.find(
          (s: { id: string }) => s.id === "rd",
        ).ice[0].instanceId = "replacement-ice";
      if (condition === "unaffordable") input.playerView.own.credits = 0;
      if (condition === "cost_changed") {
        quote.targets[0].trashCredits = 3;
        run.payload!.runnerPostBreakTrashQuoteJson = JSON.stringify(quote);
      }
      const result = runnerPostBreakTrashPreparationSignals(
        input,
        buildActionSemanticCandidates(input),
        [currentSignal],
        previous,
      );
      if (condition === "cost_changed") {
        expect(result).toEqual([
          expect.objectContaining({
            postBreakTrashCommitment: expect.objectContaining({
              trashCredits: 3,
              observedAtStateVersion: input.playerView.stateVersion,
            }),
          }),
        ]);
      } else {
        expect(result).toEqual([]);
      }
    },
  );
  it("retains the installed removal goal across the real G30 hand-buffer interruption", () => {
    const checkpoints = currentStoredAiInputs(JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r7-sp350-g30-preparation.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ));
    const first = checkpoints[0];
    restoreAiRuntimeCheckpoint(
      first.input,
      first.input.ownDeckSnapshot.deckSnapshotId,
      first.runtime,
    );
    const preparation = chooseAiAction(first.input);
    const install = first.input.legalActions.find(
      (a: LegalAction) => a.actionId === preparation.actionId,
    );
    expect(install.type).toBe("install_card");
    expect(install.costs.reduce((sum: number, cost: { clicks?: number }) => sum + (cost.clicks ?? 0), 0)).toBe(1);
    expect(install.costs.reduce((sum: number, cost: { credits?: number }) => sum + (cost.credits ?? 0), 0)).toBe(0);
    expect(first.input.playerView.own.gripOrHq).toContainEqual(
      expect.objectContaining({ instanceId: install.source, definitionId: 280 }),
    );
    for (const cp of checkpoints.slice(1)) {
      const decision = chooseAiAction(cp.input);
      const action = cp.input.legalActions.find(
        (a: LegalAction) => a.actionId === decision.actionId,
      );
      const expected: Record<number, string> = {
        65: "draw_card",
        66: "start_run",
        67: "pump_breaker",
        68: "break_subroutine",
        69: "continue_run",
        70: "trigger_ability",
      };
      expect(action.type).toBe(expected[cp.decision]);
      if (cp.decision === 70) {
        expect(action.payload).toMatchObject({
          abilityId: "trash_fully_broken_passed_ice",
        });
        expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
          "runner.convert_run_window",
        );
      }
      const owner = residentPlanPortfolioSnapshot(cp.input)!.instances.find(
        (i) =>
          i.moduleId === "runner.pressure_central" && i.target?.id === "rd",
      )!;
      expect(owner.moduleState).toMatchObject({
        signal: {
          postBreakTrashCommitment: {
            sourceCardInstanceId: install.source,
            serverId: "rd",
          },
        },
      });
      expect(decision.fallbackUsed).toBe(false);
    }
  });
  it("applies Startup preparation bound to current native source, target and installation cost", () => {
    const { state, startup, ice } = fixture();
    const input = inputFor(state);
    input.legalActions.reverse();
    const [prepared] = runnerPostBreakTrashPreparationSignals(
      input,
      buildActionSemanticCandidates(input),
      [hqPressure(input)],
    );
    expect(prepared).toBeDefined();
    expect(prepared!.priorityClass).toBe(pressure.priorityClass);
    const install = input.legalActions.find((a) =>
      prepared!.preparationActionIds!.includes(a.actionId),
    )!;
    expect(install.type).toBe("install_card");
    expect(install.source).toBe(startup.instanceId);
    expect(prepared!.postBreakTrashCommitment?.targetIceInstanceId).toBe(
      publicInstallationOf(state, ice.instanceId),
    );
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: install.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.runner.credits).toBe(
      state.runner.credits -
        install.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
    );
    const current = inputFor(applied.state);
    expect(
      current.playerView.own.rig!.some(
        (c) => c.instanceId === startup.instanceId,
      ),
    ).toBe(true);
    const run = current.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    )!;
    const quote = JSON.parse(
      String(run.payload?.runnerPostBreakTrashQuoteJson),
    );
    expect(quote.sources).toContainEqual(
      expect.objectContaining({
        sourceCardInstanceId: startup.instanceId,
        installed: true,
      }),
    );
    expect(quote.targets).toContainEqual(
      expect.objectContaining({
        targetIceInstanceId: publicInstallationOf(applied.state, ice.instanceId),
        trashCredits: prepared!.postBreakTrashCommitment!.trashCredits,
      }),
    );
  });

  it("keeps controller-owned quotes through both DTO action lists and out of the Corp view", () => {
    const { state, startup, ice } = fixture();
    const input = inputFor(state);
    for (const actions of [input.legalActions, input.playerView.legalActions]) {
      const raw = currentOffer(actions, "start_run", "hq").payload
        ?.runnerPostBreakTrashQuoteJson;
      expect(typeof raw).toBe("string");
      expect(JSON.parse(raw as string)).toMatchObject({
        stateVersion: state.stateVersion,
        sources: expect.arrayContaining([
          {
            sourceCardInstanceId: startup.instanceId,
            sourceDefinitionId: startup.definitionId,
            installed: false,
          },
        ]),
        targets: [
          {
            targetIceInstanceId: publicInstallationOf(state, ice.instanceId),
            targetDefinitionId: ice.definitionId,
            trashCredits: 2,
          },
        ],
      });
    }
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "runnerPostBreakTrashQuoteJson",
    );
  });
  it("binds the same-turn saving to the existing pressure owner and a legal installation", () => {
    const { state, startup, ice } = fixture();
    const input = inputFor(state);
    const install = input.legalActions.find((a) => a.type === "install_card" && a.source === startup.instanceId)!;
    expect(signals(state)).toEqual([
      expect.objectContaining({
        pressureId: "central:hq",
        priorityClass: pressure.priorityClass,
        marginalValue: pressure.marginalValue,
        routePreparation: "develop_payoff",
        postBreakTrashCommitment: expect.objectContaining({
          sourceCardInstanceId: startup.instanceId,
          targetIceInstanceId: publicInstallationOf(state, ice.instanceId),
          trashCredits: 2,
        }),
        preparationActionIds: [install.actionId],
      }),
    ]);
  });
  it.each([
    { credits: 14, clicks: 4, reserve: 4, expected: true },
    { credits: 10, clicks: 4, reserve: 4, expected: true },
    { credits: 9, clicks: 4, reserve: 4, expected: false },
    { credits: 14, clicks: 2, reserve: 4, expected: false },
    { credits: 14, clicks: 4, reserve: 9, expected: false },
  ])(
    "prices the deferred removal with $credits credits, $clicks clicks and $reserve protected credits",
    ({ credits, clicks, reserve, expected }) => {
      const { state, startup } = fixture();
      state.runner.credits = credits;
      state.runner.clicks = clicks;
      const input = inputFor(state);
      const runActionId = currentOffer(input, "start_run", "hq").actionId;
      const install = input.legalActions.find((a) => a.type === "install_card" && a.source === startup.instanceId)!;
      const result = runnerPostBreakTrashPreparationSignals(
        input,
        buildActionSemanticCandidates(input),
        [
          {
            ...pressure,
            reachable: false,
            runActionIds: [],
            runActionExclusions: { [runActionId]: ["deferred_paid_probe"] },
          },
        ],
        undefined,
        new Map([
          [
            pressure.pressureId,
            {
              actionId: runActionId,
              minimumCreditsAfterPath: reserve,
            },
          ],
        ]),
      );
      expect(result).toEqual(
        expected
          ? [
              expect.objectContaining({
                reachable: true,
                runActionIds: [runActionId],
                routePreparation: "develop_payoff",
                preparationActionIds: [install.actionId],
              }),
            ]
          : [],
      );
    },
  );
  it.each([
    "insufficient_credits",
    "last_click",
    "hidden_ice",
    "missing_breaker",
    "multiple_ice",
    "deflector",
  ])("does not promise an unsupported route: %s", (condition) => {
    const { state, ice } = fixture(condition === "deflector" ? 14 : 450);
    if (condition === "insufficient_credits") state.runner.credits = 5;
    if (condition === "last_click") state.runner.clicks = 1;
    if (condition === "hidden_ice") {
      ice.rezzed = false;
      ice.faceup = false;
    }
    if (condition === "missing_breaker") {
      const id = state.runner.rig.programs[0]!;
      removeEverywhere(state, id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      state.runner.heap.push(id);
    }
    if (condition === "multiple_ice") {
      const second = Object.values(state.cardInstances).find(
        (card) =>
          card.definitionId === ice.definitionId &&
          card.instanceId !== ice.instanceId,
      )!;
      removeEverywhere(state, second.instanceId);
      second.zone = { side: "corp", zone: "serverIce", serverId: "hq" };
      second.rezzed = true;
      second.faceup = true;
      state.corp.servers
        .find((server) => server.id === "hq")!
        .ice.push(second.instanceId);
    }
    expect(signals(state)).toEqual([]);
  });
  it.each(["stale_state", "wrong_action", "invalid_json"])(
    "fails closed on a broken Engine quote: %s",
    (condition) => {
      const { state } = fixture();
      const input = inputFor(state);
      const run = currentOffer(input, "start_run", "hq");
      const quote = JSON.parse(
        run.payload!.runnerPostBreakTrashQuoteJson as string,
      );
      if (condition === "stale_state") quote.stateVersion--;
      if (condition === "wrong_action") quote.actionId = currentOffer(input, "start_run", "rd").actionId;
      run.payload!.runnerPostBreakTrashQuoteJson =
        condition === "invalid_json" ? "{" : JSON.stringify(quote);
      expect(() =>
        runnerPostBreakTrashPreparationSignals(
          input,
          buildActionSemanticCandidates(input),
          [hqPressure(input)],
        ),
      ).toThrow("missing_action_semantics");
    },
  );
  it("revalidates a prepared installation and executes the bound post-pass ability through the live chooser", () => {
    let { state } = fixture();
    for (const agenda of Object.values(state.cardInstances)
      .filter((c) => c.definitionId === 400)
      .slice(0, 3)) {
      removeEverywhere(state, agenda.instanceId);
      agenda.zone = { side: "runner", zone: "scoreArea" };
      agenda.faceup = true;
      state.runner.scoreArea.push(agenda.instanceId);
    }
    const first = signals(state)[0]!;
    const install = getLegalActions(state, "runner").find((a) =>
      first.preparationActionIds?.includes(a.actionId),
    )!;
    const apply = (action: LegalAction) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: action.side,
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: `sp350:${state.stateVersion}`,
      });
      if (!result.ok) throw new Error(JSON.stringify(result.error));
      state = result.state;
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    };
    apply(install);
    expect(signals(state)[0]).toMatchObject({
      postBreakTrashCommitment: expect.any(Object),
    });
    const selected: string[] = [];
    for (let step = 0; step < 12; step++) {
      const input = inputFor(state);
      // Isolate this real, already admitted server route; all retained actions
      // are unchanged Engine actions, including the full encounter menu.
      if (!state.run) input.legalActions = [currentOffer(input, "start_run", "hq")];
      input.playerView.legalActions = input.legalActions;
      const decision = chooseAiAction(input);
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(decision.fallbackUsed).toBe(false);
      selected.push(action.type);
      apply(action);
      if (action.type === "trigger_ability") {
        expect(action.payload).toMatchObject({
          cardImplementationCapabilityBindingKind: "card_spec_capability_key",
          abilityId: "trash_fully_broken_passed_ice",
          targetIceId: first.postBreakTrashCommitment!.targetIceInstanceId,
        });
        expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
          "runner.convert_run_window",
        );
        expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toHaveLength(
          0,
        );
        expect(state.runner.credits).toBe(8);
        expect(
          JSON.stringify(getPlayerView(state, "corp").publicEvents),
        ).not.toContain("runnerPostBreakTrashQuoteJson");
        return;
      }
    }
    throw new Error(`Expected bound trash, got ${selected.join(",")}`);
  });
});
