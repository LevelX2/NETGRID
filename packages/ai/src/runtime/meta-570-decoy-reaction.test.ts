import { afterEach, expect, it } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import { projectRunnerRunActions } from "../actions/run-action-projection";
import { runnerExposeInformationSignals } from "../runner/expose-information/expose-information-signals";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import {
  decoyPosition,
  releaseRunWindowFixtures,
} from "../test-fixtures/morph-access-decoy.native.test-support";

afterEach(releaseRunWindowFixtures);
it.each([false, true])(
  "exposes the actual approached ICE and continues the controlled native event Run without another Run (DTO=%s)",
  (dto) => {
    const f = decoyPosition();
    // Controlled native entry: the subject is the approach reaction, not the
    // independent main-window ranking of this event against all other Runs.
    const entry = f.decide(
      "runner",
      dto,
      (a) =>
        a.type === "play_event" &&
        a.source === f.event &&
        a.payload?.serverId === "r1",
    );
    expect(entry.action).toMatchObject({ type: "play_event", source: f.event });
    f.applyDecision(entry);
    const runId = f.state.run?.runId;
    expect(runId).toBeDefined();
    expect(f.state.run?.eventApproachIceExposeBeforeRez).toBe(true);
    let exposed = false;
    const turn = f.state.turnSerial;
    for (let n = 0; n < 32 && f.state.run; n++) {
      expect(f.state.run.runId).toBe(runId);
      expect(f.state.turnSerial).toBe(turn);
      const beforeInput = f.input(undefined, dto);
      if (
        beforeInput.legalActions.some(
          (a) => a.payload?.approachIceExposeDecision === "expose",
        )
      ) {
        expect(
          runnerExposeInformationSignals(
            beforeInput,
            [],
            residentPlanPortfolioSnapshot(beforeInput),
          ),
        ).toHaveLength(1);
        expect(() =>
          runnerExposeInformationSignals(beforeInput, [], undefined),
        ).toThrow("window_origin_missing");
      }
      const current = f.decide(
        f.state.pendingChoice?.side ?? f.state.activeSide,
        dto,
      );
      expect(current.action.type).not.toBe("start_run");
      if (current.action.payload?.approachIceExposeDecision === "expose") {
        expect(exposed).toBe(false);
        expect(projectRunnerRunActions({ input: current.input })).toEqual([]);
        const position = current.input.playerView.run!.position!;
        expect(position).toMatchObject({
          kind: "ice",
          serverId: "r1",
          iceIndex: 0,
        });
        const target = current.input.playerView.servers.find(
          (s) => s.id === position.serverId,
        )!.ice[position.kind === "ice" ? position.iceIndex : -1]!;
        expect(target.known).toBe(false);
        expect(target.definitionId).toBeUndefined();
        expect(current.action.payload.iceId).toBe(f.ice);
        expect(
          current.decision.decisionDebug?.planFirstDecision?.selectedPlan
            ?.moduleId,
        ).toBe("runner.expose_information");
        f.applyDecision(current);
        const nativeIce = f.state.cardInstances[f.ice]!;
        expect(f.state.corp.servers.find((s) => s.id === "r1")!.ice[0]).toBe(f.ice);
        expect(nativeIce.publicInstallation).toBeDefined();
        expect(nativeIce.publicInstallation).not.toBe(f.ice);
        expect(
          getPlayerView(f.state, "runner").servers.find((s) => s.id === "r1")!.ice[0],
        ).toMatchObject({
          instanceId: nativeIce.publicInstallation,
          definitionId: nativeIce.definitionId,
          known: true,
        });
        exposed = true;
      } else f.applyDecision(current);
    }
    expect(exposed).toBe(true);
    expect(f.state.run).toBeUndefined();
    expect(f.state.winner).toBe("runner");
    f.replay();
  },
);
