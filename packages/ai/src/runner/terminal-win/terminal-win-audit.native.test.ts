import {
  franchisePosition,
  finishTurn,
} from "../../../../../tests/cards/employee-owned-franchise/fixture";
import { runnerTerminalWinSignals } from "./terminal-win-signals";
import { getLegalActions } from "@netgrid/engine";
import { expect, it } from "vitest";
import { createRunnerTerminalWinModule } from "./terminal-win-plan-module";
import {
  nativeRunnerAuditState,
  nativeRunnerAuditFrame,
  runnerAuditContext,
  auditMaterialization,
  applyNativeAuditAction,
} from "../../test-fixtures/runner-plan-audit.test-support";
it("does not certify a current end-turn offer as a terminal win while Corp R&D remains nonempty", () => {
  const state = nativeRunnerAuditState();
  state.runner.clicks = 0;
  const f = nativeRunnerAuditFrame(state),
    end = f.actionCandidates.find((c) => c.actionType === "end_turn")!;
  expect(f.input.playerView.opponent.deckCount).toBeGreaterThan(0);
  const r = auditMaterialization(
    createRunnerTerminalWinModule(),
    runnerAuditContext(f, {
      terminalWins: [
        {
          terminalId: "controlled-stale-proof",
          semanticActionTypes: [end.semanticActionType],
          actionIds: [end.actionId],
          terminalCondition: "corp_empty_rd_mandatory_draw",
          evidenceCode: "controlled_stale_empty_rd",
        },
      ],
    }),
  );
  expect(r.assessment.readiness).toBe("blocked");
  expect(r.materialized.candidates).toHaveLength(0);
});

it("keeps the positive native empty-R&D terminal proof through the actual mandatory draw", () => {
  let state = nativeRunnerAuditState();
  state.runner.clicks = 0;
  for (const id of state.corp.rd.splice(0)) {
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  const f = nativeRunnerAuditFrame(state),
    end = f.actionCandidates.find((c) => c.actionType === "end_turn")!;
  const r = auditMaterialization(
    createRunnerTerminalWinModule(),
    runnerAuditContext(f, {
      terminalWins: [
        {
          terminalId: "controlled-current-proof",
          semanticActionTypes: [end.semanticActionType],
          actionIds: [end.actionId],
          terminalCondition: "corp_empty_rd_mandatory_draw",
          evidenceCode: "current_empty_rd",
        },
      ],
    }),
  );
  expect(r.assessment.readiness).toBe("executable_now");
  expect(r.materialized.candidates.map((entry) => entry.candidate.actionId)).toEqual([
    end.actionId,
  ]);
  expect(r.materialized.step.endsGame).toBeUndefined();
  const foreign = {
    ...f.input,
    legalActions: f.input.legalActions.map((a) =>
      a.actionId === end.actionId ? { ...a, source: "card-effect" } : a,
    ),
  };
  expect(r.module.materialize(
    r.instance, r.assessment as never,
    runnerAuditContext({ ...f, input: foreign }, {}),
  ).candidates).toHaveLength(0);
  state = applyNativeAuditAction(
    state,
    f.input.legalActions.find((a) => a.actionId === end.actionId)!,
  );
  if (!state.winner) {
    const draw = getLegalActions(state, "corp").find(
      (a) => a.type === "mandatory_draw",
    )!;
    state = applyNativeAuditAction(state, draw);
  }
  expect(state.winner).toBe("runner");
});

it.each([
  { emptyRd: true, counters: 6, forced: false },
  { emptyRd: true, counters: 1, forced: false },
  { emptyRd: true, counters: 0, forced: true },
  { emptyRd: false, counters: 0, forced: false },
])(
  "certifies empty R&D only without a visible draw deferral: %j",
  (scenario) => {
    const { id, beforeStart } = franchisePosition({
      emptyRd: scenario.emptyRd,
    });
    beforeStart.cardInstances[id]!.counters = { franchise: scenario.counters };
    beforeStart.runner.clicks = 0;
    const f = nativeRunnerAuditFrame(beforeStart);
    const end = f.actionCandidates.find(
      (candidate) => candidate.actionType === "end_turn",
    )!;
    expect(end).toBeDefined();
    const scoreIndex = beforeStart.corp.scoreArea.indexOf(id);
    expect(scoreIndex).toBeGreaterThanOrEqual(0);
    expect(beforeStart.cardInstances[id]!.definitionId).toBe(1104);
    const publicCard = f.input.playerView.opponent.scoreArea.find(
      (card) => card.instanceId === `corp-score-${scoreIndex + 1}`,
    );
    expect(publicCard?.known).toBe(true);
    expect(publicCard?.definitionId).toBe(1104);
    expect(publicCard?.counters?.franchise ?? 0).toBe(scenario.counters);
    const actual = runnerTerminalWinSignals(f.input, f.actionCandidates, []);
    expect(
      actual.some(
        (signal) => signal.terminalCondition === "corp_empty_rd_mandatory_draw",
      ),
    ).toBe(scenario.forced);
    const materialized = auditMaterialization(
      createRunnerTerminalWinModule(),
      runnerAuditContext(f, {
        terminalWins: [
          {
            terminalId: "retained-empty-rd",
            semanticActionTypes: [end.semanticActionType],
            actionIds: [end.actionId],
            terminalCondition: "corp_empty_rd_mandatory_draw",
            evidenceCode: "retained_empty_rd",
          },
        ],
      }),
    );
    expect(materialized.materialized.candidates.map((entry) => entry.candidate.actionId)).toEqual(
      scenario.forced ? [end.actionId] : [],
    );
    const next = finishTurn(beforeStart);
    if (scenario.counters > 0) {
      expect(next.pendingChoice?.sourceCardInstanceId).toBe(id);
      expect(
        next.pendingChoice?.options.some((option) => option.id === "skip"),
      ).toBe(true);
    }
  },
);
