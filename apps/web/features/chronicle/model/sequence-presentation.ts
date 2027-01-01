import {
  isValidCreditGainReceipt, CHRONICLE_START_SLOTS,
  readStackInspectionReceipt, readRevealedStackInstallReceipt, type PublicChroniclePart,
  chronicleReceiptPresentationRole, COMPLETION_DRAW_PREFIXES, readCompletionDrawReceipt, readPublicChroniclePart,
  isValidDrawInstallReceipt,
  isValidDrawReplacementReceipt,
  isValidWithdrawalReceipt,
  type ChronicleReceipt,
  projectChronicleSequences,
  publicEventIdentity,
  type MatchEventId,
  type PublicGameEvent,
} from "@netgrid/shared";
import { discardPriceHqFacts, discardPriceHqTitles, isCompletedDiscardPriceHqReview } from "./chronicle-discard-price-hq";
import { chronicleResultListPresentation, hasRevealedSearchInstallClaim, revealedSearchInstallRenderable, hasStackInspectionPrimary, hasStackInspectionClaim, stackInspectionRenderable, revealedStackInstallRenderable, hasChosenExposureClaim, chosenExposurePart, hasAgendaPurgeClaim, agendaPurgePart, hasDirectStackInstallClaim, directStackInstallPart, hasTemporaryProgramInstallClaim, temporaryProgramInstallPart, hasCorpArchivesRecoveryEventClaim, corpArchivesRecoveryPart, hasRunnerGripReturnClaim, runnerGripReturnPart } from "./result-list";
import { hasRevealedStackInstallClaim, type ChoiceEvent } from "./resolved-choices";
import { turnStartTagRollReceipts, turnStartTagRollRejectedClaims, turnStartTagRollConflictAt, turnStartTagRollReceivedPresentation } from "./chronicle-turn-start-order";
import type { PublicCardPresentationsById } from "../../cards/public-card-presentation";
import type { CardLanguage } from "../../settings/settings-model";

type WindowKind = Extract<ChronicleReceipt["kind"], "drawInstall" | "drawReplacementOpened" | "drawReplacementResolved" | "withdrawalOpened" | "withdrawalResolved" | "creditGainOpened" | "creditGainResolved">;

/** Existing primary presentation must actually describe the claimed facts.
 * Automatic effects without that primary stay ordinary, independently visible effects. */
function inspectionPrimaryMatches(event: PublicGameEvent, part: PublicChroniclePart) {
  const facts = readStackInspectionReceipt(event, part);
  const p = event.publicPayload;
  if (!facts || p.actor !== part.owner || p.sourceDefinitionId !== part.sourceDefinitionId ||
      p.revealedSearchInstall === true || p.drawInstallFromSearch === true) return false;
  if (facts.phase === "ordered")
    return p.hiddenZoneAction === "stack_inspection_remainder" &&
      p.stackRemainderCount === facts.remainderCount && p.stackRemainderPending === false &&
      p.shufflePerformed === false;
  if (p.hiddenZoneAction !== "p3_37_look_top_stack_take_matching" ||
      p.privateLookCount !== facts.lookedCount) return false;
  if (facts.phase === "opened") return p.takenCardCount === undefined;
  if (facts.phase === "empty") return p.takenCardCount === 0;
  const ids = facts.foundDefinitionIds;
  return p.takenCardCount === ids.length && p.paidCredits === facts.paidCredits &&
    (ids.length ? p.publicRevealKind === "reveal" && p.publicRevealDefinitionIds === ids.join(",")
      : p.publicRevealDefinitionIds === undefined && p.publicRevealKind === undefined) &&
    p.shufflePerformed === (facts.remainder === "shuffled") &&
    (facts.remainder === "shuffled"
      ? p.stackRemainderCount === undefined && p.stackRemainderPending === undefined
      : p.stackRemainderCount === facts.remainderCount && p.stackRemainderPending === (facts.remainder === "ordering"));
}

/** The already-grouped Shared projection owns the sequence. Its presentation
 * only assigns the validated local primary ownership. A missing or ambiguous
 * receipt cannot claim the event's old primary text or effect slot. */
