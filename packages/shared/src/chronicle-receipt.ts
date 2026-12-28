import { readCompletionDrawReceipt } from "./completion-draw-receipt";
import { isCardDefinitionId } from "./identifiers";
import type { PublicEventPayload } from "./events";
import {
  integer,
  record,
  type PublicChroniclePart,
} from "./chronicle-sequence";

/** A malformed claim still blocks a second assignment to its slot. */
export function chronicleReceiptSlot(
  value: unknown,
  payload: PublicEventPayload,
): string | undefined {
  if (!record(value) || !record(value.receipt)) return;
  const { kind, effectId } = value.receipt;
  if (kind === "exposure" || kind === "freeMaintenance") return kind;
  if (kind === "completionDraw") {
    const { profile, phase } = value.receipt;
    return typeof profile === "string" && typeof phase === "string" ? `${kind}:${profile}:${phase}` : kind;
  }
  if (kind === "effect" && integer(effectId)) return `effect:${effectId}`;
  if (kind === "drawReplacementResolved" && payload.crashEverettDisposition === "trash") {
    const id = payload.drawReplacementTrashEffectId;
    return integer(id) ? `effect:${id}` : kind;
  }
  if (kind === "withdrawalResolved") {
    const id = payload.hostedCreditWithdrawal?.resolved?.effectId;
    return integer(id) ? `effect:${id}` : kind;
  }
  if (
    kind === "creditGainOpened" ||
    kind === "creditGainResolved" ||
    kind === "withdrawalOpened" ||
    kind === "drawReplacementOpened" ||
    kind === "drawReplacementResolved" ||
    kind === "drawInstall"
  )
    return kind;
  return;
}

/** All slots claimed by a single receipt, including its exact existing effects.
 * Malformed claims still quarantine the corresponding independently valid slot. */
export function chronicleReceiptSlots(value: unknown, payload: PublicEventPayload): string[] {
  const head = chronicleReceiptSlot(value, payload);
  if (!head) return [];
  if (record(value) && record(value.receipt) && value.receipt.kind === "exposure" && integer(value.receipt.measurementIndex))
    return [head, `measurement:${value.receipt.measurementIndex}`];
  if (record(value) && record(value.receipt) && value.receipt.kind === "freeMaintenance" &&
      Array.isArray(value.receipt.effectIds))
    return [head, ...new Set(value.receipt.effectIds.filter(integer).map(id => `effect:${id}`))];
  return [head];
}

/** A slot is local to this event. The binding is compared across steps,
 * never exposed in diagnostics or used as the sequence's identity. */
