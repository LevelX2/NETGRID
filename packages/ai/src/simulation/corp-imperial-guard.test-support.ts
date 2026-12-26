import { publicInstallationOf } from "../../../engine/src/game/state/public-installation";
import { runnerInstalledCardIds } from "../../../engine/src/game/state/card-server-lookup";
import {
  applyAction,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { expect } from "vitest";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../evaluation/decision-checkpoints/runtime-checkpoint";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import type { CorpStrategyBatch } from "../simulation";
import type { AiSimulationDecisionCheckpointCapture } from "./ai-simulation-config";
import { requireCorpDomain } from "./corp-ice-competition";
import { simulationEngineRuntimeOptions } from "./engine-selection";

// Reuse the C1 recorder run. Checkpoints are taken immediately before each
// decision, so the commitment created at 53 is visible in the capture at 54.
export function imperialGuardStudy() {
  const cases = new Map<
    number,
    {
      frame: AiSimulationDecisionCheckpointCapture;
      memory: ReturnType<typeof exportAiRuntimeCheckpoint>;
    }
  >();
  const checkpoints = {
    actionIndices: [53, 54, 55],
    capture(frame: AiSimulationDecisionCheckpointCapture) {
      cases.set(frame.actionIndex, {
        frame,
        memory: exportAiRuntimeCheckpoint(
          frame.input,
          frame.deckSnapshot.deckSnapshotId,
        ),
      });
    },
  };

  function decide(credits: number, clicks: number, removeInterface = false) {
    const { frame, memory } = cases.get(53)!;
    const state = structuredClone(frame.state);
    state.corp.credits = credits;
    state.corp.clicks = clicks;
    if (removeInterface) {
      const visible = frame.input.playerView.opponent.rig!.filter(
        (c) => c.known && c.definitionId === 351,
      );
      expect(visible).toHaveLength(1);
      const native = runnerInstalledCardIds(state).filter((id) =>
        state.cardInstances[id]!.definitionId === 351 &&
        publicInstallationOf(state, id) === visible[0]!.instanceId,
      );
      expect(native).toHaveLength(1);
      const id = native[0]!;
      expect(state.cardInstances[id]).toMatchObject({
        owner: "runner", controller: "runner", definitionId: 351,
      });
      removeFromAllZones(state, id);
      state.runner.heap.unshift(id);
      Object.assign(state.cardInstances[id]!, {
        faceup: true,
        rezzed: false,
        zone: { side: "runner", zone: "heap" },
      });
    }
    expect(validateGameState(state).ok).toBe(true);
    const scope = frame.input.decisionId.split(":")[0]!;
    releaseAiMatchRuntime(scope);
    try {
      restoreAiRuntimeCheckpoint(
        frame.input,
        frame.deckSnapshot.deckSnapshotId,
        memory,
        { preserveLiveCommitment: true },
      );
      const input = buildAiDecisionInput(state, "corp", {
        difficulty: "hard",
        decisionId: frame.input.decisionId,
        actionNumber: frame.actionIndex,
        ownDeckSnapshot: frame.deckSnapshot,
        corpRankingProbe: {},
      });
      const probe: CorpAgendaProbe = { strategy: {} };
      const decision = chooseAiAction(input, {
        ...simulationEngineRuntimeOptions(state, "corp"),
        corpAgendaProbe: probe,
      });
      const domain = requireCorpDomain(probe.strategy!);
      const head = domain.search.heads.find(
        (h) => h.candidate === domain.search.selected,
      )!;
      expect(probe.resolution).toMatchObject({
        kind: "plan",
        candidateId: head.candidate,
      });
      expect(decision.actionId).toBe(head.actionId);
      return { domain, head };
    } finally {
      releaseAiMatchRuntime(scope);
    }
  }

  function verify(batch: CorpStrategyBatch) {
    const credit = batch.creditUses.find((x) => x.index === 53)!;
    const request = credit.uses.find((u) => u.candidate === credit.applied)!;
    const ice = request.ice!;
    const { frame, memory } = cases.get(54)!;
    expect(frame.state.cardInstances[ice]!.definitionId).toBe(16);
    const gain = memory.residentPlanPortfolio!.turnPlanCommitment!;
    expect(gain.phases).toMatchObject([
      {
        root: { moduleId: "corp.defend_servers" },
        supportLeaves: [
          { moduleId: "corp.economy", parentNeedId: request.parent!.need },
        ],
        nodes: [
          {
            invocation: {
              semanticActionType: "economy.gain_credit",
              boundTargets: [],
            },
          },
        ],
      },
    ]);
    const install =
      cases.get(55)!.memory.residentPlanPortfolio!.turnPlanCommitment!;
    expect(install.predecessorCommitmentId).toBeUndefined();
    expect(install.commitmentId).not.toBe(gain.commitmentId);
    expect(install).toMatchObject({
      sequenceRootPlanInstanceId: gain.sequenceRootPlanInstanceId,
      phases: [
        {
          nodes: [
            {
              invocation: {
                semanticActionType: "install.card",
                sourceCardInstanceId: ice,
                boundTargets: [
                  { slotId: "server", values: [{ kind: "server", id: "rd" }] },
                ],
              },
            },
          ],
        },
        {
          root: { moduleId: "corp.hand_and_agenda_management" },
          nodes: [
            {
              invocation: {
                semanticActionType: "install.card",
                boundTargets: [
                  { slotId: "server", values: [{ kind: "server", id: "hq" }] },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(
      batch.study.agendaWindows.find((w) => w.actionIndex === 55),
    ).toMatchObject({
      actionType: "gain_credit",
      resolution: { continuation: false, replan: "phase_entry_invalid" },
    });
    const after = batch.windows.find((w) => w.index === 54)!.domain!;
    expect(after.search.selected).toBe(credit.next!.resolution!.candidate);
    expect(after.resources.services.map((s) => s.fort)).toEqual(
      expect.arrayContaining(["hq", "rd"]),
    );
    for (const credits of [2, 3]) {
      for (const clicks of [3, 2]) {
        const { domain, head } = decide(credits, clicks);
        expect(domain.central).toMatchObject({
          target: "rd",
          hq: { access: 1 },
          rd: { access: 2 },
        });
        expect(domain.final).toMatchObject([
          { phase: "install_agenda", feasible: false },
        ]);
        const rd = domain.legalIce.find(
          (a) => a.ice === ice && a.fort === "rd",
        )!;
        const route = domain.resources.initialCenters.find(
          (r) => r.actionId === rd.actionId,
        )!;
        expect(route.assessment).toMatchObject({
          progress: "agenda_capacity_defense_conversion",
          rezGap: 11 - credits,
          budget: { effect: "no_progress", funded: false },
        });
        expect(
          domain.exclusions.filter((x) => x.actionId === rd.actionId),
        ).toEqual(
          clicks === 3
            ? [{ actionId: rd.actionId, reason: "score_precedes_capacity" }]
            : [],
        );
        if (clicks === 3) expect(head.need).toBe(request.parent!.need);
        else expect(head.actionId).toBe(rd.actionId);
      }
    }
    const without = decide(3, 2, true);
    expect(without.domain.central).toMatchObject({
      target: "hq",
      rd: { access: 1 },
    });
    expect(without.domain.legalIce).toContainEqual({
      actionId: without.head.actionId,
      ice,
      fort: "hq",
    });

    // Keep the last credit click identical. Only the starting cash and
    // installation target vary. Re-read legal actions at every step.
    for (const fort of ["hq", "rd"]) {
      for (const cash of [3, 9, 10]) {
        let s = structuredClone(frame.state);
        s.corp.credits = cash;
        for (const type of [
          "install_card",
          "gain_credit",
          "end_turn",
          "start_run",
        ] as const) {
          const side = type === "start_run" ? "runner" : "corp";
          const choices = getLegalActions(s, side).filter(
            (a) =>
              a.type === type &&
              (type !== "install_card" || a.source === ice) &&
              ((type !== "install_card" && type !== "start_run") ||
                a.payload?.serverId === fort),
          );
          expect(choices).toHaveLength(1);
          const action = choices[0]!;
          if (type === "install_card")
            expect(action.payload).toMatchObject({
              postInstallRezQuoteComplete: true,
              postInstallRezQuoteFinalCredits: 10,
            });
          const result = applyAction(s, {
            matchId: s.matchId,
            side,
            actionId: action.actionId,
            clientKnownStateVersion: s.stateVersion,
          });
          if (!result.ok) throw Error(result.error.message);
          s = result.state;
          expect(validateGameState(s).ok).toBe(true);
        }
        expect(s.corp.credits).toBe(cash);
        expect(s.corp.hq).toHaveLength(5);
        const legal = getLegalActions(s, "corp");
        expect(
          legal.some((a) => a.type === "rez_ice" && a.source === ice),
        ).toBe(cash === 10);
        if (cash < 10)
          expect(legal.map((a) => a.type)).toEqual(["decline_rez"]);
      }
    }
  }
  return { checkpoints, verify };
}
