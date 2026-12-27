import type {
  CardDefinitionId, CardInstanceId, GameState, LegalAction, PublicEventPayload,
} from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";

type Continuation = NonNullable<GameState["pendingTraceHardwareWreckerContinuation"]>;
type Receipt = NonNullable<PublicEventPayload["traceHardware"]>;

// The action can be resumed on a different choice. Only the resolving
// transition receives a result. An outstanding hit travels on its packet.
type HostedProgram = { id: CardInstanceId; cardDefinitionId: CardDefinitionId | null };
type HardwareTransition = {
  receipt?: Receipt;
  programs?: HostedProgram[];
  paymentSource?: CardInstanceId;
};
const receipts = new WeakMap<GameState, HardwareTransition>();

// Bind only programs on the chosen host at the start of this trash decision.
// An unrelated later window must not inherit a pending trace's host.
export function beginTraceHardwareTrash(state: GameState) {
  const pending = state.pendingTraceHardwareWreckerContinuation;
  if (pending?.stage !== "trash_prevention") return;
  const programs: HostedProgram[] = [];
  for (const card of Object.values(state.cardInstances)) {
    if (!card.hostedOn) continue;
    const zone = card.zone;
    if (zone.zone !== "rig" && !(zone.zone === "set_aside" && zone.visibility === "public")) continue;
    let host: CardInstanceId | undefined = card.hostedOn;
    while (host && host !== pending.targetHardwareId) host = state.cardInstances[host]!.hostedOn;
    if (host !== pending.targetHardwareId) continue;
    if (!card.installedAsRunnerProgram && definitionFor(state, card.instanceId).type !== "program") continue;
    programs.push({ id: card.instanceId, cardDefinitionId: card.faceup ? card.definitionId : null });
  }
  receipts.set(state, { programs });
}

export function recordHardwareTrace(
  state: GameState, receipt: Receipt, paymentSource?: CardInstanceId,
) {
  const transition = receipts.get(state) ?? {};
  if (paymentSource) transition.paymentSource = paymentSource;
  if (transition.programs?.length) {
    const losses = departedPrograms(state, transition.programs, transition.paymentSource);
    if (losses.length) receipt.departedPrograms = losses;
  }
  transition.receipt = receipt;
  receipts.set(state, transition);
}

// A protection payment can consume just the hardware, leaving its hosted
// program to a later decision. Bind the exact target at the time of payment.
export function recordTraceHardwarePrevention(
  state: GameState,
  protectedIds: readonly CardInstanceId[],
  protectionSourceDefinitionId: CardDefinitionId,
  paymentSource: CardInstanceId | undefined,
) {
  const pending = state.pendingTraceHardwareWreckerContinuation;
  if (pending?.stage !== "trash_prevention") return;
  if (pending.trashReported || !protectedIds.includes(pending.targetHardwareId)) {
    recordHardwareTrace(state, { ...pending.origin, step: "protectionDecision" }, paymentSource);
    return;
  }
  recordHardwareTrace(state, {
    ...pending.origin,
    step: "prevented",
    targetDefinitionId: pending.publicTargetDefinitionId,
    protectionSourceDefinitionId,
    damagePending: true,
  }, paymentSource);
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
  const paid = receipts.get(state)?.receipt;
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

// Stop here, before damage can discard a program just returned to the grip.
function departedPrograms(
  state: GameState, programs: HostedProgram[], paymentSource?: CardInstanceId,
) {
  const losses: NonNullable<Receipt["departedPrograms"]> = [];
  for (const { id, cardDefinitionId } of programs) {
    const final = state.cardInstances[id]!.zone;
    if (final.zone !== "heap" && !(final.zone === "removed_from_game" && final.visibility === "public")) continue;
    losses.push({
      cardDefinitionId,
      destination: final.zone,
      ...(id === paymentSource ? { paidAsCost: true } : {}),
    });
  }
  // Instance order is private. Keep multiplicity and sort only public fields.
  return losses.sort((a, b) => (a.cardDefinitionId ?? 0) - (b.cardDefinitionId ?? 0) ||
    Number(a.destination === "heap") - Number(b.destination === "heap") ||
    Number(!!a.paidAsCost) - Number(!!b.paidAsCost));
}

export function publicHardwareTrace(
  previous: GameState,
  state: GameState,
  action: LegalAction,
): Pick<PublicEventPayload, "traceHardware" | "damageCannotBePrevented"> | undefined {
  const traceHardware = receipts.get(state)?.receipt;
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