export function chronicleReceiptBinding(
  payload: PublicEventPayload,
  part: PublicChroniclePart,
): string | undefined {
  const { receipt, sourceDefinitionId, owner, status, step } = part;
  if (receipt.kind === "effect") {
    if (!Array.isArray(payload.resolvedEffects)) return;
    const matches = payload.resolvedEffects.filter(
      (effect) => effect?.effectId === receipt.effectId,
    );
    const effect = matches[0];
    if (
      !effect ||
      matches.length !== 1 ||
      effect.visibility !== "public" ||
      typeof effect.kind !== "string" ||
      !effect.kind.trim() ||
      (sourceDefinitionId !== undefined &&
        effect.sourceDefinitionId !== sourceDefinitionId)
    )
      return;
    return "effect";
  }
  if (receipt.kind === "exposure") {
    const { phase } = receipt;
    const expected = phase === "closed" ? "completed" : phase === "prevented" ? "declined" : "open";
    const measurement = receipt.measurementIndex === undefined ? undefined :
      Array.isArray(payload.iceMeasurementChanges) ? payload.iceMeasurementChanges[receipt.measurementIndex] : undefined;
    if (receipt.measurementIndex !== undefined &&
        (step !== 0 || !measurement || measurement.sourceDefinitionId !== sourceDefinitionId ||
          (measurement.status !== "prepared" && measurement.status !== "replaced") ||
          typeof measurement.serverId !== "string" || !integer(measurement.iceIndex) ||
          !Number.isSafeInteger(measurement.amount) || measurement.amount === 0 ||
          (measurement.targetDefinitionId !== undefined && !isCardDefinitionId(measurement.targetDefinitionId)) ||
          (phase === "revealed" && (payload.exposedServerId !== measurement.serverId ||
             payload.exposedArea !== "ice" || payload.exposedIndex !== measurement.iceIndex ||
             (measurement.targetDefinitionId !== undefined && payload.publicRevealDefinitionId !== measurement.targetDefinitionId)))))
      return;
    if (owner !== "runner" || sourceDefinitionId !== payload.exposureChronicleSourceDefinitionId ||
        !isCardDefinitionId(sourceDefinitionId) || phase !== payload.exposureChroniclePhase || status !== expected ||
        (payload.exposureActivationPaidCredits !== undefined && (step !== 0 || !integer(payload.exposureActivationPaidCredits))) ||
        (payload.exposePreventionDecision === "rez" ? !payload.exposurePreventionRez ||
          !isCardDefinitionId(payload.exposurePreventionRez.sourceDefinitionId) || !integer(payload.exposurePreventionRez.paidCredits)
          : payload.exposurePreventionRez !== undefined) ||
        (payload.exposePreventionDecision === "use" &&
          (phase !== "prevented" || !isCardDefinitionId(payload.sourceDefinitionId) || !integer(payload.paidCredits))) ||
        (phase === "closed" && (step === 0 || payload.hiddenZoneAction !== "expose_installed_card_finish")) ||
        (phase === "prevented" && (step === 0 || payload.exposePreventionDecision !== "use" || payload.publicRevealDefinitionId !== undefined)) ||
        (phase === "prevention" && payload.hiddenZoneAction !== "expose_prevention_choice") ||
        (phase === "revealed" && payload.hiddenZoneAction !== "expose_installed_card_review") ||
        ((phase === "revealed" || phase === "closed") &&
          (!isCardDefinitionId(payload.publicRevealDefinitionId) || typeof payload.exposedServerId !== "string" ||
           (payload.exposedArea !== "ice" && payload.exposedArea !== "root") || !integer(payload.exposedIndex))))
      return;
    return JSON.stringify(["exposure", sourceDefinitionId]);
  }
  if (receipt.kind === "freeMaintenance") {
    const { phase, effectIds } = receipt;
    const expected = phase === "repaired" || phase === "unavailable" ? "completed" : phase === "declined" ? "declined" : "open";
    if (owner !== "runner" || !isCardDefinitionId(sourceDefinitionId) ||
        sourceDefinitionId !== payload.freeMaintenanceSourceDefinitionId ||
        phase !== payload.freeMaintenanceChroniclePhase || status !== expected ||
        (payload.freeMaintenancePlayPaidCredits !== undefined && (step !== 0 || !integer(payload.freeMaintenancePlayPaidCredits))) ||
        (phase === "offered" ? payload.freeMaintenanceOpened !== true || payload.freeMaintenanceResolved !== undefined ||
             payload.freeMaintenanceTargetDefinitionId !== undefined
         : phase === "repaired" ? payload.freeMaintenanceResolved !== true || payload.freeMaintenanceOpened !== undefined || step === 0 ||
            (payload.freeMaintenanceTargetDefinitionId !== undefined && !isCardDefinitionId(payload.freeMaintenanceTargetDefinitionId))
         : phase === "declined" ? payload.freeMaintenanceResolved !== false || payload.freeMaintenanceOpened !== undefined || step === 0 || payload.freeMaintenanceTargetDefinitionId !== undefined
         : payload.freeMaintenanceOpened !== undefined || payload.freeMaintenanceResolved !== undefined || payload.freeMaintenanceTargetDefinitionId !== undefined) ||
        effectIds.some(id => {
          const effects = Array.isArray(payload.resolvedEffects) ? payload.resolvedEffects.filter(effect => effect?.effectId === id) : undefined;
          const effect = effects?.[0];
          return effects?.length !== 1 || !effect || effect.visibility !== "public" || effect.side !== "runner" ||
            effect.sourceDefinitionId !== sourceDefinitionId || !integer(effect.amount) ||
            (effect.kind !== "gain_credits" && effect.kind !== "draw_cards");
        })) return;
    return JSON.stringify(["freeMaintenance", sourceDefinitionId]);
  }
  if (receipt.kind === "completionDraw") {
    const facts = readCompletionDrawReceipt(payload, receipt.profile, receipt.phase);
    const expected = facts?.status === "completed" ? "completed" : facts?.status === "declined" ? "declined" : "open";
    if (!facts || owner !== "runner" || sourceDefinitionId !== facts.sourceDefinitionId || status !== expected ||
        (receipt.phase === "opened" ? step !== 0 : step === 0)) return;
    return JSON.stringify([receipt.profile, facts.targetDefinitionId]);
  }
  if (receipt.kind === "drawInstall") {
    const phase = payload.drawInstallStatus;
    const expected = phase === "installed" ? "completed" : phase === "declined" ? "declined" : "open";
    if (owner !== "runner" || sourceDefinitionId !== payload.drawInstallSourceDefinitionId ||
        status !== expected || !isValidDrawInstallReceipt(payload)) return;
    return JSON.stringify(["drawInstall", sourceDefinitionId]);
  }
  if (receipt.kind === "drawReplacementOpened" || receipt.kind === "drawReplacementResolved") {
    const opening = receipt.kind === "drawReplacementOpened";
    if (
      owner !== "runner" ||
      sourceDefinitionId !== payload.drawReplacementSourceDefinitionId ||
      !isValidDrawReplacementReceipt(payload, receipt.kind) ||
      (opening ? step !== 0 || status !== "open" : step !== 1 || status !== "completed")
    ) return;
    return JSON.stringify(["drawReplacement", sourceDefinitionId]);
  }
  if (
    receipt.kind === "withdrawalOpened" ||
    receipt.kind === "withdrawalResolved"
  ) {
    const opening = receipt.kind === "withdrawalOpened";
    const withdrawal = payload.hostedCreditWithdrawal;
    const facts = opening ? withdrawal?.opened : withdrawal?.resolved;
    const amount = opening ? 0 : withdrawal?.resolved?.amount;
    if (
      !facts ||
      !integer(amount) ||
      !isValidWithdrawalReceipt(payload, receipt.kind) ||
      owner !== "corp" ||
      sourceDefinitionId !== facts.sourceDefinitionId ||
      (opening
        ? step !== 0 || status !== "open"
        : step !== 1 || status !== (amount === 0 ? "declined" : "completed"))
    )
      return;
    return JSON.stringify([
      "withdrawal",
      facts.maximum,
      facts.storedCredits + amount,
    ]);
  }
  const gain = payload.creditGainReplacement;
  const opening = receipt.kind === "creditGainOpened";
  const facts = opening ? gain?.opened : gain?.resolved;
  if (
    !facts ||
    owner !== "corp" ||
    !isValidCreditGainReceipt(gain, receipt.kind) ||
    ((opening || sourceDefinitionId !== undefined) &&
      sourceDefinitionId !== facts.sourceDefinitionId) ||
    (opening
      ? step !== 0 || status !== "open"
      : step !== 1 || status !== "completed")
  )
    return;
  return JSON.stringify([facts.choiceId, facts.requestedCredits]);
}

