import { applyAction, hashGameState, replayEvents } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import allNighterJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-82b2-01-all-nighter-rd-bonus-d5.json";
import brokerCashoutJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-82b2-02-broker-cashout-d99.json";
import earlyRdRezJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-82b2-03-rd-data-wall-rez-d57.json";
import lateRdRezJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-82b2-04-rd-fire-wall-rez-d92.json";
import vaporReadvanceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-82b2-05-vapor-no-readvance-d137.json";
import vaporRepeatJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-82b2-06-vapor-no-repeat-readvance-d161.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

const checkpoints = [
  ["All-Nighter ranks the bound bonus target", allNighterJson],
  ["Broker converts its reached value target", brokerCashoutJson],
  ["early layered R&D path rezzes Data Wall", earlyRdRezJson],
  ["Inside Job bypasses the outer Fire Wall", lateRdRezJson],
  ["Vapor Ops is not immediately re-advanced", vaporReadvanceJson],
  ["Vapor Ops does not repeat the cross-plan loop", vaporRepeatJson],
] as const;

describe("series 82b2 remediation decision checkpoints", () => {
  it.each(checkpoints)(
    "keeps %s fixture-valid and replayable",
    (_label, json) => {
      const checkpoint = fixture(json);

      const result = runAiDecisionCheckpoint(checkpoint);

      expect(result.ok, result.message).toBe(true);
      const state = checkpoint.engine.testOnlyGameState;
      state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
      const action = result.selectedAction!;
      const applied = applyAction(state, {
        matchId: state.matchId,
        side: checkpoint.actor,
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!applied.ok) throw Error(applied.error.message);
      const events = applied.state.eventLog.slice(state.eventLog.length);
      expect(events.length).toBeGreaterThan(0);
      const replay = replayEvents(state, events);
      expect(replay.ok, JSON.stringify(replay.errors)).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashGameState(applied.state));
      if (json === allNighterJson) {
        expect(applied.state.runner.clicks).toBe(state.runner.clicks);
        expect(applied.state.run?.attackedServerId).toBe("rd");
      } else if (json === brokerCashoutJson) {
        expect(applied.state.runner.credits).toBe(state.runner.credits + 12);
        expect(applied.state.runner.clicks).toBe(state.runner.clicks - 1);
      } else if (json === earlyRdRezJson) {
        expect(state.run?.attackedServerId).toBe("rd");
        expect(action.source).toBe(state.run!.approachedIceId);
        expect(applied.state.cardInstances[action.source]!.rezzed).toBe(true);
        expect(applied.state.corp.credits).toBe(state.corp.credits - 1);
      } else if (json === vaporReadvanceJson || json === vaporRepeatJson) {
        const advance = result.input.legalActions.filter(
          (a) =>
            a.type === "advance_card" &&
            state.cardInstances[a.source]?.definitionId === 559,
        );
        expect(advance).toHaveLength(1);
        const vapor = advance[0]!.source;
        expect(action.actionId).not.toBe(advance[0]!.actionId);
        expect(applied.state.cardInstances[vapor]!.advancementCounters).toBe(
          state.cardInstances[vapor]!.advancementCounters,
        );
      }
    },
  );

  it("keeps the outer Fire Wall unrezzed when Inside Job negates that encounter", () => {
    const checkpoint = fixture(lateRdRezJson);
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, result.message).toBe(true);
    const { playerView } = result.input;
    expect(playerView.run?.bypassFirstIceRemaining).toBe(true);
    const run = playerView.run;
    if (run?.position?.kind !== "ice")
      throw new Error("Expected the Fire Wall approach");
    const fireWall = playerView.servers.find(
      (server) => server.id === run.attackedServerId,
    )?.ice[run.position.iceIndex];
    expect(fireWall?.definitionId).toBe(457);
    expect(fireWall?.effectiveRezResourceExchangeQuote).toMatchObject({
      complete: false,
      reason: "current_encounter_bypassed",
    });
    const state = checkpoint.engine.testOnlyGameState;
    state.eventLog = checkpoint.engine.eventPrefix;
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: result.selectedAction!.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw new Error(applied.error.message);
    expect(applied.state.corp.credits).toBe(state.corp.credits);
    expect(
      applied.state.cardInstances[state.run!.approachedIceId!]?.rezzed,
    ).toBe(false);
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}
