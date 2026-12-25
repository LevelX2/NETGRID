import { describe, expect, it } from "vitest";
import type { LegalAction } from "@netgrid/shared";
import { applyAction, hashGameState } from "@netgrid/engine";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";

import priorityWreckD49Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-01-priority-wreck-spend-d49.json";
import priorityWreckD76Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-02-priority-wreck-spend-d76.json";
import jettisonWindowD26Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-03-jettison-window-d26.json";
import retainJettisonD34Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-04-retain-jettison-d34.json";
import rnzTargetD66Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-05-rnz-target-d66.json";
import noLateRnzD159Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-06-no-late-rnz-d159.json";
import probeNotFundingD88Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-07-probe-not-funding-d88.json";
import rdAfterKnownTopInvalidatedD95Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-08-rd-after-known-top-invalidated-d95.json";
import hqProbeD109Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-09-hq-probe-classification-d109.json";
import noRepeatRdD115Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-10-no-repeat-rd-d115.json";
import noDeadFundingD127Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-11-no-dead-funding-d127.json";
import remote2ProbeD143Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-12-remote2-probe-d143.json";
import noBreakWithoutPayoffD144Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-13-no-break-without-payoff-d144.json";
import jackOutFireWallD92Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-14-jack-out-fire-wall-control-d92.json";
import earlyCheckRunJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8886-05-early-remote-check-run.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match 9FEF runner decision checkpoints", () => {
  it.each([
    ["F02 retains Jettison during the D34 discard", retainJettisonD34Json],
    ["F03 prioritizes HQ information at D66", rnzTargetD66Json],
    [
      "F03 avoids the unproductive late RNZ investment at D159",
      noLateRnzD159Json,
    ],

    [
      "F05 reassesses R&D after its known top was invalidated at D95",
      rdAfterKnownTopInvalidatedD95Json,
    ],
    ["F06 certifies the zero-cost HQ probe at D109", hqProbeD109Json],
    ["F05 avoids the repeated costly R&D run at D115", noRepeatRdD115Json],
    ["F07 builds the liquid reserve at D127", noDeadFundingD127Json],
    ["F08 classifies the D143 remote run as a probe", remote2ProbeD143Json],
  ])("satisfies %s", (_label, json) => {
    expectCheckpointToPass(fixture(json));
  });

  it.each([
    ["the historical Fire Wall checkout at D92", jackOutFireWallD92Json],
    ["the exact early unknown-ICE pressure line", earlyCheckRunJson],
  ])("keeps the positive information-run control: %s", (_label, json) => {
    expectCheckpointToPass(fixture(json));
  });

  it.each([
    ["D49", priorityWreckD49Json],
    ["D76", priorityWreckD76Json],
  ])(
    "spends a positive legal amount on Priority Wreck at %s",
    (_label, json) => {
      const { input, decision } = expectCheckpointToPass(fixture(json));
      const choice = input.playerView.pendingChoice!;
      const selected = decision!.selectedChoices!.selectedOptionIds;
      if (!Array.isArray(selected))
        throw new Error("Missing Priority Wreck payment");
      expect(selected).toHaveLength(1);
      const options = choice.options.filter((o) => selected.includes(o.id));
      expect(options).toHaveLength(1);
      expect(options[0]!.value).toBeGreaterThan(0);
    },
  );

  it("uses the exposed remote before the controlled HQ comparison at D26", () => {
    const cp = fixture(jettisonWindowD26Json);
    const { selectedAction } = expectCheckpointToPass(cp);
    expect(play(cp, selectedAction!).run?.attackedServerId).toBe("r2");
  });

  it("takes the funded HQ setup without an unnecessary Broker payout", () => {
    const cp = withoutUnprotectedRemote();
    const { selectedAction } = expectCheckpointToPass(cp);
    expect(selectedAction).toMatchObject({
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    const after = play(cp, selectedAction!);
    expect(after.run?.attackedServerId).toBe("hq");
    expect(after.runner.credits).toBe(
      cp.engine.testOnlyGameState.runner.credits,
    );
  });

  it("pumps Krash against Reinforced Wall in the same remote contest at D144", () => {
    const cp = fixture(noBreakWithoutPayoffD144Json);
    const { input, decision } = expectCheckpointToPass(cp);
    const { root, executor, action } = expectCurrentPlanBinding(
      input,
      decision!,
      {
        root: "runner.contest_remote",
        target: { kind: "server", id: "r2" },
        executor: "runner.convert_run_window",
      },
    );
    const before = cp.engine.testOnlyGameState;
    expect(executor).toMatchObject({
      parentInstanceId: root.instanceId,
      target: { kind: "window", id: "run:" + before.run!.runId },
    });
    const iceRef = publicInstallationOf(before, before.run!.encounteredIceId!);
    expect(input.playerView.run!.encounteredIce).toMatchObject({
      instanceId: iceRef, definitionId: 475,
    });
    expect(action).toMatchObject({
      costs: [{ credits: 2 }],
      payload: {
        iceId: iceRef,
        breakerId: action.source,
        pumpStrengthAmount: 1,
      },
    });
    const after = play(cp, action);
    expect(after.runner.credits).toBe(before.runner.credits - 2);
    expect(after.cardInstances[action.source!]!.strengthModifier).toBe(
      before.cardInstances[action.source!]!.strengthModifier + 1,
    );
  });

  it("retains the same exact Broker payout when current liquidity needs it", () => {
    const cp = withoutUnprotectedRemote();
    const before = cp.engine.testOnlyGameState;
    before.runner.credits = 1;
    cp.engine.stateHash = hashGameState(before);
    cp.expectation = {
      acceptableActions: [
        {
          type: "activated_card_ability",
          sourceDefinitionId: 366,
          hostedCreditTakeAmount: 3,
        },
      ],
      planExecution: {
        acceptablePlanKinds: ["runner.credit_bank"],
        acceptableCapabilities: ["credit_bank_cash_out"],
        requiredAssessmentEvidence: [
          "runner_credit_bank_cashout_for_development_funding",
        ],
      },
    };
    const { input, decision, selectedAction } = expectCheckpointToPass(cp);
    const source = selectedAction!.source!;
    const { action, root, executor } = expectCurrentPlanBinding(
      input,
      decision!,
      { root: "runner.credit_bank", target: { kind: "bank", id: source } },
    );
    expect(executor.instanceId).toBe(root.instanceId);
    expect(action).toMatchObject({
      costs: [{ clicks: 1 }],
      payload: {
        cardId: source,
        hostedCreditTakeMode: "all",
        gainCreditsAmount: 3,
      },
    });
    expect(before.cardInstances[source]!.counters?.bit).toBe(3);
    const after = play(cp, action);
    expect(after.runner.credits).toBe(4);
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expect(after.cardInstances[source]!.counters?.bit ?? 0).toBe(0);
  });

  it("retains the first Broker load while the exact one-credit remote need takes priority", () => {
    const cp = fixture(probeNotFundingD88Json);
    const { input, decision } = expectCheckpointToPass(cp);
    const { root, executor, action, portfolio } = expectCurrentPlanBinding(
      input,
      decision!,
      {
        root: "runner.contest_remote",
        target: { kind: "server", id: "r1" },
        executor: "runner.economy",
      },
    );
    expect(executor.parentInstanceId).toBe(root.instanceId);
    expect(action).toMatchObject({
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: { gainCreditsAmount: 1 },
    });
    const after = play(cp, action);
    expect(after.runner.credits).toBe(10);
    const bank = input.playerView.own.rig!.find((c) => c.definitionId === 366)!;
    const load = input.legalActions.find(
      (a) =>
        a.source === bank.instanceId &&
        a.type === "activated_card_ability" &&
        a.payload?.hostedCreditAddAmount === 3,
    )!;
    expect(load.costs).toEqual([{ clicks: 1 }]);
    const saved = play(cp, load);
    expect(saved.cardInstances[bank.instanceId]!.counters?.bit).toBe(3);
    expect(saved.runner.credits).toBe(9);
    expect(
      portfolio.instances.find(
        (p) =>
          p.moduleId === "runner.credit_bank" &&
          p.target?.kind === "bank" &&
          p.target.id === bank.instanceId,
      )?.moduleState,
    ).toMatchObject({
      phase: "build",
      signal: {
        priorityClass: "P4",
        actionIds: expect.arrayContaining([load.actionId]),
      },
    });
    expect(executor.moduleState).toMatchObject({
      need: {
        priorityClass: "P2",
        targetCredits: 10,
        currentCreditsAtRevalidation: 9,
        gap: 1,
      },
    });
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    [
      "9FEF-F02-JETTISON-WINDOW-D26",
      "9FEF-F03-RNZ-TARGET-D66",
      "9FEF-F03-NO-LATE-RNZ-D159",
      "9FEF-F05-RD-AFTER-KNOWN-TOP-INVALIDATED-D95",
      "9FEF-F06-HQ-PROBE-CLASSIFICATION-D109",
    ],
  );
  return checkpoint;
}
function withoutUnprotectedRemote() {
  const checkpoint = fixture(jettisonWindowD26Json);
  // Controlled HQ-window comparison: remove the unrelated unprotected
  // second Remote that now has an executable higher-priority contest.
  const state = checkpoint.engine.testOnlyGameState;
  const remote = state.corp.servers.find((server) => server.id === "r2")!;
  for (const id of remote.root.slice()) {
    removeFromAllZones(state, id);
    state.corp.hq.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    });
  }
  remote.root = [];
  checkpoint.source.kind = "synthetic_companion";
  checkpoint.engine.stateHash = hashGameState(state);
  // The six liquid credits already fund the successful-HQ-run/Jettison
  // setup. Cashing three stored credits out first would add an unnecessary prefix.
  checkpoint.expectation = {
    acceptableActions: [{ type: "start_run", targetServerId: "hq" }],
    planExecution: {
      acceptablePlanKinds: ["runner.pressure_central"],
      acceptableCapabilities: ["pressure_hq_information"],
    },
  };
  return checkpoint;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  return result;
}

function play(cp: AiDecisionCheckpointV1, action: LegalAction) {
  const before = cp.engine.testOnlyGameState;
  const state = structuredClone(before);
  state.eventLog = structuredClone(cp.engine.eventPrefix);
  expect(action.expiresAtStateVersion).toBe(before.stateVersion);
  const applied = applyAction(state, {
    matchId: before.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: before.stateVersion,
  });
  if (!applied.ok) throw new Error(applied.error.message);
  return applied.state;
}