/** Only the true draw/install profile has these cumulative public receipts. */
export function isValidDrawInstallReceipt(payload: PublicEventPayload): boolean {
  const phase = payload.drawInstallStatus;
  return isCardDefinitionId(payload.drawInstallSourceDefinitionId) &&
    integer(payload.drawInstallDrawnCount) &&
    ["drawing", "offered", "installing", "installed", "declined"].includes(String(phase)) &&
    payload.drawInstallFromSearch !== true && payload.drawInstallThenRun !== true &&
    (phase === "installed"
      ? isCardDefinitionId(payload.drawInstallTargetDefinitionId) && integer(payload.drawInstallCredits)
      : payload.drawInstallTargetDefinitionId === undefined && payload.drawInstallCredits === undefined);
}

/** Draw choice identities and candidate counts remain private. */
export function isValidDrawReplacementReceipt(
  payload: PublicEventPayload,
  kind: "drawReplacementOpened" | "drawReplacementResolved",
): boolean {
  return isCardDefinitionId(payload.drawReplacementSourceDefinitionId) &&
    (kind === "drawReplacementOpened"
      ? payload.crashEverettChoiceOpened === true
      : payload.crashEverettDisposition === "trash"
        ? drawReplacementTrashEffect(payload) !== undefined
        : payload.crashEverettDisposition === "top" && payload.drawReplacementTrashEffectId === undefined);
}

