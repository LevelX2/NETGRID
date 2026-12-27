import {
  applyAction,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import payForEarlyRemoteAccessD7Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-01-pay-for-early-remote-access-d7.json";
import hqSaturationD24Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-02-hq-saturation-d24.json";
import noRepeatHqD32Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-03-no-repeat-hq-d32.json";
import releaseHqPlanD50Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-04-release-hq-plan-d50.json";
import preserveHqFacecheckD61Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-05-preserve-hq-facecheck-d61.json";
import noJunkyardCashoutD124Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-06-no-junkyard-as-bank-cashout-d124.json";
import releaseRemotePlanD131Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-07-release-low-value-remote-d131.json";
import breakBeforeEtrD134Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-08-break-before-etr-d134.json";
import buildRemoteReserveD161Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-09-build-deep-remote-reserve-d161.json";
import liquidateForRemoteD167Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-10-liquidate-for-remote-threat-d167.json";
import cashoutForRdD179Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-11-cashout-for-rd-d179.json";
import cashoutForRdD185Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-12-cashout-for-rd-d185.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { buildDeckCapabilityProfile } from "../../deck-capabilities";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
} from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { optionalDamageBreakContinuationQuote } from "../../runner/run-window/run-window-encounter-budget";
import { activeRunRootPlan } from "../../runner/run-window/run-window-origin";
import { runnerRunRiskContractReassessment } from "../../runner/run-window/run-window-assessment";

