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
  expect(r.materialized.candidates).toHaveLength(1);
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