/** Select the original generic trash result, never an equal-looking later consequence. */
export function drawReplacementTrashEffect(payload: PublicEventPayload) {
  const id = payload.drawReplacementTrashEffectId;
  if (payload.crashEverettDisposition !== "trash" || !integer(id) ||
      !isCardDefinitionId(payload.drawReplacementSourceDefinitionId) ||
      !Array.isArray(payload.resolvedEffects)) return;
  const matches = payload.resolvedEffects.filter(effect => effect?.effectId === id);
  const effect = matches[0];
  if (matches.length === 1 && effect?.kind === "trash_card" &&
      effect.side === "runner" && effect.visibility === "public" &&
      effect.reason === "runner_draw_replacement" &&
      effect.sourceDefinitionId === payload.drawReplacementSourceDefinitionId &&
      isCardDefinitionId(effect.cardDefinitionId)) return effect;
}

/** A broken sequence must never turn a valid, independent receipt into an
 * inferred payment or allow an invalid amount to reach the renderer. */
export function isValidCreditGainReceipt(
  gain: PublicEventPayload["creditGainReplacement"],
  kind: "creditGainOpened" | "creditGainResolved",
): boolean {
  const opening = kind === "creditGainOpened";
  const facts = opening ? gain?.opened : gain?.resolved;
  if (
    !facts ||
    typeof facts.choiceId !== "string" ||
    !facts.choiceId.trim() ||
    !integer(facts.requestedCredits) ||
    facts.requestedCredits === 0 ||
    (facts.sourceDefinitionId !== undefined &&
      !isCardDefinitionId(facts.sourceDefinitionId)) ||
    (facts.serverLabel !== undefined &&
      typeof facts.serverLabel !== "string") ||
    (facts.serverId !== undefined && typeof facts.serverId !== "string")
  )
    return false;
  if (!opening) {
    const result = gain?.resolved;
    if (
      !result ||
      !integer(result.poolCredits) ||
      !integer(result.interceptedCredits) ||
      !integer(result.redirectedCredits) ||
      !integer(result.hostedCredits) ||
      (result.redirectedCredits > 0
        ? !isCardDefinitionId(result.targetDefinitionId) ||
          typeof result.targetCardInstanceId !== "string" ||
          !result.targetCardInstanceId.trim() ||
          // Investment Firm receipts always contain a 2:1 allocation.
          // Never infer or repair either reported amount.
          result.hostedCredits !== result.redirectedCredits * 2
        : result.targetDefinitionId !== undefined ||
          result.targetCardInstanceId !== undefined ||
          result.hostedCredits !== 0) ||
      result.poolCredits +
        result.interceptedCredits +
        result.redirectedCredits !==
        result.requestedCredits
    )
      return false;
  }
  return true;
}

