import { nextApproachRezReduction } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  NextApproachRezDiscount,
  PublicNextApproachRezDiscountChange,
  IceEncounterGeometry,
} from "@netgrid/shared";

type Change = PublicNextApproachRezDiscountChange;

/** Captures an instance, never a later neighbour and never the source's continued activity. */
export function prepareNextInnerIceRezDiscount(
  state: GameState,
  sourceId: CardInstanceId,
  amount: number,
  action?: LegalAction,
  geometry?: IceEncounterGeometry,
): void {
  nextApproachRezReduction(amount);
  const run = state.run;
  const source = state.cardInstances[sourceId];
  const server = state.corp.servers.find((s) => s.ice.includes(sourceId));
  if (
    !run ||
    run.encounteredIceId !== sourceId ||
    !source ||
    (!server && geometry?.kind !== "temporary")
  )
    throw Error("next_approach_rez_discount_source_invalid");
  const targetId = server?.ice[server.ice.indexOf(sourceId) - 1];
  if (!targetId || !server) {
    appendChange(action, {
      status: "no_target",
      sourceDefinitionId: source.definitionId,
      serverId: server?.id ?? run.attackedServerId,
      amount,
    });
    return;
  }
  const record: NextApproachRezDiscount = {
    sourceCardInstanceId: sourceId,
    sourceDefinitionId: source.definitionId,
    targetIceId: targetId,
    serverId: server.id,
    runId: run.runId,
    createdAtStateVersion: state.stateVersion,
    amount,
  };
  (run.nextApproachRezDiscounts ??= []).push(record);
  appendChange(action, publicChange(state, record, "prepared"));
}

/** Current approach only. All rez callers and paid continuations read the same facts. */
export function currentNextApproachRezDiscounts(
  state: GameState,
  targetId: CardInstanceId,
  requireUnrezzed = true,
): NextApproachRezDiscount[] {
  const run = state.run;
  const target = state.cardInstances[targetId];
  if (
    !run ||
    run.phase !== "approach_ice" ||
    run.approachedIceId !== targetId ||
    !target ||
    target.controller !== "corp" ||
    (requireUnrezzed && target.rezzed) ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverIce"
  )
    return [];
  const serverId = target.zone.serverId;
  return (run.nextApproachRezDiscounts ?? []).filter(
    (r) =>
      r.runId === run.runId &&
      r.targetIceId === targetId &&
      r.serverId === serverId &&
      state.corp.servers.some(
        (s) => s.id === r.serverId && s.ice.includes(targetId),
      ),
  );
}

/** Called only after committed payment, also for free/effect-driven rezzes. */
export function consumeNextApproachRezDiscounts(
  state: GameState,
  targetId: CardInstanceId,
  action?: LegalAction,
): void {
  const records = currentNextApproachRezDiscounts(state, targetId, false);
  if (!records.length) return;
  // Read-only conditional rez projections pass no action and publish no payment result.
  let applied = action
    ? nextApproachRezReduction(action.payload?.nextApproachRezDiscountApplied)
    : 0;
  for (const record of records) {
    const used = Math.min(applied, record.amount);
    applied -= used;
    appendChange(action, {
      ...publicChange(state, record, "consumed"),
      applied: used,
    });
  }
  remove(state, (r) => records.includes(r));
}

/** The next approach is spent even if no rez happened, or the target was already rezzed. */
export function expireNextApproachRezDiscounts(
  state: GameState,
  targetId: CardInstanceId | undefined,
  action?: LegalAction,
): void {
  const records = (state.run?.nextApproachRezDiscounts ?? []).filter(
    (r) => targetId === undefined || r.targetIceId === targetId,
  );
  for (const record of records)
    appendChange(
      action,
      publicChange(
        state,
        record,
        targetId === undefined ? "run_ended" : "approach_ended",
      ),
    );
  remove(state, (r) => records.includes(r));
}

/** Real installation loss invalidates the target; source loss does not cancel a resolved effect. */
export function removeNextApproachRezDiscountTarget(
  state: GameState,
  targetId: string,
): void {
  remove(state, (r) => r.targetIceId === targetId);
}

function remove(
  state: GameState,
  predicate: (r: NextApproachRezDiscount) => boolean,
): void {
  const run = state.run;
  if (!run?.nextApproachRezDiscounts) return;
  run.nextApproachRezDiscounts = run.nextApproachRezDiscounts.filter(
    (r) => !predicate(r),
  );
  if (!run.nextApproachRezDiscounts.length) delete run.nextApproachRezDiscounts;
}

export function publicChange(
  state: GameState,
  record: NextApproachRezDiscount,
  status: Change["status"],
): Change {
  const server = state.corp.servers.find((s) =>
    s.ice.includes(record.targetIceId),
  );
  const target = state.cardInstances[record.targetIceId];
  return {
    status,
    sourceDefinitionId: record.sourceDefinitionId,
    serverId: server?.id ?? record.serverId,
    ...(server ? { iceIndex: server.ice.indexOf(record.targetIceId) } : {}),
    ...(target?.rezzed ? { targetDefinitionId: target.definitionId } : {}),
    amount: record.amount,
  };
}

function appendChange(action: LegalAction | undefined, change: Change): void {
  if (!action) return;
  const changes = readNextApproachRezDiscountChanges(
    action.payload?.nextApproachRezDiscountChangesJson,
  );
  action.payload = {
    ...action.payload,
    nextApproachRezDiscountChangesJson: JSON.stringify([...changes, change]),
  };
}

export function readNextApproachRezDiscountChanges(value: unknown): Change[] {
  if (value === undefined) return [];
  if (typeof value !== "string")
    throw Error("next_approach_rez_public_result_invalid");
  const rows: unknown = JSON.parse(value);
  if (!Array.isArray(rows))
    throw Error("next_approach_rez_public_result_invalid");
  for (const row of rows) {
    if (
      !row ||
      typeof row !== "object" ||
      ![
        "prepared",
        "no_target",
        "consumed",
        "approach_ended",
        "run_ended",
        "target_left",
      ].includes(row.status) ||
      !Number.isSafeInteger(row.sourceDefinitionId) ||
      typeof row.serverId !== "string" ||
      (row.iceIndex !== undefined &&
        (!Number.isSafeInteger(row.iceIndex) || row.iceIndex < 0)) ||
      (row.targetDefinitionId !== undefined &&
        !Number.isSafeInteger(row.targetDefinitionId)) ||
      Object.keys(row).some(
        (key) =>
          ![
            "status",
            "sourceDefinitionId",
            "serverId",
            "iceIndex",
            "targetDefinitionId",
            "amount",
            "applied",
          ].includes(key),
      )
    )
      throw Error("next_approach_rez_public_result_invalid");
    nextApproachRezReduction(row.amount);
    if (row.status === "consumed" || row.applied !== undefined)
      nextApproachRezReduction(row.applied);
  }
  return rows as Change[];
}