export function chroniclePrimaryPresentation(accepted: ReturnType<typeof projectChronicleSequences>) {
  const matches = new Map<MatchEventId, PublicChroniclePart[]>();
  for (const sequence of accepted.sequences) {
    for (const step of sequence.steps) {
      const current = accepted.history.eventAt(step.event);
      if (!current || !(step.part.receipt.kind === "stackInspection"
        ? inspectionPrimaryMatches(current,step.part)
        : step.part.receipt.kind === "revealedStackInstall" && readRevealedStackInstallReceipt(current,step.part))) continue;
      const list = matches.get(current.eventId) ?? [];
      list.push(step.part);
      matches.set(current.eventId, list);
    }
  }
  const exact = (eventId: MatchEventId) => {
    const list = matches.get(eventId);
    return list?.length === 1 ? list[0] : undefined;
  };
  return {
    matchesPrimary(event: PublicGameEvent, part: PublicChroniclePart) { return exact(event.eventId) === part; },
  };
}

/** Receipt slots are local to one event in the accepted delivery. */
export function chronicleSequencePresentation(events: readonly PublicGameEvent[], cards?: PublicCardPresentationsById, language?: CardLanguage) {
  const projection = projectChronicleSequences(events);
  const { sequences, diagnostics, byEventId, rejectedGroups } = projection;
  const rollConflicts = turnStartTagRollRejectedClaims(rejectedGroups);
  const resultLists = chronicleResultListPresentation(events, sequences, cards, language, chroniclePrimaryPresentation(projection).matchesPrimary);
  const hqRenderable = (event: PublicGameEvent) => {
    const facts = discardPriceHqFacts(event);
    // Structural callers deliberately have no catalog. Panel callers supply
    // the same canonical presentations and language as their rendering path.
    return !!facts && (cards === undefined || !!discardPriceHqTitles(facts, cards, language));
  };
  const completedHqReviews = sequences.filter(sequence => isCompletedDiscardPriceHqReview(sequence, projection.history) &&
    sequence.steps.every(step => {
      const event = projection.history.eventAt(step.event);
      return !!event && hqRenderable(event);
    }));
  const settled = new Map<MatchEventId, Set<string>>();
  for (const sequence of sequences) {
    const { condition, steps } = sequence;
    if (condition !== "continuous" ||
        (steps[0]?.part.receipt.kind === "discardPriceHq" && !completedHqReviews.includes(sequence)) ||
        (steps[0]?.part.receipt.kind === "revealedSearchInstall" && !steps.every(step => {
          const event = projection.history.eventAt(step.event);
          return !!event && revealedSearchInstallRenderable(event, cards, language);
        }))) continue;
    const end = steps.at(-1)!.part.status;
    const terminal = end === "completed" || end === "declined";
    for (const step of steps.slice(0, -1)) {
      const role = chronicleReceiptPresentationRole(step.part.receipt);
      if (step.part.status !== "open" || (role !== "question" && !(terminal && role === "cumulative"))) continue;
      const id = step.event.eventId;
      const slots = settled.get(id) ?? new Set<string>();
      slots.add(step.slot);
      settled.set(id, slots);
    }
  }

  const projections = new Map<MatchEventId, (event: ChoiceEvent) => ChoiceEvent>();
  for (const event of events) {
    const { eventId, publicPayload: p } = event;
    const gain = p.creditGainReplacement;
    const withdrawal = p.hostedCreditWithdrawal;
    const roll = turnStartTagRollReceipts(event, cards);
    const hasRoll = roll.hasResult || roll.opened !== undefined || roll.decision !== undefined || roll.received !== undefined || roll.invalid ||
      (Array.isArray(p.chronicleParts) && p.chronicleParts.some(part => part?.receipt?.kind === "turnStartTagRoll"));
    const hasSearch = hasRevealedSearchInstallClaim(event);
    const hasHq = ["discardPriceHqSource", "discardPriceHqPaidDefinitionId", "discardPriceHqValue", "discardPriceHqCount", "discardPriceHqStage"].some(key => p[key] !== undefined) ||
      (Array.isArray(p.chronicleParts) && p.chronicleParts.some(part => part?.receipt?.kind === "discardPriceHq"));
    const hasInspectionPrimary = hasStackInspectionPrimary(event);
    const hasInspection = hasStackInspectionClaim(event);
    const hasStackReveal = hasRevealedStackInstallClaim(p);
    const hasChosenExposure = hasChosenExposureClaim(event);
    const hasAgendaPurge = hasAgendaPurgeClaim(event);
    const hasDirectStack=hasDirectStackInstallClaim(event);
    const hasTemporaryProgram=hasTemporaryProgramInstallClaim(event);
    const hasArchivesRecovery=hasCorpArchivesRecoveryEventClaim(event);
    const hasGripReturn = hasRunnerGripReturnClaim(event);
    if (!hasSearch && !hasHq && !hasInspection && !hasStackReveal && !hasChosenExposure && !hasAgendaPurge && !hasDirectStack && !hasTemporaryProgram && !hasArchivesRecovery && !hasGripReturn && !gain && !withdrawal && !p.chronicleParts && !p.crashEverettChoiceOpened && p.crashEverettDisposition === undefined && !hasRoll) continue;
    const order = byEventId.get(eventId)?.map(step => step.part.receipt.kind) ?? [];
    const claims = Array.isArray(p.chronicleParts)
      ? p.chronicleParts.map(part => part?.receipt?.kind) : [];
    const hidden = settled.get(eventId);
    const diagnose = (code: "invalid_receipt" | "invalid_part") => {
      if (!diagnostics.some(d => d.eventId === eventId && d.code === code))
        diagnostics.push({ ...publicEventIdentity(event), code });
    };
    if (hasInspection) {
      if (!claims.includes("stackInspection")) diagnose("invalid_part");
      else {
        const valid = (Array.isArray(p.chronicleParts) ? p.chronicleParts : [])
          .map(readPublicChroniclePart).filter(part => part?.receipt.kind === "stackInspection" && readStackInspectionReceipt(event, part));
        if (!valid.length || valid.some(part=>part && !stackInspectionRenderable(event,part,cards,language)) ||
            (hasInspectionPrimary && valid.filter(part => part && inspectionPrimaryMatches(event, part)).length !== 1))
          diagnose("invalid_receipt");
      }
    }
    if (hasStackReveal) {
      const parts = (Array.isArray(p.chronicleParts) ? p.chronicleParts : [])
        .filter(part=>part?.receipt?.kind==="revealedStackInstall");
      const part = parts.length===1 ? readPublicChroniclePart(parts[0]) : undefined;
      if (!parts.length) diagnose("invalid_part");
      else if (!part || !revealedStackInstallRenderable(event,part,cards,language)) diagnose("invalid_receipt");
    }
    if(hasDirectStack){if(!claims.includes("directStackInstall"))diagnose("invalid_part");else if(!directStackInstallPart(event))diagnose("invalid_receipt");}
    if(hasArchivesRecovery){if(!claims.includes("corpArchivesRecovery"))diagnose("invalid_part");else if(!corpArchivesRecoveryPart(event))diagnose("invalid_receipt");}
    if (hasGripReturn) { if (!claims.includes("runnerGripReturn")) diagnose("invalid_part"); else if (!runnerGripReturnPart(event)) diagnose("invalid_receipt"); }
    if(hasTemporaryProgram){if(!claims.includes("temporaryProgramInstall"))diagnose("invalid_part");else if(!temporaryProgramInstallPart(event))diagnose("invalid_receipt");}
    if (hasAgendaPurge) {
      if (!claims.includes("agendaPurge")) diagnose("invalid_part");
      else if (!agendaPurgePart(event,cards,language)) diagnose("invalid_receipt");
    }
    if (hasChosenExposure) {
      if (!claims.includes("exposure")) diagnose("invalid_part");
      else if (!chosenExposurePart(event,cards,language)) diagnose("invalid_receipt");
    }
    if (hasSearch) {
      if (!claims.includes("revealedSearchInstall")) diagnose("invalid_part");
      else if (!revealedSearchInstallRenderable(event, cards, language)) diagnose("invalid_receipt");
    }
    if (hasHq) {
      if (!claims.includes("discardPriceHq")) diagnose("invalid_part");
      else if (!hqRenderable(event)) diagnose("invalid_receipt");
    }
    // Broken associations cannot settle a question. An independently valid
    // receipt still describes its own event, even at a cut or after a conflict.
    const read = <T>(kind: WindowKind, value: T | undefined) => {
      if (!order.includes(kind)) {
        if (!claims.includes(kind)) {
          if (value === undefined) return;
          diagnose("invalid_part");
        }
        const valid = kind === "drawInstall" ? isValidDrawInstallReceipt(p)
          : kind === "drawReplacementOpened" || kind === "drawReplacementResolved"
          ? isValidDrawReplacementReceipt(p, kind)
          : kind === "withdrawalOpened" || kind === "withdrawalResolved"
          ? isValidWithdrawalReceipt(p, kind) : isValidCreditGainReceipt(gain, kind);
        if (!valid) {
          diagnose("invalid_receipt");
          return;
        }
      }
      return hidden?.has(kind) ? undefined : value;
    };
    const visibleWindow = <A, B>(opened: A | undefined, resolved: B | undefined) =>
      opened || resolved ? { ...(opened && { opened }), ...(resolved && { resolved }) } : undefined;
    const visibleGain = visibleWindow(
      read("creditGainOpened", gain?.opened), read("creditGainResolved", gain?.resolved),
    );
    const visibleWithdrawal = visibleWindow(
      read("withdrawalOpened", withdrawal?.opened), read("withdrawalResolved", withdrawal?.resolved),
    );
    const visibleReplacementOpened = read("drawReplacementOpened", p.crashEverettChoiceOpened === true ? true : undefined);
    const visibleReplacementResolved = read("drawReplacementResolved", p.crashEverettDisposition);
    const hasReplacement = p.crashEverettChoiceOpened === true || p.crashEverettDisposition !== undefined ||
      claims.includes("drawReplacementOpened") || claims.includes("drawReplacementResolved");
    const hasGain = !!gain || claims.includes("creditGainOpened") || claims.includes("creditGainResolved");
    const hasWithdrawal = !!withdrawal || claims.includes("withdrawalOpened") || claims.includes("withdrawalResolved");
    const hasInstall = claims.includes("drawInstall");
    const hasCompletion = claims.includes("completionDraw");
    const hasOtherSequence = hasGain || hasWithdrawal || hasReplacement || hasInstall || hasCompletion;
    if (!hasOtherSequence && !hasRoll && !hasHq && !hasSearch) continue;
    const rollParts = (Array.isArray(p.chronicleParts) ? p.chronicleParts : [])
      .map(readPublicChroniclePart).filter(part => part?.receipt.kind === "turnStartTagRoll");
    const hasRollClaim = (origin: number, phase: string, effectId?: number) =>
      rollParts.some(part => part?.originStateVersion === origin && part.receipt.kind === "turnStartTagRoll" &&
        part.receipt.phase === phase && (phase !== "result" ||
          part.receipt.phase === "result" && part.receipt.effectId === effectId));
    if (roll.invalid) diagnose("invalid_receipt");
    if (roll.opened && !hasRollClaim(roll.opened.originStateVersion, "opened")) diagnose("invalid_part");
    if (roll.decision?.decision === "decline" && !hasRollClaim(roll.decision.originStateVersion, "declined"))
      diagnose("invalid_part");
    if (roll.decision?.decision === "use" && roll.decision.pending &&
        !hasRollClaim(roll.decision.originStateVersion, "pending")) diagnose("invalid_part");
    for (const [id, result] of roll.results)
      if (!hasRollClaim(result.binding.originStateVersion, "result", id)) diagnose("invalid_part");
    const { decision: rollDecisionConflict, effectIds: conflictingRollEffects } = turnStartTagRollConflictAt(event, rollConflicts);
    const received = roll.received && turnStartTagRollReceivedPresentation(event, roll.received, projection, events, cards);
    if (received?.contradictory && !rejectedGroups.some(group =>
      group.key === `${roll.received!.originStateVersion}:${CHRONICLE_START_SLOTS.turnStartTagRoll}`)) diagnose("invalid_receipt");
    const invalidCompletionKeys: string[] = [];
    for (const raw of Array.isArray(p.chronicleParts) ? p.chronicleParts : []) {
      const part = readPublicChroniclePart(raw);
      if (part?.receipt.kind !== "completionDraw") continue;
      const { profile, phase } = part.receipt;
      if (readCompletionDrawReceipt(p, profile, phase)) continue;
      diagnose("invalid_receipt");
      invalidCompletionKeys.push(COMPLETION_DRAW_PREFIXES[profile] + (phase === "opened" ? "DrawOpenedSourceDefinitionId" : "DrawStatus"));
    }
    const visibleInstall = hasInstall ? read("drawInstall", p.drawInstallStatus) : undefined;
    const closedInstall = hidden?.has("drawInstall") === true;
    if (hasInstall && visibleInstall === undefined && !closedInstall) diagnose("invalid_receipt");
    const closedReplacement = hidden?.has("drawReplacementOpened") && p.crashEverettDisposition === undefined;
    const closedGain = hidden?.has("creditGainOpened") && !gain?.resolved && !claims.includes("creditGainResolved");
    if ((hasGain && !visibleGain && !closedGain) ||
        (hasWithdrawal && !visibleWithdrawal && !hidden?.has("withdrawalOpened")) ||
        (hasReplacement && !visibleReplacementOpened && visibleReplacementResolved === undefined && !closedReplacement))
      diagnose("invalid_receipt");

    projections.set(eventId, current => {
      const publicPayload = { ...current.publicPayload };
      if (hidden?.has("turnStartTagRoll:opened")) {
        delete publicPayload.turnStartTagRollOpened;
        delete publicPayload.turnStartTagRollOpenedSourceDefinitionId;
      }
      // Validate against the original event, not the override after its
      // corroborating decision has been hidden. Keep unbound actual flats.
      if (p.turnStartTagRollReceived !== undefined && !received?.bound)
        delete publicPayload.turnStartTagRollReceived;
      if (hidden?.has("turnStartTagRoll:pending") || rollDecisionConflict)
        delete publicPayload.turnStartTagRollDecision;
      const rejectedRollEffectIds = conflictingRollEffects.size ? conflictingRollEffects : undefined;
      const rollProjection = { ...(rejectedRollEffectIds && { rejectedRollEffectIds }), ...(received?.bound && { boundRollReceived: true }), ...(received?.settled && { settledRollReceived: true }) };
      if (!hasOtherSequence) return { ...current, ...rollProjection, publicPayload, ...(hidden && { settledReceipts: hidden }) };
      for (const key of invalidCompletionKeys) delete publicPayload[key];
      if (hasInstall && visibleInstall === undefined && !closedInstall) delete publicPayload.drawInstallStatus;
      if (visibleGain) publicPayload.creditGainReplacement = visibleGain;
      else delete publicPayload.creditGainReplacement;
      if (visibleWithdrawal) publicPayload.hostedCreditWithdrawal = visibleWithdrawal;
      else delete publicPayload.hostedCreditWithdrawal;
      if (hasReplacement) {
        if (visibleReplacementOpened) publicPayload.crashEverettChoiceOpened = true;
        else if (closedReplacement) delete publicPayload.crashEverettChoiceOpened;
        if (visibleReplacementResolved !== undefined) publicPayload.crashEverettDisposition = visibleReplacementResolved;
      }
      const rejected = withdrawal?.resolved;
      if (rejected && !visibleWithdrawal?.resolved && Array.isArray(publicPayload.resolvedEffects)) {
        // Do not announce a rejected debit through the standalone effect path.
        publicPayload.resolvedEffects = publicPayload.resolvedEffects.filter(effect =>
          effect.effectId !== rejected.effectId || effect.kind !== "take_hosted_credits" ||
          effect.sourceDefinitionId !== rejected.sourceDefinitionId);
      }
      return {
        ...current, ...rollProjection, publicPayload,
        ...(hidden && { settledReceipts: hidden }),
        // Keep individually checked receipts in place even if their links failed.
        receiptOrder: order.length === claims.length ? order : claims,
        ...(hasGain && !visibleGain ? { creditGainState: closedGain ? "settled" : "invalid" } : {}),
      };
    });
  }
  const present = (event: ChoiceEvent) => resultLists.present(projections.get(event.eventId)?.(event) ?? event);
  return { present, diagnostics, resultLists, completedHqReviews };
}