describe("match D153 Runner decision checkpoints", () => {
  it("takes the currently funded R&D route even when the empty bank is unavailable", () => {
    const cp = fixture(releaseRemotePlanD131Json);
    const state = cp.engine.testOnlyGameState;
    const banks = state.runner.rig.resources.filter(
      (id) => state.cardInstances[id]!.definitionId === 366,
    );
    expect(banks).toHaveLength(1);
    const id = banks[0]!;
    state.runner.rig.resources = state.runner.rig.resources.filter(
      (cardId) => cardId !== id,
    );
    state.runner.stack.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "stack" },
      faceup: false,
      rezzed: false,
    });
    cp.source.kind = "synthetic_companion";
    cp.engine.stateHash = hashGameState(state);
    expect(state.runner.stack).toContain(id);
    expectCheckpointToPass(cp);
  });
  it.each([
    {
      label: "D179 with tight funding at the last ICE",
      json: cashoutForRdD179Json,
      damageOuter: false,
      expectedHandLoss: 1,
    },
    {
      label: "D185 with funded damage prevention",
      json: cashoutForRdD185Json,
      damageOuter: false,
      expectedHandLoss: 0,
    },
    {
      label: "controlled funding loss before the remaining known ICE",
      json: cashoutForRdD185Json,
      damageOuter: true,
      expectedHandLoss: 1,
    },
  ])(
    "executes the finite bank-to-access continuation: $label",
    ({ json, damageOuter, expectedHandLoss }) => {
      const cp = fixture(json);
      if (damageOuter) {
        const state = cp.engine.testOnlyGameState;
        const remote = state.corp.servers.find((s) => s.id === "r1")!;
        const damageIce = remote.ice.filter(
          (id) => state.cardInstances[id]?.definitionId === 91,
        );
        expect(damageIce).toHaveLength(1);
        expect(remote.ice.at(-1)).not.toBe(damageIce[0]);
        remote.ice = [
          ...remote.ice.filter((id) => id !== damageIce[0]),
          damageIce[0]!,
        ];
        cp.source.kind = "synthetic_companion";
        cp.engine.stateHash = hashGameState(state);
        // Both orders are funded at payout. The controlled loss occurs after run admission.
      }
      const first = runAiDecisionCheckpoint(cp);
      expect(first.ok, first.message).toBe(true);
      const parent =
        first.decision!.decisionDebug!.planFirstDecision!.rootPlanInstanceId;
      expect(
        first.decision!.decisionDebug!.planFirstDecision!.portfolio,
      ).toContainEqual(
        expect.objectContaining({
          instanceId: parent,
          moduleId: "runner.contest_remote",
          target: { kind: "server", id: "r1" },
        }),
      );
      let state = structuredClone(cp.engine.testOnlyGameState);
      state.eventLog = structuredClone(cp.engine.eventPrefix);
      let replayInitial = structuredClone(state);
      const initial = structuredClone(state),
        initialHash = hashGameState(state);
      expect(
        state.corp.servers
          .find((s) => s.id === "r1")!
          .ice.every((id) => state.cardInstances[id]!.rezzed),
      ).toBe(true);
      const payout = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: first.decision!.actionId!,
        clientKnownStateVersion: state.stateVersion,
      });
      expect(payout.ok).toBe(true);
      if (!payout.ok) throw Error("native bank payout rejected");
      const bank = first.selectedAction!.source!;
      expect(state.cardInstances[bank]!.definitionId).toBe(366);
      expect(payout.state.runner.credits - state.runner.credits).toBe(
        first.selectedAction!.payload?.hostedCreditTakeAmount,
      );
      expect(payout.state.runner.clicks).toBe(state.runner.clicks - 1);
      state = payout.state;
      const input = buildAiDecisionInput(state, "runner", {
        difficulty: cp.difficulty,
        profileId: cp.profileId,
        ownDeckSnapshot: cp.deckSnapshot,
        decisionId: `${cp.source.decisionScopeId ?? state.matchId}:${state.stateVersion}:runner`,
        actionNumber: state.stateVersion,
      });
      // Broker permits only one action on this source in this turn.
      expect(input.legalActions.some((action) => action.source === bank)).toBe(
        false,
      );
      const remote = input.legalActions.filter(
        (a) => a.type === "start_run" && a.payload?.serverId === "r1",
      );
      expect(remote).toHaveLength(1);
      const fundedTarget = evaluateRunnerRunTargets({ input }).find(
        (target) => target.actionId === remote[0]!.actionId,
      );
      expect(
        fundedTarget,
        JSON.stringify({
          pass: fundedTarget?.pathPassability,
          cost: fundedTarget?.pathCost,
          quote: fundedTarget?.routeQuote,
        }),
      ).toMatchObject({
        pathPassability: "reachable",
        routeQuote: {
          fundingGap: 0,
          reachability: "guaranteed_access",
        },
      });
      const next = chooseAiAction(input);
      expect(next).toMatchObject({
        actionId: remote[0]!.actionId,
        fallbackUsed: false,
      });
      expect(next.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
        parent,
      );
      const run = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: next.actionId!,
        clientKnownStateVersion: state.stateVersion,
      });
      expect(run.ok).toBe(true);
      if (!run.ok) throw Error(run.error.message);
      state = run.state;
      if (damageOuter) {
        // Controlled current-window companion: the run was admitted with 29
        // credits. Revalidate its existing parent at 26, with every later ICE
        // still known. Replay starts at this explicit tightened snapshot.
        state.runner.credits -= 3;
        expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
        replayInitial = structuredClone(state);
      }
      let accessReached = false,
        breaks = 0;
      const actions: string[] = [];
      const optionalFunding: { gap: number; losesKnownPath: boolean }[] = [];
      let optionalDamageBreaks = 0;
      for (let step = 0; step < 80 && state.run && !accessReached; step++) {
        const selection = selectAiDecisionSideForState(state);
        expect(
          selection.side,
          "error" in selection ? selection.error : undefined,
        ).toBeDefined();
        let actionId: string,
          selectedChoices: ReturnType<typeof chooseAiAction>["selectedChoices"];
        if (selection.side === "corp") {
          const pass = selection.legalActions.find(
            (action) => action.type === "decline_rez",
          );
          expect(
            pass,
            JSON.stringify(selection.legalActions.map((action) => action.type)),
          ).toBeDefined();
          actionId = pass!.actionId;
        } else {
          const currentInput = buildAiDecisionInput(state, "runner", {
            difficulty: cp.difficulty,
            profileId: cp.profileId,
            ownDeckSnapshot: cp.deckSnapshot,
          });
          const decision = chooseAiAction(currentInput);
          const origin = activeRunRootPlan(
            residentPlanPortfolioSnapshot(currentInput),
            currentInput,
          );
          for (const offer of currentInput.legalActions) {
            const quote = optionalDamageBreakContinuationQuote(
              currentInput,
              offer,
              0,
            );
            if (!quote) continue;
            optionalFunding.push({
              gap: quote.fundingGap,
              losesKnownPath: quote.payments.some((payment) =>
                runnerRunRiskContractReassessment(
                  currentInput,
                  origin,
                  payment,
                )?.evidenceCodes.includes(
                  "runner_paid_encounter_loses_known_path_funding",
                ),
              ),
            });
          }
          const selected = currentInput.legalActions.find(
            (action) => action.actionId === decision.actionId,
          );
          if (
            selected?.type === "break_subroutine" &&
            currentInput.playerView.run?.encounteredIce?.effectiveRunQuote
              ?.subroutines[Number(selected.payload?.subroutineIndex)]?.type ===
              "do_damage"
          )
            optionalDamageBreaks++;
          expect(decision).toMatchObject({
            fallbackUsed: false,
            timeoutUsed: false,
          });
          const trace = decision.decisionDebug!.planFirstDecision!;
          if (trace.lane === "engine_window") {
            // A sole mandatory movement is anchored to the actual Engine run,
            // rather than claiming a new strategic selection. The following
            // voluntary action must still return to the funded Remote parent.
            expect(currentInput.legalActions).toHaveLength(1);
            expect(trace.selectionAuthority).toBe("engine_window");
            expect(trace.engineWindowAction).toMatchObject({
              actionId: decision.actionId,
              reasonCode: "engine_window_single_legal_resolution",
            });
            expect(currentInput.playerView.run?.runId).toBeDefined();
            expect(trace.executionOrigin).toMatchObject({
              rootPlanInstanceId: `run:${currentInput.playerView.run!.runId}`,
              leafPlanInstanceId: "rules.window_resolution",
              stateVersion: state.stateVersion,
              timingPoint: state.timingPoint,
            });
          } else {
            expect(trace.rootPlanInstanceId).toBe(parent);
          }
          actionId = decision.actionId!;
          selectedChoices = decision.selectedChoices;
        }
        const action = selection.legalActions.find(
          (offer) => offer.actionId === actionId,
        )!;
        expect(action).toBeDefined();
        actions.push(action.type);
        if (action.type === "break_subroutine") breaks++;
        const applied = applyAction(state, {
          matchId: state.matchId,
          side: selection.side!,
          actionId,
          clientKnownStateVersion: state.stateVersion,
          ...(selectedChoices ? { selectedChoices } : {}),
        });
        expect(
          applied.ok,
          JSON.stringify(applied.ok ? undefined : applied.error),
        ).toBe(true);
        if (!applied.ok) throw Error(applied.error.message);
        state = applied.state;
        expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
        accessReached = action.type === "access_card";
      }
      expect(accessReached, JSON.stringify(actions)).toBe(true);
      expect(breaks).toBeGreaterThan(0);
      expect(initial.runner.grip.length - state.runner.grip.length).toBe(
        expectedHandLoss,
      );
      expect(optionalDamageBreaks).toBe(expectedHandLoss === 0 ? 1 : 0);
      if (expectedHandLoss === 0) {
        expect(optionalFunding).toContainEqual({
          gap: 0,
          losesKnownPath: false,
        });
      } else if (damageOuter) {
        expect(optionalFunding).toContainEqual({
          gap: 0,
          losesKnownPath: true,
        });
      } else {
        expect(optionalFunding).toContainEqual({
          gap: 1,
          losesKnownPath: false,
        });
      }
      const replay = replayEvents(
        replayInitial,
        state.eventLog.slice(replayInitial.eventLog.length),
      );
      expect(replay.ok, JSON.stringify(replay.errors)).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashGameState(state));
      expect(hashGameState(initial)).toBe(initialHash);
    },
    90_000,
  );
  it.each([
    [
      "F01 pays for the early unknown remote access at D7",
      payForEarlyRemoteAccessD7Json,
    ],
    ["F02 releases saturated HQ pressure at D24", hqSaturationD24Json],
    ["F02 avoids the repeated HQ run at D32", noRepeatHqD32Json],
    [
      "F02 re-evaluates HQ after observed hand changes at D50",
      releaseHqPlanD50Json,
    ],

    [
      "F04 takes currently funded R&D before staging the remote reserve at D131",
      releaseRemotePlanD131Json,
    ],
    [
      "F05 pumps before allowing four ETR subroutines at D134",
      breakBeforeEtrD134Json,
    ],
    ["F06 cashes out the bound Broker reserve at D179", cashoutForRdD179Json],
    ["F06 cashes out the bound Broker reserve at D185", cashoutForRdD185Json],
    [
      "F07 builds the remote pressure reserve at D161",
      buildRemoteReserveD161Json,
    ],
    [
      "F08 directly contests the urgent remote once its exact access path is affordable",
      liquidateForRemoteD167Json,
    ],
  ])("satisfies %s", (_label, json) => {
    expectCheckpointToPass(fixture(json));
  });

  it("F03 excludes the offered Junkyard recovery from bank payouts at D124", () => {
    const checkpoint = fixture(noJunkyardCashoutD124Json);
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    const { input } = result;
    const recovery = input.legalActions.find(
      (a) =>
        a.payload?.cardImplementationEffectKind === "move_top_trash_to_grip",
    )!;
    expect(recovery).toMatchObject({
      type: "activated_card_ability",
      costs: [{ clicks: 1, credits: 1 }],
    });
    expect(input.playerView.own.rig).toContainEqual(
      expect.objectContaining({
        definitionId: 377,
        instanceId: recovery.source,
      }),
    );
    const tools = buildDeckCapabilityProfile({
      side: input.side,
      playerView: input.playerView,
      legalActions: input.legalActions,
      deckSnapshot: checkpoint.deckSnapshot,
    }).runner!.economyBankTools;
    expect(tools.some((t) => t.sourceCardInstanceId === recovery.source)).toBe(
      false,
    );
    const withdrawals = tools.flatMap((t) => t.cashOutActionIds);
    const offered = input.legalActions.filter(
      (a) => a.payload?.cardImplementationTakesHostedCredits === true,
    );
    expect(offered).toHaveLength(1);
    expect(withdrawals).toEqual([offered[0]!.actionId]);
  });

  it("retains the RD sentry-coverage draw while using the available HQ ICE-removal route at D61", () => {
    const result = runAiDecisionCheckpoint(fixture(preserveHqFacecheckD61Json));
    expect(result.ok, result.message).toBe(true);
    expect(
      result.decision?.decisionDebug?.planFirstDecision?.portfolio,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          moduleId: "runner.rig_and_coverage",
          viability: "ready",
          phase: "draw_for_answer",
          target: { kind: "capability", id: "breaker_sentry" },
          blockers: [],
        }),
      ]),
    );
    const coverage = residentPlanPortfolioSnapshot(
      result.input,
    )!.instances.find(
      (instance) =>
        instance.moduleId === "runner.rig_and_coverage" &&
        (instance.moduleState as any).gap?.targetServerId === "rd" &&
        (instance.moduleState as any).gap?.requiredRole === "breaker_sentry",
    );
    expect(coverage).toMatchObject({
      viability: "ready",
      phase: "draw_for_answer",
      moduleState: {
        gap: { targetServerId: "rd", requiredRole: "breaker_sentry" },
      },
    });
    const rd = result.input.legalActions.find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    if (!rd) throw new Error("Missing current direct R&D run offer");
    const targets = evaluateRunnerRunTargets({ input: result.input });
    expect(
      targets.find((target) => target.actionId === rd.actionId),
    ).toMatchObject({ pathPassability: "blocked_unbreakable" });
    expect(
      result.input.legalActions.some((action) => action.type === "draw_card"),
    ).toBe(true);
    expect(
      result.decision?.decisionDebug?.planFirstDecision?.selectedPlan,
    ).toMatchObject({
      moduleId: "runner.pressure_central",
      target: { kind: "server", id: "hq" },
    });
  });

  it("F08 still cashes out Broker when the exact remote path has a funding gap", () => {
    const checkpoint = fixture(liquidateForRemoteD167Json);
    // Access costs 25: two on Menus, thirteen on Scanner, one on
    // Sandstorm, nine on Mobile Barricade. Its optional one net damage
    // fits the five-card hand; breaking that damage would cost two more.
    checkpoint.engine.testOnlyGameState.runner.credits = 24;
    checkpoint.engine.stateHash = hashGameState(
      checkpoint.engine.testOnlyGameState,
    );
    checkpoint.source.kind = "synthetic_companion";
    checkpoint.source.findingId = "F08-EXACT-REMOTE-FUNDING-GAP";
    checkpoint.expectation = {
      acceptableActions: [
        {
          type: "activated_card_ability",
          sourceDefinitionId: 366,
          hostedCreditTakeAmount: 12,
        },
      ],
      planExecution: {
        acceptablePlanKinds: ["runner.credit_bank"],
        acceptableCapabilities: ["credit_bank_cash_out"],
      },
    };
    expectCheckpointToPass(checkpoint);
  });

  it.each([25, 26])(
    "F08 contests at %i credits when the optional net damage fits the hand",
    (credits) => {
      const checkpoint = fixture(liquidateForRemoteD167Json);
      checkpoint.engine.testOnlyGameState.runner.credits = credits;
      checkpoint.engine.stateHash = hashGameState(
        checkpoint.engine.testOnlyGameState,
      );
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "F08-SAFE-DAMAGE-ACCESS-BOUNDARY";
      const result = runAiDecisionCheckpoint(checkpoint);
      expect(result.ok, result.message).toBe(true);
      expect(result.selectedAction).toMatchObject({
        type: "start_run",
        payload: { serverId: "r1" },
      });
      expect(
        evaluateRunnerRunTargets({ input: result.input }).find(
          (t) => t.actionId === result.selectedAction!.actionId,
        ),
      ).toMatchObject({
        pathCost: 25,
        pathPassability: "reachable",
        routeQuote: { fundingGap: 0, reachability: "guaranteed_access" },
      });
    },
  );
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = structuredClone(value) as AiDecisionCheckpointV1;
  expect(validateGameState(checkpoint.engine.testOnlyGameState)).toEqual({
    ok: true,
    errors: [],
  });
  return checkpoint;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1): void {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
}
