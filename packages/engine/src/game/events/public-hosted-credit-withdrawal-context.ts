import { publicTurnStartTagRollContext } from "./public-choice-context";
import type {
  GameState,
  LegalAction,
  PublicChroniclePart,
  PublicEventPayload,
} from "@netgrid/shared";
import { CHRONICLE_START_SLOTS, DISCARD_PRICE_HQ_SELECT, DISCARD_PRICE_HQ_VIEW, readPublicChroniclePart, readChoiceBindings, readCompleteChoiceBindings, isCardDefinitionId, matchesHqBreachExposureOrigin } from "@netgrid/shared";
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
  "exposureChroniclePhase" | "exposureScopeProfile" | "exposureScopeReaction" | "sourceDefinitionId" | "exposureBreachRunId" | "exposureBreachTargetPositions" | "exposurePlayPaidCredits" | "freeMaintenanceChroniclePhase" | "freeMaintenanceSourceDefinitionId" | "exposePreventionDecision" | "exposureActivationPaidCredits" | "exposurePreventionRez" | "freeMaintenancePlayPaidCredits"> {
  const result: PublicEventPayload = {};
  const parts: PublicChroniclePart[] = [];
  const exposure = action.exposureChronicle;
  const maintenance = action.freeMaintenanceChronicle;
  if (exposure?.scopeReceipt) {
    const {cursor,sourceDefinitionId,scopeReceipt:receipt,scopeReactionSourceId}=exposure;
    const opening=cursor.step===0,phase=receipt.phase,reaction=receipt.reaction;
    const batch=opening?state.pendingScopedExposure:before.pendingScopedExposure;
    const origin=batch?.origin;
    const selectionMarker=receipt.scope==="all_ice_single_fort"?"scoped_exposure_choose_fort":"scoped_exposure_choose_distinct_forts";
    const marker=opening?selectionMarker:phase==="scopePrevention"?"expose_prevention_choice":phase==="scopeClosed"?"schematics_search_engine_expose_installed_cards_finish":"scoped_fort_exposure";
    const reported=phase==="scopeReview" || phase==="scopeResolved";
    const targets=receipt.targets??[];
    const source=opening?action.payload?.cardId:origin?.sourceCardId;
    const afterBatch=state.pendingScopedExposure;
    const afterChoice=state.pendingChoice;
    if (exposure.phase!==phase || cursor.startId!==CHRONICLE_START_SLOTS.expose || cursor.originStateVersion+cursor.step!==state.stateVersion ||
        cursor.lastReportedStateVersion!==state.stateVersion || !source || before.cardInstances[String(source)]?.definitionId!==sourceDefinitionId ||
        (opening ? (phase!=="scopeSelection" && phase!=="scopeResolved") || action.type!=="play_event" || action.side!=="runner" ||
          action.source!==source || action.payload?.exposurePlayPaidCredits!==receipt.paidCredits :
          !origin || origin.profile!==receipt.scope || origin.sourceDefinitionId!==sourceDefinitionId || origin.turnSerial!==before.turnSerial ||
          origin.originStateVersion!==cursor.originStateVersion || action.type!=="resolve_choice" || receipt.paidCredits!==undefined ||
          before.pendingChoice?.scopedExposureOrigin?.actionId!==origin.actionId) ||
        action.payload?.sourceDefinitionId!==sourceDefinitionId || action.payload?.hiddenZoneAction!==marker ||
        (phase==="scopeSelection" || phase==="scopePrevention" || phase==="scopeReview" ?
          !afterBatch || !afterChoice || afterChoice.exposureChronicle?.lastReportedStateVersion!==state.stateVersion ||
          afterBatch.origin?.profile!==receipt.scope || afterChoice.scopedExposureOrigin?.actionId!==afterBatch.origin.actionId :
          afterBatch!==undefined || afterChoice!==undefined) ||
        (reported ? action.payload?.scopedFortExposureResolved!==true || action.payload.revealedCount!==targets.length ||
          (targets.length ? action.payload.publicRevealDefinitionIds!==targets.map(t=>t.definitionId).join(",") ||
            action.payload.exposedServerIds!==targets.map(t=>t.serverId).join(",") ||
            action.payload.exposedPositionKeys!==targets.map(t=>`${t.area}:${t.index}`).join(",") : action.payload.publicRevealDefinitionIds!==undefined) :
          action.payload?.scopedFortExposureResolved!==undefined) ||
        (reaction ? action.side!=="corp" || action.payload?.exposePreventionDecision!==reaction.decision ||
          (reaction.decision==="pass" ? scopeReactionSourceId!==undefined :
            !scopeReactionSourceId || before.cardInstances[scopeReactionSourceId]?.definitionId!==reaction.sourceDefinitionId ||
            !before.pendingChoice?.options.some(o=>o.id===`department_${scopeReactionSourceId}` && o.value===scopeReactionSourceId &&
              o.metadata?.optionKind===(reaction.decision==="rez"?"rez":"prevent_expose")) ||
            (reaction.decision==="rez" ? action.payload?.exposurePreventionRezDefinitionId!==reaction.sourceDefinitionId || action.payload.exposurePreventionRezPaidCredits!==reaction.paidCredits :
              action.payload?.paidCredits!==reaction.paidCredits)) : action.side!=="runner" || scopeReactionSourceId!==undefined))
      throw Error("public_scoped_exposure_chronicle_invalid");
    const part=readPublicChroniclePart({originStateVersion:cursor.originStateVersion,startId:cursor.startId,step:cursor.step,owner:"runner",sourceDefinitionId,
      status:phase==="scopeSelection" || phase==="scopePrevention" || phase==="scopeReview"?"open":"completed",receipt});
    if (!part) throw Error("public_scoped_exposure_receipt_invalid");
    result.exposureChronicleSourceDefinitionId=sourceDefinitionId;result.sourceDefinitionId=sourceDefinitionId;
    result.exposureChroniclePhase=phase;result.exposureScopeProfile=receipt.scope;
    if (receipt.paidCredits!==undefined) result.exposurePlayPaidCredits=receipt.paidCredits;
    if (reaction) {result.exposePreventionDecision=reaction.decision;result.exposureScopeReaction=reaction;}
    parts.push(part);
  } else if (exposure && (exposure.phase === "breachReview" || exposure.phase === "breachObserved" || exposure.phase === "breachClosed")) {
    const {cursor,sourceDefinitionId,phase,targets,breach}=exposure;
    const closed=phase==="breachClosed";
    const run=(closed?before:state).run;
    const choice=closed?before.pendingChoice:state.pendingChoice;
    const origin=choice?.hqBreachExposure;
    const binding=readCompleteChoiceBindings(choice?.source,"p3_36.expose_installed_cards_review");
    const observations=breach?.observations;
    const reportedOrigin=breach && (()=>{const {observations:_observations,...native}=breach;return native;})();
    const marker=closed?"schematics_search_engine_expose_installed_cards_finish":
      phase==="breachReview"?"schematics_search_engine_expose_installed_cards_review":"schematics_search_engine_expose_installed_cards";
    if (!breach || !run?.breach || (run.breach.pileServerId ?? run.breach.serverId)!=="hq" ||
        !matchesHqBreachExposureOrigin(reportedOrigin,run) ||
        cursor.startId!==CHRONICLE_START_SLOTS.expose || cursor.step!==(closed?1:0) ||
        cursor.originStateVersion+cursor.step!==state.stateVersion || cursor.lastReportedStateVersion!==state.stateVersion ||
        action.payload?.hiddenZoneAction!==marker || action.payload?.sourceDefinitionId!==sourceDefinitionId ||
        action.payload?.effectSide!=="runner" || action.payload?.breachId!==breach.breachId ||
        action.payload?.serverId!==run.breach.serverId || action.payload?.accessServerId!==run.breach.pileServerId ||
        (phase==="breachObserved" ? binding!==undefined :
          !binding || binding.sourceDefinitionId!==sourceDefinitionId || !origin ||
          !matchesHqBreachExposureOrigin(origin,run) ||
          choice?.exposureChronicle?.originStateVersion!==cursor.originStateVersion) ||
        (closed ? action.type!=="resolve_choice" || action.side!=="runner" || targets!==undefined || observations!==undefined :
          !targets?.length || !observations?.length || action.payload?.revealedCount!==observations.length ||
          action.payload.publicRevealDefinitionIds!==observations.map(t=>t.definitionId).join(",") ||
          action.payload.exposedServerIds!==observations.map(t=>t.serverId).join(",") ||
          action.payload.exposedPositionKeys!==observations.map(t=>`${t.area}:${t.index}`).join(",")))
      throw Error("public_hq_breach_exposure_invalid");
    const part=readPublicChroniclePart({
      originStateVersion:cursor.originStateVersion,startId:cursor.startId,step:cursor.step,
      owner:"runner",sourceDefinitionId,status:phase==="breachReview"?"open":"completed",
      receipt:closed?{kind:"exposure",phase,runId:breach.runId,breachId:breach.breachId}:
        {kind:"exposure",phase,runId:breach.runId,breachId:breach.breachId,targets,observations},
    });
    if (!part) throw Error("public_hq_breach_receipt_invalid");
    result.exposureChronicleSourceDefinitionId=sourceDefinitionId;
    result.exposureChroniclePhase=phase;
    result.exposureBreachRunId=breach.runId;
    if (targets) result.exposureBreachTargetPositions=targets.map(t=>`${t.serverId}:${t.area}:${t.index}`).join(",");
    parts.push(part);
  } else if (exposure && (exposure.phase === "selection" || exposure.phase === "selected" ||
      exposure.phase === "fortSelection" || exposure.phase === "fortSelected" ||
      exposure.phase === "fortDeclined" || exposure.phase === "fortTargetsSelected")) {
    const { cursor, sourceDefinitionId, phase, targets } = exposure;
    const opening = phase === "selection" || phase === "fortSelection";
    const fortOpening = phase === "fortSelection" || phase === "fortSelected" || phase === "fortDeclined";
    const completion = phase === "selected" || phase === "fortTargetsSelected";
    const choice = opening ? state.pendingChoice : before.pendingChoice;
    const bindings = readCompleteChoiceBindings(choice?.source, fortOpening ? "p3_36.expose_installed_cards_fort_select" :
      phase === "fortTargetsSelected" ? "p3_36.expose_installed_cards:single_data_fort" : "p3_36.expose_installed_cards");
    const origin = choice?.exposureChronicle;
    const source = bindings?.sourceCardId;
    const paid = action.payload?.exposurePlayPaidCredits;
    const expectedStep = opening ? 0 : phase === "fortTargetsSelected" ? 2 : 1;
    const hiddenZoneAction = phase === "selection" ? "multi_expose_installed_corp_cards_choice" :
      phase === "selected" ? "multi_expose_installed_corp_cards" : phase === "fortSelection" ? "expose_installed_cards_fort_select" :
      phase === "fortSelected" ? "expose_installed_cards_single_fort_choice" : "expose_installed_cards_single_fort";
    const next = phase === "fortSelected" ? readCompleteChoiceBindings(state.pendingChoice?.source, "p3_36.expose_installed_cards:single_data_fort") : undefined;
    const fort = phase === "fortTargetsSelected" ? readCompleteChoiceBindings(choice?.source, "p3_36.expose_installed_cards:single_data_fort")?.serverId : next?.serverId;
    if (!origin || !source || !bindings || bindings.sourceDefinitionId !== sourceDefinitionId ||
        before.cardInstances[source]?.definitionId !== sourceDefinitionId ||
        (phase.startsWith("fort") && (choice?.sourceCardInstanceId !== source || choice.sourceCardDefinitionId !== sourceDefinitionId)) ||
        origin.startId !== CHRONICLE_START_SLOTS.expose || cursor.startId !== origin.startId ||
        origin.originStateVersion !== cursor.originStateVersion ||
        origin.originStateVersion + origin.step !== choice?.stateVersion || bindings.stateVersion !== choice.stateVersion ||
        origin.step !== (opening ? 0 : expectedStep - 1) || origin.lastReportedStateVersion !== choice.stateVersion ||
        cursor.lastReportedStateVersion !== state.stateVersion || cursor.step !== expectedStep ||
        action.type !== (opening ? "play_event" : "resolve_choice") ||
        action.side !== "runner" || action.payload?.sourceDefinitionId !== sourceDefinitionId ||
        action.payload?.hiddenZoneAction !== hiddenZoneAction ||
        (opening ? action.payload?.cardId !== source || typeof paid !== "number" || !Number.isSafeInteger(paid) || paid < 0 : paid !== undefined) ||
        (completion ? !Array.isArray(targets) || action.payload?.revealedCount !== targets.length ||
          action.payload?.publicRevealDefinitionIds !== targets.map(target => target.definitionId).join(",") ||
          action.payload?.exposedServerIds !== targets.map(target => target.serverId).join(",") ||
          action.payload?.exposedPositionKeys !== targets.map(target => `${target.area}:${target.index}`).join(",") ||
          (phase === "fortTargetsSelected" && (!fort || action.payload?.serverId !== fort || targets.some(target => target.serverId !== fort)))
          : targets !== undefined) ||
        (phase === "fortSelected" && (!next || next.sourceCardId !== source || next.sourceDefinitionId !== sourceDefinitionId ||
          next.stateVersion !== state.stateVersion || action.payload?.serverId !== fort ||
          state.pendingChoice?.sourceCardInstanceId !== source || state.pendingChoice.sourceCardDefinitionId !== sourceDefinitionId ||
          state.pendingChoice.exposureChronicle?.step !== 1 ||
          state.pendingChoice.exposureChronicle.originStateVersion !== cursor.originStateVersion ||
          state.pendingChoice.exposureChronicle.lastReportedStateVersion !== state.stateVersion)) ||
        (phase === "fortDeclined" && (action.payload?.revealedCount !== 0 || action.payload?.serverId !== undefined || state.pendingChoice)))
      throw Error("public_chosen_exposure_chronicle_invalid");
    const part = readPublicChroniclePart({
      originStateVersion: cursor.originStateVersion, startId: cursor.startId, step: cursor.step,
      owner: "runner", sourceDefinitionId, status: opening || phase === "fortSelected" ? "open" : "completed",
      receipt: opening ? { kind: "exposure", phase, paidCredits: paid } :
        completion ? { kind: "exposure", phase, targets } : { kind: "exposure", phase },
    });
    if (!part) throw Error("public_chosen_exposure_receipt_invalid");
    result.exposureChronicleSourceDefinitionId = sourceDefinitionId;
    result.exposureChroniclePhase = phase;
    if (opening) result.exposurePlayPaidCredits = paid as number;
    parts.push(part);
  } else if (exposure) {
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

/** Publish the receipt of the actual applied inspection, never its private selection. */
function publicDiscardPriceHqContext(before: GameState, state: GameState, action: LegalAction): Pick<PublicEventPayload, "chronicleParts"> {
  const report = action.discardPriceHqChronicle;
  if (!report) {
    if ((action.type === "trigger_ability" && action.payload?.runnerDiscardPriceInspection === true) ||
        (action.type === "resolve_choice" &&
          (before.pendingChoice?.source === DISCARD_PRICE_HQ_SELECT || before.pendingChoice?.source === DISCARD_PRICE_HQ_VIEW)))
      throw Error("public_discard_price_hq_chronicle_missing");
    return {};
  }
  const { cursor, sourceDefinitionId, phase } = report;
  const payload = action.payload;
  const price = payload?.discardPriceHqValue;
  const count = payload?.discardPriceHqCount;
  const paidDefinitionId = payload?.discardPriceHqPaidDefinitionId;
  const opened = phase === "choose" || phase === "empty";
  const previous = before.pendingChoice;
  const next = state.pendingChoice;
  const previousReceipt = previous?.discardPriceHqInspection;
  const nextReceipt = next?.discardPriceHqInspection;
  const isMatchingCursor = (stored: typeof cursor | undefined, step: number, version: number) =>
    stored?.originStateVersion === cursor.originStateVersion && stored.startId === cursor.startId &&
    stored.step === step && stored.lastReportedStateVersion === version;
  const isMatchingChoice = (choice: typeof previous, source: string, side: "corp" | "runner") =>
    choice?.source === source && choice.side === side && choice.sourceCardDefinitionId === sourceDefinitionId;
  if (payload?.discardPriceHqSource !== sourceDefinitionId || payload.discardPriceHqStage !== phase ||
      !isCardDefinitionId(paidDefinitionId) || typeof price !== "number" || !Number.isSafeInteger(price) || price < 0 ||
      typeof count !== "number" || !Number.isSafeInteger(count) || count < 0 ||
      cursor.startId !== CHRONICLE_START_SLOTS.discardPriceHq || cursor.lastReportedStateVersion !== state.stateVersion)
    throw Error("public_discard_price_hq_chronicle_invalid");
  if (opened) {
    const paidId = payload.runnerDiscardPriceInspectionTarget;
    if (action.type !== "trigger_ability" || action.side !== "runner" || cursor.step !== 0 ||
        cursor.originStateVersion !== state.stateVersion || previous ||
        before.cardInstances[action.source]?.definitionId !== sourceDefinitionId ||
        typeof paidId !== "string" || before.cardInstances[paidId]?.definitionId !== paidDefinitionId ||
        !before.runner.grip.includes(paidId) || !state.runner.heap.includes(paidId) ||
        state.runner.grip.includes(paidId) ||
        count !== Math.min(price, before.corp.hq.length) ||
        payload.runnerDiscardPriceInspectionQuote !== price ||
        (phase === "empty" ? count !== 0 || next !== undefined :
          count <= 0 || !isMatchingChoice(next, DISCARD_PRICE_HQ_SELECT, "corp") ||
          next?.sourceCardInstanceId !== action.source || nextReceipt?.discardedId !== paidId ||
          nextReceipt.price !== price || nextReceipt.count !== count ||
          !isMatchingCursor(nextReceipt.chronicle, 0, state.stateVersion)))
      throw Error("public_discard_price_hq_opening_invalid");
  } else {
    const shown = phase === "shown";
    if (action.type !== "resolve_choice" || count <= 0 ||
        action.side !== (shown ? "corp" : "runner") ||
        !isMatchingChoice(previous, shown ? DISCARD_PRICE_HQ_SELECT : DISCARD_PRICE_HQ_VIEW, shown ? "corp" : "runner") ||
        !previousReceipt || previousReceipt.price !== price || previousReceipt.count !== count ||
        before.cardInstances[previousReceipt.discardedId]?.definitionId !== paidDefinitionId ||
        !before.runner.heap.includes(previousReceipt.discardedId) ||
        cursor.step !== (shown ? 1 : 2) || !isMatchingCursor(previousReceipt.chronicle, cursor.step - 1, before.stateVersion) ||
        (shown ? !isMatchingChoice(next, DISCARD_PRICE_HQ_VIEW, "runner") ||
          next?.sourceCardInstanceId !== previous?.sourceCardInstanceId ||
          nextReceipt?.originActionId !== previousReceipt.originActionId ||
          nextReceipt.discardedId !== previousReceipt.discardedId || nextReceipt.price !== price || nextReceipt.count !== count ||
          !isMatchingCursor(nextReceipt.chronicle, cursor.step, state.stateVersion) : next !== undefined))
      throw Error("public_discard_price_hq_completion_invalid");
  }
  const part = readPublicChroniclePart({
    originStateVersion: cursor.originStateVersion, startId: cursor.startId, step: cursor.step,
    owner: "runner", sourceDefinitionId,
    status: phase === "done" || phase === "empty" ? "completed" : "open",
    receipt: { kind: "discardPriceHq", phase },
  });
  if (!part) throw Error("public_discard_price_hq_chronicle_invalid");
  return { chronicleParts: [part] };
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
  const inspection = publicDiscardPriceHqContext(before, state, action);
  const parts = [install, completion, gain, withdrawal, replacement, continuation, roll, inspection].flatMap(context => context.chronicleParts ?? []);
  return {
    ...gain, ...withdrawal, ...replacement, ...continuation,
    ...roll,
    ...(install.revealedSearchInstall === true && { revealedSearchInstall: true as const }),
    ...(install.revealedSearchActivationPaidCredits !== undefined && { revealedSearchActivationPaidCredits: install.revealedSearchActivationPaidCredits }),
    ...(parts.length && {
      // Only one pending choice is owned before and after the action.
      // Keep producer order for equal origins.
      chronicleParts: parts.sort((left, right) => left.originStateVersion - right.originStateVersion),
    }),
  };
}
