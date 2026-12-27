import type {
  CardDefinitionId, CardInstanceId, GameState, LegalAction, PublicEventPayload,
} from "@netgrid/shared";

type Continuation = NonNullable<GameState["pendingTraceHardwareWreckerContinuation"]>;
type Receipt = NonNullable<PublicEventPayload["traceHardware"]>;

// The action can be resumed on a different choice. Only the resolving
// transition receives a result. An outstanding hit travels on its packet.
const receipts = new WeakMap<GameState, Receipt>();

export function recordHardwareTrace(state: GameState, receipt: Receipt) {
  receipts.set(state, receipt);
}

// A protection payment can consume just the hardware, leaving its hosted
// program to a later decision. Bind the exact target at the time of payment.
export function recordTraceHardwarePrevention(
  state: GameState,
  protectedIds: readonly CardInstanceId[],
  protectionSourceDefinitionId: CardDefinitionId,
) {
  const pending = state.pendingTraceHardwareWreckerContinuation;
  if (pending?.stage !== "trash_prevention" || pending.trashReported ||
      !protectedIds.includes(pending.targetHardwareId)) return;
  recordHardwareTrace(state, {
    ...pending.origin,
    step: "prevented",
    targetDefinitionId: pending.publicTargetDefinitionId,
    protectionSourceDefinitionId,
    damagePending: true,
  });
  pending.trashReported = true;
}

export function hardwareOutcome(
  state: GameState,
  action: LegalAction,
  continuation: Continuation,
): Receipt {
  const { origin } = continuation;
  if (state.winner) return { ...origin, step: "stopped" };
  if (continuation.stage === "select_hardware")
    return { ...origin, step: "noTarget", damagePending: true };
  const paid = receipts.get(state);
  if (paid?.step === "prevented") return paid;
  if (continuation.trashReported)
    return { ...origin, step: "damage", damagePending: true };

  // Counts may include hosted programs. Inspect the chosen hardware before
  // damage can discard a card that just returned to the Runner's grip.
  const { targetHardwareId, publicTargetDefinitionId: targetDefinitionId } = continuation;
  const result = { ...origin, targetDefinitionId, damagePending: true };
  if (state.runner.heap.includes(targetHardwareId)) return { ...result, step: "trashed" };

  const prevented = state.runner.rig.hardware.includes(targetHardwareId);
  const effectKind = prevented
    ? "prohibit_installed_runner_trash"
    : "return_installed_hardware_instead_of_trash";
  const source = action.resolvedEffects?.find(effect =>
    effect.kind === effectKind && (effect.targetCardDefinitionId ?? null) === targetDefinitionId,
  )?.sourceDefinitionId;
  if (!source) throw Error("trace_hardware_protection_source_missing");
  return {
    ...result,
    step: prevented ? "prevented" : "returned",
    protectionSourceDefinitionId: source,
  };
}

export function publicHardwareTrace(
  previous: GameState,
  state: GameState,
  action: LegalAction,
): Pick<PublicEventPayload, "traceHardware" | "damageCannotBePrevented"> | undefined {
  const traceHardware = receipts.get(state);
  if (traceHardware) return { traceHardware };
  const event = previous.imminentEvent;
  const origin = event?.traceHardwareOrigin;
  if (!event || !origin) return;
  if (event.eventType === "runner_installed_trash" &&
      action.payload?.imminentEventId === event.eventId && action.payload.eventModificationDecision)
    return { traceHardware: { ...origin, step: "protectionDecision" } };
  if (event.eventType === "damage" && action.payload?.damageResolved === true)
    return { traceHardware: { ...origin, step: "damage", damagePending: false }, damageCannotBePrevented: true };
}
