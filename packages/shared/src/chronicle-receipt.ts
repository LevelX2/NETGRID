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
  if (receipt.kind === "completionDraw") return receipt.phase === "opened" ? "question" : "cumulative";
  const roles = {
    effect: "effect", drawInstall: "cumulative",
    creditGainOpened: "question", creditGainResolved: "outcome",
    withdrawalOpened: "question", withdrawalResolved: "outcome",
    drawReplacementOpened: "question", drawReplacementResolved: "outcome",
  } as const;
  return roles[receipt.kind];
}
