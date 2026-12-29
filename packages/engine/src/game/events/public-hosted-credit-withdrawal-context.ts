import { publicTurnStartTagRollContext } from "./public-choice-context";
import type {
  GameState,
  LegalAction,
  PublicChroniclePart,
  PublicEventPayload,
} from "@netgrid/shared";
import { CHRONICLE_START_SLOTS, readPublicChroniclePart, readChoiceBindings, isCardDefinitionId } from "@netgrid/shared";
import { publicCompletionDrawContext } from "./public-completion-draw-context";
import { publicRunnerDrawInstallContext } from "./public-runner-draw-install-context";
import { HOSTED_CREDIT_WITHDRAWAL } from "../../ability-engine/hosted-credit-withdrawal";
import { publicCreditGainContext } from "./public-credit-gain-context";
import { publicRunnerDrawReplacementContext } from "./public-runner-draw-replacement-context";

function withdrawalWindow(state: GameState) {
  const choice = state.pendingChoice;
  const source = choice?.sourceCardInstanceId
    ? state.cardInstances[choice.sourceCardInstanceId]
    : undefined;
  const maximum = choice?.options.at(-1)?.value;
  const storedCredits = source?.counters?.bit;
  if (
    !choice ||
    choice.side !== "corp" ||
    choice.visibility !== "public" ||
    choice.stateVersion !== state.stateVersion ||
    !source?.rezzed ||
    !source.faceup ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    typeof maximum !== "number" ||
    typeof storedCredits !== "number" ||
    maximum < 1 ||
    maximum > storedCredits
  )
    throw Error("public_hosted_withdrawal_source_missing");
  return { sourceDefinitionId: source.definitionId, maximum, storedCredits };
}

function publicHostedCreditWithdrawalContext(
  before: GameState,
  state: GameState,
  action: LegalAction,
): Pick<PublicEventPayload, "hostedCreditWithdrawal" | "chronicleParts"> {
  const result: NonNullable<PublicEventPayload["hostedCreditWithdrawal"]> = {};
  const prior = before.pendingChoice,
    next = state.pendingChoice;
  const chronicleParts: PublicChroniclePart[] = [];
  if (
    prior?.source === HOSTED_CREDIT_WITHDRAWAL &&
    action.type === "resolve_choice"
  ) {
    // The source may have left play. Bind the exact effect reserved before
    // further turn-start effects were appended and before visibility filtering.
    const window = withdrawalWindow(before);
    const effectId = action.payload?.hostedCreditWithdrawalEffectId;
    if (typeof effectId !== "number")
      throw Error("public_hosted_withdrawal_effect_missing");
    const effect = action.resolvedEffects?.[effectId];
    if (
      effect?.kind !== "take_hosted_credits" ||
      effect.sourceDefinitionId !== window.sourceDefinitionId ||
      effect.amount === undefined ||
      effect.remainingCounters === undefined ||
      effect.amount + effect.remainingCounters !== window.storedCredits
    )
      throw Error("public_hosted_withdrawal_result_missing");
    result.resolved = {
      ...window,
      effectId,
      amount: effect.amount,
      storedCredits: effect.remainingCounters,
      poolCredits: state.corp.credits,
    };
    chronicleParts.push({
      originStateVersion: prior.stateVersion,
      startId: CHRONICLE_START_SLOTS.choice,
      step: 1,
      owner: "corp",
      sourceDefinitionId: window.sourceDefinitionId,
      status: effect.amount === 0 ? "declined" : "completed",
      receipt: { kind: "withdrawalResolved" },
    });
  }
  if (
    next?.source === HOSTED_CREDIT_WITHDRAWAL &&
    next.choiceId !== prior?.choiceId
  ) {
    result.opened = withdrawalWindow(state);
    chronicleParts.push({
      originStateVersion: next.stateVersion,
      startId: CHRONICLE_START_SLOTS.choice,
      step: 0,
      owner: "corp",
      sourceDefinitionId: result.opened.sourceDefinitionId,
      status: "open",
      receipt: { kind: "withdrawalOpened" },
    });
  }
  return chronicleParts.length
    ? { hostedCreditWithdrawal: result, chronicleParts }
    : {};
}

/** Publish lifecycle references only from applied owner reports. Existing
 * payload fields still own the actual public target/amounts. */
