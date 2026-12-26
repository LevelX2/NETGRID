import { expect } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { createAiGameSimulator } from "./ai-game-simulator";
import type { AiSimulationConfig } from "./ai-simulation-config";

// These Corp probes require a particular board. Let the current Runner play
// all reactions, choices and subsequent turns except the named setup clicks.
const openings = {
  // Preserve the Runner's setup for the multi-fort last-click comparison.
  openingScope: [{ server: "archives", actionIndex: 83 }],
  // Defer the Runner's installation to the fourth click of the next
  // turn. The intervening Corp rez shifts the last click to index 137.
  openingScopeFunded: [
    { server: "archives", actionIndex: 83 },
    { gainCredit: true, actionIndex: 120 },
    { gainCredit: true, actionIndex: 129 },
    { gainCredit: true, actionIndex: 130 },
    { gainCredit: true, actionIndex: 131 },
  ],
  hqFirst: ["hq"],
  firstFort: ["rd", "mantis"],
  hqStop: ["rd", "contacts", "installUplink", "useUplink"],
  hqFunding: ["rd", "contacts", "installUplink", "useUplink", "useUplink"],
  reusableFort: ["rd", "r1"],
  fundingDeadline: ["rd", "installKrash", "r1"],
} as const;
export type CorpProbeOpening = keyof typeof openings;
type Click = (typeof openings)[CorpProbeOpening][number];
const uplink = 274;

function setupAction(input: AiDecisionInput, step: Click) {
  const { own } = input.playerView;
  const actions = input.legalActions;
  if (typeof step === "object" && "gainCredit" in step)
    return actions.filter((a) => a.type === "gain_credit");
  if (
    typeof step === "object" ||
    step === "rd" ||
    step === "r1" ||
    step === "hq"
  )
    return actions.filter(
      (a) =>
        a.type === "start_run" &&
        a.payload?.serverId === (typeof step === "object" ? step.server : step),
    );
  if (step === "useUplink")
    return actions.filter(
      (a) =>
        a.type === "activated_card_ability" &&
        own.rig?.some(
          (c) => c.instanceId === a.source && c.definitionId === uplink,
        ) &&
        a.payload?.runServerId === "archives" &&
        a.payload?.accessServerId === "hq",
    );
  // Take the first physical copy in the Runner's own grip, then require
  // exactly one legal command for that copy.
  const definition = {
    mantis: 311,
    contacts: 309,
    installUplink: uplink,
    installKrash: 251,
  }[step];
  const source = own.gripOrHq.find((c) => c.definitionId === definition);
  const type =
    step === "installUplink" || step === "installKrash"
      ? "install_card"
      : "play_event";
  return actions.filter(
    (a) => source && a.type === type && a.source === source.instanceId,
  );
}

export function simulateCorpProbe(
  config: AiSimulationConfig,
  opening: CorpProbeOpening,
) {
  const steps = openings[opening];
  let used = 0;
  const simulator = createAiGameSimulator({
    chooseDecisionForSimulation(side, input, settings) {
      const step = steps[used];
      if (
        side !== "runner" ||
        !step ||
        (typeof step === "object" && input.actionNumber !== step.actionIndex) ||
        input.playerView.timingPoint !== "runner_action.main" ||
        input.playerView.own.clicks === 0
      )
        return chooseAiAction(input, settings.aiDecisionRuntimeOptions);
      const matches = setupAction(input, step);
      expect(
        matches,
        `${opening} / ${step} at ${input.actionNumber}`,
      ).toHaveLength(1);
      const { actionId } = matches[0]!;
      used++;
      return {
        actionId,
        reasonCode: "test.corp_probe.runner_setup",
        explanation:
          typeof step === "object"
            ? "server" in step
              ? step.server
              : "gain_credit"
            : step,
        consideredActionIds: [actionId],
        fallbackUsed: false,
      };
    },
    simulationSideUsesSemanticRuntime: () => true,
    runnerHandUseDiagnosticsForSimulationAction: () => ({}),
    runnerReserveDiagnosticsForSimulationAction: () => ({}),
    runnerCentralPressureDiagnosticsForSimulationAction: () => ({}),
    runnerBreakerCoverageDiagnosticsForSimulationAction: () => ({}),
    runnerEconomySetupDiagnosticsForSimulationAction: () => ({}),
    tagPunishWindowDiagnosticsForSimulationAction: () => ({}),
    corpFutureRunIceDiagnosticsForSimulationAction: () => ({}),
    qualityTagsForAction: () => [],
  });
  const result = simulator.simulateAiGame({
    ...config,
    replayPolicy: "always",
  });
  expect(used, `Incomplete Runner setup for ${opening}`).toBe(steps.length);
  return result;
}
