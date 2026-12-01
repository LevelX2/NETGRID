import type { GameState, LegalAction } from "@netgrid/shared";
import { addCardCounter } from "../state/turn-flags-counters";
import {
  appendPublicCounterMutation,
  installedCorpPosition,
  publicCounterMutation,
} from "../counters/public-counter-mutations";

/** Consumed once at run end; target departure cancels its records, source departure does not. */
export function resolveRunEndIceCounters(
  state: GameState,
  action?: LegalAction,
): void {
  const run = state.run;
  if (!run) return;
  for (const record of run.runEndIceCounters ?? []) {
    const target = state.cardInstances[record.targetIceId];
    if (
      record.runId !== run.runId ||
      !target ||
      target.definitionId !== record.targetDefinitionId ||
      target.zone.side !== "corp" ||
      target.zone.zone !== "serverIce" ||
      !state.corp.servers.some((s) => s.ice.includes(record.targetIceId))
    )
      throw Error("RUN_END_ICE_COUNTER_BINDING_INVALID");
    const before = target.counters?.[record.counterType] ?? 0;
    addCardCounter(
      state,
      record.targetIceId,
      record.counterType,
      record.amount,
    );
    if (action) {
      const scope = installedCorpPosition(state, record.targetIceId);
      if (!scope) throw Error("RUN_END_ICE_COUNTER_POSITION_MISSING");
      appendPublicCounterMutation(
        action,
        publicCounterMutation({
          operation: "add",
          counterType: record.counterType,
          scope,
          before,
          after: before + record.amount,
        }),
      );
    }
  }
  delete run.runEndIceCounters;
}