export function isValidWithdrawalReceipt(
  payload: PublicEventPayload,
  kind: "withdrawalOpened" | "withdrawalResolved",
): boolean {
  const w = payload.hostedCreditWithdrawal;
  if (kind === "withdrawalOpened") {
    const o = w?.opened;
    return (
      !!o &&
      isCardDefinitionId(o.sourceDefinitionId) &&
      integer(o.maximum) &&
      o.maximum > 0 &&
      integer(o.storedCredits) &&
      o.storedCredits >= o.maximum
    );
  }
  const r = w?.resolved;
  if (
    !r ||
    !isCardDefinitionId(r.sourceDefinitionId) ||
    !integer(r.effectId) ||
    !integer(r.maximum) ||
    !r.maximum ||
    !integer(r.amount) ||
    r.amount > r.maximum ||
    !integer(r.poolCredits) ||
    !integer(r.storedCredits) ||
    !integer(r.storedCredits + r.amount) ||
    r.storedCredits + r.amount < r.maximum ||
    !Array.isArray(payload.resolvedEffects)
  )
    return false;
  const matches = payload.resolvedEffects.filter(
    (e) => e?.effectId === r.effectId,
  );
  const effect = matches[0];
  return (
    matches.length === 1 &&
    !!effect &&
    effect.kind === "take_hosted_credits" &&
    effect.visibility === "public" &&
    effect.reason === "start_of_turn" &&
    effect.side === "corp" &&
    effect.sourceDefinitionId === r.sourceDefinitionId &&
    effect.counterType === "bit" &&
    effect.removedCounterAmount === r.amount &&
    effect.amount === r.amount &&
    effect.remainingCounters === r.storedCredits
  );
}


/** Questions settle on an answer; cumulative progress settles on completion. */
export function chronicleReceiptPresentationRole(receipt: PublicChroniclePart["receipt"]) {
  if (receipt.kind === "exposure")
    return receipt.phase === "prevention" ? "question" : "outcome";
  if (receipt.kind === "freeMaintenance")
    return receipt.phase === "offered" ? "question" : "outcome";
  if (receipt.kind === "completionDraw") return receipt.phase === "opened" ? "question" : "cumulative";
  const roles = {
    effect: "effect", drawInstall: "cumulative",
    creditGainOpened: "question", creditGainResolved: "outcome",
    withdrawalOpened: "question", withdrawalResolved: "outcome",
    drawReplacementOpened: "question", drawReplacementResolved: "outcome",
  } as const;
  return roles[receipt.kind];
}


/** Contiguous lifecycle phases have a contract beyond their common source.
 * A fragment has no adjacent authority to infer a missing step. */
export function chronicleReceiptTransitionValid(
  prior: PublicChroniclePart, part: PublicChroniclePart,
  before: PublicEventPayload, after: PublicEventPayload,
): boolean {
  const a = prior.receipt, b = part.receipt;
  if (a.kind === "exposure" && b.kind === "exposure") {
    if (a.phase === "prevention") return b.phase === "prevention" || b.phase === "revealed" || b.phase === "prevented";
    return a.phase === "revealed" && b.phase === "closed" &&
      before.publicRevealDefinitionId === after.publicRevealDefinitionId &&
      before.exposedServerId === after.exposedServerId && before.exposedArea === after.exposedArea &&
      before.exposedIndex === after.exposedIndex;
  }
  if (a.kind === "freeMaintenance" && b.kind === "freeMaintenance")
    return a.phase === "pending" ? b.phase === "pending" || b.phase === "offered" || b.phase === "unavailable"
      : a.phase === "offered" && (b.phase === "repaired" || b.phase === "declined");
  return true;
}

/** A continuous exposure can inherit its opening measurement's public ice
 * location through any intervening prevention windows. No inference at a cut. */
export function chronicleOpeningReceiptCompatible(
  first: PublicChroniclePart, part: PublicChroniclePart,
  opening: PublicEventPayload, current: PublicEventPayload,
): boolean {
  const a = first.receipt, b = part.receipt;
  if (a.kind !== "exposure" || a.measurementIndex === undefined || b.kind !== "exposure" ||
      b.phase !== "revealed") return true;
  const measurement = opening.iceMeasurementChanges?.[a.measurementIndex];
  return !!measurement && current.exposedServerId === measurement.serverId &&
    current.exposedArea === "ice" && current.exposedIndex === measurement.iceIndex;
}
