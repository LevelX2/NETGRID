import {
  COMPLETION_DRAW_PREFIXES, readCompletionDrawReceipt, readPublicChroniclePart,
  type GameState, type LegalAction, type PublicEventPayload, type PublicChroniclePart,
  type CompletionDrawProfile,
} from "@netgrid/shared";

import { currentExecution } from "../../mechanics/execution-stack";

const owners = {
  maintenance: "pendingNormalMaintenanceRewards", installation: "pendingRunnerInstallationRewards",
} as const;

function rewards(state: GameState, profile: CompletionDrawProfile) {
  if (profile === "damage") {
    const frame = currentExecution(state);
    return [frame?.kind === "first_damage_draw" ? frame : undefined,
      state.pendingFirstDamageRewards?.remaining[0]];
  }
  const pending = state[owners[profile]];
  return [pending?.drawing, pending?.remaining[0]];
}

/** Publish only the already canonical public facts, with private cursor clocks removed. */
export function publicCompletionDrawContext(before: GameState, state: GameState, action: LegalAction): Pick<PublicEventPayload, "chronicleParts"> {
  const parts: PublicChroniclePart[] = [];
  for (const profile of Object.keys(COMPLETION_DRAW_PREFIXES) as CompletionDrawProfile[]) {
    for (const phase of ["result", "opened"] as const) {
      const cursor = action.completionDrawChronicle?.[profile]?.[phase];
      if (!cursor) continue;
      const facts = readCompletionDrawReceipt(action.payload ?? {}, profile, phase);
      const bound = [before, state].some(snapshot =>
        rewards(snapshot, profile).some(reward =>
          reward?.chronicle?.originStateVersion === cursor.originStateVersion &&
          reward?.chronicle?.startId === cursor.startId &&
          reward?.sourceDefinitionId === facts?.sourceDefinitionId));
      const part = readPublicChroniclePart({
        originStateVersion: cursor.originStateVersion, startId: cursor.startId, step: cursor.step,
        owner: "runner", sourceDefinitionId: facts?.sourceDefinitionId,
        status: facts?.status === "completed" ? "completed" : facts?.status === "declined" ? "declined" : "open",
        receipt: { kind: "completionDraw", profile, phase },
      });
      if (!facts || !part || !bound || cursor.lastReportedStateVersion !== state.stateVersion)
        throw Error("public_completion_draw_binding_invalid");
      parts.push(part);
    }
  }
  return parts.length ? { chronicleParts: parts } : {};
}