function publicBoundContinuationContext(
  before: GameState, state: GameState, action: LegalAction,
): Pick<PublicEventPayload, "chronicleParts" | "exposureChronicleSourceDefinitionId" |
  "exposureChroniclePhase" | "freeMaintenanceChroniclePhase" | "freeMaintenanceSourceDefinitionId" | "exposePreventionDecision" | "exposureActivationPaidCredits" | "exposurePreventionRez" | "freeMaintenancePlayPaidCredits"> {
  const result: PublicEventPayload = {};
  const parts: PublicChroniclePart[] = [];
  const exposure = action.exposureChronicle;
  const maintenance = action.freeMaintenanceChronicle;
  if (exposure) {
    const { cursor, sourceDefinitionId, phase } = exposure;
    const bound = [before.pendingChoice, state.pendingChoice].some(choice =>
      choice?.exposureChronicle?.originStateVersion === cursor.originStateVersion &&
      choice.exposureChronicle.startId === cursor.startId &&
      (readChoiceBindings(choice.source, "corp.expose_prevention")?.sourceDefinitionId === sourceDefinitionId ||
        readChoiceBindings(choice.source, "p3_36.expose_installed_card_review")?.sourceDefinitionId === sourceDefinitionId));
    const part = readPublicChroniclePart({
      originStateVersion: cursor.originStateVersion, startId: cursor.startId, step: cursor.step,
      owner: "runner", sourceDefinitionId,
      status: phase === "closed" ? "completed" : phase === "prevented" ? "declined" : "open",
      receipt: { kind: "exposure", phase, ...(exposure.measurementIndex !== undefined && { measurementIndex: exposure.measurementIndex }) },
    });
    if (!part || !bound || cursor.lastReportedStateVersion !== state.stateVersion ||
        (phase === "prevented" ? action.payload?.exposePreventionDecision !== "use"
          : phase === "closed" ? action.payload?.hiddenZoneAction !== "expose_installed_card_finish"
          : phase === "revealed" ? action.payload?.hiddenZoneAction !== "expose_installed_card_review"
          : action.payload?.hiddenZoneAction !== "expose_prevention_choice"))
      throw Error("public_exposure_chronicle_invalid");
    result.exposureChronicleSourceDefinitionId = sourceDefinitionId;
    result.exposureChroniclePhase = phase;
    const decision = action.payload?.exposePreventionDecision;
    if (decision === "pass" || decision === "rez" || decision === "use")
      result.exposePreventionDecision = decision;
    const paid = action.payload?.exposureActivationPaidCredits;
    if (paid !== undefined) {
      if (cursor.step !== 0 || !Number.isSafeInteger(paid) || typeof paid !== "number" || paid < 0)
        throw Error("public_exposure_activation_cost_invalid");
      result.exposureActivationPaidCredits = paid;
    }
    if (decision === "rez") {
      const source = action.payload?.exposurePreventionRezDefinitionId;
      const credits = action.payload?.exposurePreventionRezPaidCredits;
      if (!isCardDefinitionId(source) || typeof credits !== "number" || !Number.isSafeInteger(credits) || credits < 0)
        throw Error("public_exposure_prevention_rez_invalid");
      result.exposurePreventionRez = { sourceDefinitionId: source, paidCredits: credits };
    }
    parts.push(part);
  }
  if (maintenance) {
    const { cursor, sourceDefinitionId, phase, effectIds } = maintenance;
    const bound = [before.pendingRunnerOnPlay, state.pendingRunnerOnPlay].some(pending =>
      pending?.freeMaintenanceChronicle?.originStateVersion === cursor.originStateVersion &&
      pending.freeMaintenanceChronicle.startId === cursor.startId &&
      pending.sourceDefinitionId === sourceDefinitionId);
    const played = cursor.step === 0 && action.type === "play_event" &&
      before.cardInstances[action.source]?.definitionId === sourceDefinitionId;
    const part = readPublicChroniclePart({
      originStateVersion: cursor.originStateVersion, startId: cursor.startId, step: cursor.step,
      owner: "runner", sourceDefinitionId,
      status: phase === "repaired" || phase === "unavailable" ? "completed" : phase === "declined" ? "declined" : "open",
      receipt: { kind: "freeMaintenance", phase, effectIds },
    });
    if (!part || (!bound && !played) || cursor.lastReportedStateVersion !== state.stateVersion)
      throw Error("public_free_maintenance_chronicle_invalid");
    result.freeMaintenanceSourceDefinitionId = sourceDefinitionId;
    result.freeMaintenanceChroniclePhase = phase;
    if (cursor.step === 0) {
      const paid = action.payload?.freeMaintenancePlayPaidCredits;
      if (typeof paid !== "number" || !Number.isSafeInteger(paid) || paid < 0)
        throw Error("public_free_maintenance_play_cost_invalid");
      result.freeMaintenancePlayPaidCredits = paid;
    }
    parts.push(part);
  }
  return parts.length ? { ...result, chronicleParts: parts } : {};
}

// One draw/install parent can report alongside the single pending choice.
// Their source owners reserve distinct public start slots.
export function publicChoiceContext(
  before: GameState,
  state: GameState,
  action: LegalAction,
) {
  const install = publicRunnerDrawInstallContext(before, state, action);
  const completion = publicCompletionDrawContext(before, state, action);
  const gain = publicCreditGainContext(before, state, action);
  const withdrawal = publicHostedCreditWithdrawalContext(before, state, action);
  const replacement = publicRunnerDrawReplacementContext(before, state, action);
  const continuation = publicBoundContinuationContext(before, state, action);
  const roll = publicTurnStartTagRollContext(before, state, action);
  const parts = [install, completion, gain, withdrawal, replacement, continuation, roll].flatMap(context => context.chronicleParts ?? []);
  return {
    ...gain, ...withdrawal, ...replacement, ...continuation,
    ...roll,
    ...(parts.length && {
      // Only one pending choice is owned before and after the action.
      // Keep producer order for equal origins.
      chronicleParts: parts.sort((left, right) => left.originStateVersion - right.originStateVersion),
    }),
  };
}
