import * as ai from "@netgrid/ai";
import { getPlayerView } from "@netgrid/engine";
import { afterEach, expect, it, vi } from "vitest";
import {
  InMemoryMatchStorage,
  MultiplayerService,
  type AiDecisionHistoricalAudit,
} from "./multiplayer";

const services: MultiplayerService[] = [];
afterEach(() => {
  for (const service of services.splice(0)) service.closeStorage();
  vi.restoreAllMocks();
});

it.each(["summary", "detailed"] as const)(
  "captures %s traces from the actual decision input without rebuilding quotes",
  async (aiTraceMode) => {
    const builder = vi.spyOn(ai, "buildAiDecisionInput");
    const inputs: ai.AiDecisionInputWithDeckCapabilities[] = [];
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      tokenSalt: "ai-trace-input-reuse",
      buildAiDecisionInput: (...args) => {
        const input = ai.buildAiDecisionInput(...args);
        inputs.push(structuredClone(input));
        return input;
      },
    });
    services.push(service);
    const created = await service.createMatch({
      hostSide: "runner",
      mode: "ai_vs_ai",
      aiTraceMode,
      seed: "ai-trace-input-reuse",
    });
    for (let step = 0; step < 6; step += 1) {
      builder.mockClear();
      inputs.length = 0;
      const result = await service.advanceAi({
        matchId: created.matchId,
        side: "runner",
        sessionToken: created.hostSessionToken,
        mode: "single_step",
      });
      expect(result.ok).toBe(true);
      expect(builder).toHaveBeenCalledTimes(1);
      expect(inputs).toHaveLength(1);
      const input = inputs[0]!;
      const record = (await service.loadForTest(created.matchId))!;
      const trace = record.aiDecisionTraces!.at(-1)!;
      const audit = trace.traceJson
        .historicalAudit as AiDecisionHistoricalAudit;
      expect(audit.beliefState).toMatchObject({
        actor: input.side,
        stateVersion: input.playerView.stateVersion,
        invariantSignature: ai.beliefStateInvariantSignature(
          ai.reconstructBeliefState(input),
        ),
      });
      expect(audit.checkpointCapture).toMatchObject({
        provenance: "persisted_at_decision",
        actor: input.side,
        stateVersion: input.playerView.stateVersion,
        validation: {
          sideSafeInput: true,
          inputMatchesActor: true,
          humanPrivateHandExcluded: true,
        },
      });
      expect(
        audit.legalActions.actions.some(
          (action: { actionId: string }) =>
            action.actionId === trace.selectedActionId,
        ),
      ).toBe(true);
    }
  },
);

it.each(["match", "side", "version", "viewSide"] as const)(
  "rejects a decision input whose %s binding changes before capture",
  async (binding) => {
    let changeBinding = false;
    let sourceState: NonNullable<
      Awaited<ReturnType<MultiplayerService["loadForTest"]>>
    >["gameState"];
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      tokenSalt: "ai-trace-input-binding",
      chooseAiAction: (input, options) => {
        const decision = ai.chooseAiAction(input, options);
        if (changeBinding) {
          if (binding === "match") input.matchId = "different-match";
          if (binding === "side")
            input.side = input.side === "corp" ? "runner" : "corp";
          if (binding === "version") input.playerView.stateVersion += 1;
          if (binding === "viewSide") {
            if (!sourceState) throw new Error("Missing authoritative fixture");
            input.playerView = getPlayerView(
              sourceState,
              input.side === "corp" ? "runner" : "corp",
            );
          }
        }
        return decision;
      },
    });
    services.push(service);
    const created = await service.createMatch({
      hostSide: "runner",
      mode: "ai_vs_ai",
      aiTraceMode: "detailed",
      seed: "ai-trace-input-binding",
    });
    const before = (await service.loadForTest(created.matchId))!;
    sourceState = before.gameState;
    changeBinding = true;
    await expect(
      service.advanceAi({
        matchId: created.matchId,
        side: "runner",
        sessionToken: created.hostSessionToken,
        mode: "single_step",
      }),
    ).rejects.toThrow("ai_trace_belief_input_binding_mismatch");
    const after = (await service.loadForTest(created.matchId))!;
    expect(after.gameState).toEqual(before.gameState);
    expect(after.aiDecisionTraces).toEqual(before.aiDecisionTraces);
  },
);
