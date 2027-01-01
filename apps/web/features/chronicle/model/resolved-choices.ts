import { boundDelayedInstallChoiceCounterEffect } from "./event-details/counters";
import { corpDrawResultEffect } from "./chronicle-corp-draw";
import { hasProgramOrAccessChoice } from "./choice-program-and-access";
export { brokenIceVirusStep, programMemoryStep } from "./choice-program-and-access";
import { accessPaymentDecision } from "./access-payment";
import { quantity } from "./detail-payload";
import {
  isCardDefinitionId,
  type ChronicleReceipt,
  type PublicGameEvent,
  drawReplacementTrashEffect,
  readCorpArchivesRecoveryLocal,
  readRunnerGripReturnLocal,
  hasDirectHeapInstallPrimary,
  readTemporaryProgramInstallLocal,
  type PublicEventPayload,
  type PublicResolvedGameEffect,
} from "@netgrid/shared";
import type { ChronicleChoiceProgressProjection } from "./chronicle-choice-progress";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import { isAdvancementPlacementEffect } from "./chronicle-advancement-placement";
import { shouldMergeCardResolverEffect } from "./card-summary";

/** Recognise the native public Stack-reveal owner even if the new receipt
 * is missing or malformed. The legacy pair cannot consume its facts first. */
export function hasRevealedStackInstallClaim(p: PublicEventPayload) {
  return p.hiddenZoneAction === "p3_38_look_top_stack_show_to_corp_then_install_matching" ||
    p.revealedStackInstallStatus !== undefined ||
    p.revealedStackInstallSourceDefinitionId !== undefined ||
    (Array.isArray(p.chronicleParts) && p.chronicleParts.some(part => part?.receipt?.kind === "revealedStackInstall"));
}

/** A current receipt marker establishes ownership, not a valid primary fact. */
export function hasCorpArchivesRecoveryClaim(p:PublicEventPayload){
  return p.corpArchivesRecoveryPhase!==undefined||p.corpArchivesRecoveryLocal!==undefined||p.corpArchivesRecoveryReveal!==undefined||
    (Array.isArray(p.chronicleParts)&&p.chronicleParts.some(part=>part?.receipt?.kind==="corpArchivesRecovery"));
}
export function hasDirectStackInstallStackMarker(p:PublicEventPayload){
  return p.hiddenZoneAction==="p3_38_search_stack_install"||
    (Array.isArray(p.chronicleParts)&&p.chronicleParts.some(part=>part?.receipt?.kind==="directStackInstall"&&part.receipt.installCost!=="heap_discount"));
}
/** The existing native marker or atom Part owns its own diagnostic,
 * even when its actor/version or receipt is invalid. This recognizes only
 * ownership, not accepted facts; genuine competing markers/parts still
 * quarantine their own evidence. A weak foreign Local cannot replace it. */
export function hasDirectHeapInstallOwner(event: ChoiceEvent) {
  const p=event.ownPayload??event.publicPayload;
  return p.heapProgramInstalled===true||
    (Array.isArray(p.chronicleParts)&&p.chronicleParts.some(part=>
      part?.receipt?.kind==="directStackInstall"&&part.receipt.installCost==="heap_discount"));
}
export function hasCorpArchivesRecoveryEventClaim(event: ChoiceEvent) {
  const p=event.ownPayload??event.publicPayload;
  if(p.corpArchivesRecoveryPhase!==undefined||p.corpArchivesRecoveryReveal!==undefined||
    (Array.isArray(p.chronicleParts)&&p.chronicleParts.some(part=>part?.receipt?.kind==="corpArchivesRecovery")))return true;
  return p.corpArchivesRecoveryLocal!==undefined&&!hasDirectHeapInstallOwner(event);
}
/** Both already existing atomary sources share one current result scope.
 * The native marker alone cannot prove a movement or payment. */
export function hasRunnerGripReturnClaim(event: ChoiceEvent) {
  const p = event.ownPayload ?? event.publicPayload;
  if (p.hiddenZoneAction === "p3_38_move_top_trash_to_grip" ||
      p.hiddenZoneAction === "move_top_hosted_program_to_grip" ||
      (Array.isArray(p.chronicleParts) && p.chronicleParts.some(part => part?.receipt?.kind === "runnerGripReturn"))) return true;
  // A stray Local cannot establish a second owner over a positively bound
  // Archives action. Genuine Runner markers/parts still quarantine malformed
  // evidence, including mismatched actor and action metadata.
  return p.runnerGripReturnLocal !== undefined && !readCorpArchivesRecoveryLocal({ ...event, publicPayload:p }) && !hasDirectHeapInstallOwner(event);
}
/** The atomary Heap profile uses the existing direct-install owner. Its
 * Local alone may not take over a genuinely bound foreign receipt. */
export function hasDirectHeapInstallClaim(event: ChoiceEvent) {
  const p = event.ownPayload ?? event.publicPayload;
  if (!hasDirectHeapInstallPrimary(p)) return false;
  if(hasDirectHeapInstallOwner(event))return true;
  // A Stack-origin action is not reclassified by the incompatible Local.
  if(hasDirectStackInstallStackMarker(p))return false;
  const native = { ...event, publicPayload:p };
  // Only a compatible activated Runner action can claim this profile from
  // a bare Local; the genuine marker/Part above still diagnose any drift.
  return event.type==="activated_card_ability"&&p.actor==="runner"&&p.actionType===event.type&&
    !readCorpArchivesRecoveryLocal(native) && !readRunnerGripReturnLocal(native) && !readTemporaryProgramInstallLocal(native);
}
// Only the display copy carries facts from earlier steps. Keep the final event's
// identity, grouping and effects, including reactions with a different source.
export type ChoiceEvent = PublicGameEvent & {
  /** The scoped search presentation is already owned or quarantined, not proof of sequence settlement. */
  revealedSearchPrimaryHandled?: true;
  /** Scope quarantined or represented by the existing result-list owner. */
  stackInspectionPrimaryHandled?: true;
  revealedStackInstallPrimaryHandled?: true;
  revealedStackInstallPrimaryAccepted?: true;
  chosenExposurePrimaryHandled?: true;
  agendaPurgePrimaryHandled?: true;
  directStackInstallPrimaryHandled?: true;
  temporaryProgramInstallPrimaryHandled?: true;
  corpArchivesRecoveryPrimaryHandled?: true;
  runnerGripReturnPrimaryHandled?: true;
  hqBreachExposurePrimaryHandled?: true;
  /** Exact effects already represented by a verified primary receipt of this event. */
  primaryClaimedEffectIds?: ReadonlySet<number>;
  /** Original public facts when the display payload also describes a previous step. */
  ownPayload?: PublicEventPayload;
  receiptOrder?: readonly ChronicleReceipt["kind"][];
  /** Contributions replaced by a continuous, publicly bound terminal receipt. */
  settledReceipts?: ReadonlySet<string>;
  /** Conflicting terminal roll claims remain facts for fallback ownership, not displayed results. */
  rejectedRollEffectIds?: ReadonlySet<number>;
  /** The exactly bound actual receipt is repeated by a continuous accepted terminal. */
  settledRollReceived?: boolean;
  /** Later receipt's source is corroborated by the checked visible pending step. */
  boundRollReceived?: boolean;
  creditGainState?: "settled" | "invalid";
  choiceSummary?:
    | {
        kind: "search";
        played: boolean;
        playCost?: number;
        trashed: boolean;
        source: number;
        zone: "stack" | "heap";
        count: number;
        target?: number;
        targets?: number[];
        shuffled: boolean;
      }
    | { kind: "discard"; drawn: number; count: number; gain: number }
    | { kind: "tags"; drawn: number; playCost?: number }
    | { kind: "recovery"; trashCost: number }
    | { kind: "normalAdvance"; earlier: readonly PublicEventPayload[] }
    | { kind: "privateLook"; gains: PublicResolvedGameEffect[] }
    | { kind: "overload" };
};

export function ownOutcomes(event: ChoiceEvent): PublicEventPayload {
  return event.ownPayload ?? event.publicPayload;
}

export function hasCreditDecision({ publicPayload: p, receiptOrder, creditGainState }: ChoiceEvent) {
  return !!(receiptOrder || creditGainState || p.hostedCreditWithdrawal || p.creditGainReplacement);
}

// The action presents the decision together with its bound result.
export function hasChoiceSummary(event: PublicGameEvent) {
  const p = event.publicPayload;
  if (p.crashEverettChoiceOpened === true || p.crashEverettDisposition !== undefined || (p.drawTaxDecision !== undefined && p.eventModificationWindowOpened !== true) || hasProgramOrAccessChoice(event) || p.scoredAgendaStartDrawDecision !== undefined ||
      p.corpDrawChoiceOpened || p.strategicPlanningGroupChoiceResolved === true ||
      p.corpDrawResultEffectId !== undefined || p.orderedHqOnRdStatus !== undefined ||
      p.hiddenZoneAction === "classic_corporate_shuffle_hq_to_rd" || p.hiddenZoneAction === "corp_draw_rd_exhausted") return true;
  if (p.repairedCardCount !== undefined || p.maintenancePairStrainRepairResult !== undefined ||
      p.maintenanceCompletionChanges !== undefined || p.normalMaintenanceDrawOpenedSourceDefinitionId !== undefined ||
      p.normalMaintenanceDrawStatus !== undefined || p.normalMaintenanceRunSourceDefinitionId !== undefined ||
      p.normalMaintenanceWearAccepted !== undefined || p.corpHqBottomSelectionStarted === true ||
      p.hiddenZoneAction === "hq_before_access" || typeof p.upgradeBuildStatus === "string" ||
      typeof p.scoreBuildStatus === "string" || p.corpRdReorderDrawResolved === true ||
      p.corpRdReorderDrawPending === true ||
      (p.hiddenZoneAction === "rd_reorder_draw" && (p.actionType ?? event.type) === "activated_card_ability")) return true;
  return p.handDiscardStatus !== undefined || p.tagRemovalStatus !== undefined ||
    p.upgradeExchangeStatus !== undefined || p.advancementCounterChoiceOpened === true ||
    p.advancementCounterChoiceResolved === true || p.corpStartOverloadAdvancePaid === true ||
    p.normalAdvanceOutcomes !== undefined ||
    p.normalAdvanceOpenedSourceDefinitionId !== undefined || hasBeforeAccessDecision(p);
}

export function maintenancePairRepairEffect(p: PublicEventPayload) {
  const source = p.maintenancePairStrainRepairSourceDefinitionId;
  if (p.maintenancePairStrainRepairResult !== "repaired" || !isCardDefinitionId(source))
    return undefined;
  return p.resolvedEffects?.find((effect) =>
    effect.kind === "counter_change" &&
    effect.reason === "card_resolver" &&
    effect.visibility === "public" &&
    effect.sourceDefinitionId === source &&
    effect.counterMutation?.counterType === "strain" &&
    effect.counterMutation.operation === "remove" &&
    effect.counterMutation.amount === 1,
  );
}

export function reportedChoiceEffect(
  event: ChoiceEvent,
  e: PublicResolvedGameEffect,
) {
  const p = event.publicPayload;
  if (e.visibility !== "public" || !isCardDefinitionId(e.sourceDefinitionId))
    return false;
  if (event.primaryClaimedEffectIds?.has(e.effectId)) return true;
  if (e.effectId === boundDelayedInstallChoiceCounterEffect(p)?.effectId) return true;
  if (e.kind === "draw_cards" && e.awaitingCorpDrawChoice) return true;
  if (e.kind === "draw_cards" && p.corpDrawResultEffectId !== undefined)
    return corpDrawResultEffect(p)?.effectId === e.effectId;
  if (e.reason === "access_effect" && p.accessAdvancementCost !== undefined) {
    const payment = accessPaymentDecision(p);
    if (payment?.kind === "accessAdvancementPaid")
      return e.effectId === payment.removalId || e.effectId === payment.lossId;
  }
  if (
    p.traceStep === "program_trash" &&
    e.kind === "resolve_subroutine" &&
    e.reason === "ice_subroutine" &&
    e.subroutineType === "initiate_trace" &&
    e.sourceDefinitionId === p.sourceDefinitionId &&
    e.subroutineIndex === p.traceSourceSubroutineIndex
  )
    return (
      e.cardsTrashed === 1 &&
      p.trashedCount === 1 &&
      p.trashedCardType === "program" &&
      e.cardDefinitionId === p.trashedCardDefinitionId
    );
  if (e.kind === "rez_card" && e.reason === "region_install")
    return (
      p.hiddenZoneAction === "upgrade_exchange" &&
      p.upgradeExchangeRezzed === true &&
      e.sourceDefinitionId === p.upgradeExchangeReplacementDefinitionId &&
      e.cardDefinitionId === e.sourceDefinitionId &&
      e.serverId === p.upgradeExchangeServerId &&
      e.paidCredits === p.upgradeExchangeCreditsPaid
    );
  const replacementTrash = drawReplacementTrashEffect(p);
  if (replacementTrash && e.effectId === replacementTrash.effectId) return true;
  const withdrawal = p.hostedCreditWithdrawal?.resolved;
  if (withdrawal && e.kind === "take_hosted_credits")
    return e.effectId === withdrawal.effectId;
  if (e.reason !== "card_resolver") return false;
  if (e.kind === "counter_change" && (p.actionType ?? event.type) === "resolve_choice")
    return e.effectId === maintenancePairRepairEffect(p)?.effectId;
  return (
    (e.kind === "remove_tags" &&
      p.tagRemovalStatus === "resolved" &&
      e.sourceDefinitionId === p.tagRemovalSourceDefinitionId &&
      e.amount === p.removedTags) ||
    (e.kind === "gain_credits" &&
      p.handDiscardStatus === "resolved" &&
      e.sourceDefinitionId === p.sourceDefinitionId &&
      e.amount === p.gainedCredits)
  );
}

function onlyDraws(p: PublicEventPayload, source: unknown, drawn: number) {
  const effects = p.resolvedEffects ?? [];
  return (
    effects.every(
      (e) =>
        e.kind === "draw_cards" &&
        e.sourceDefinitionId === source &&
        e.reason === "card_resolver" &&
        e.visibility === "public" &&
        e.side === p.actor &&
        quantity(e.amount),
    ) && effects.reduce((total, e) => total + e.amount!, 0) === drawn
  );
}

export function hasIndependentDecision(p: PublicEventPayload) {
  return (
    p.creditGainReplacement !== undefined ||
    p.normalMaintenancePayment !== undefined ||
    p.drawTaxDecision !== undefined ||
    p.rezCostPaid !== undefined ||
    p.crashEverettChoiceOpened === true ||
    p.crashEverettDisposition !== undefined
  );
}

export function hasBeforeAccessDecision(p: PublicEventPayload): boolean {
  return p.tagCreditStatus !== undefined || p.tagTollStatus !== undefined ||
    p.tagCreditOpenedSourceDefinitionId !== undefined || p.tagTollOpenedDefinitionId !== undefined ||
    typeof p.corpRootToHqReturned === "boolean" || p.corpRootToHqOpenedDefinitionId !== undefined ||
    p.storedAccessLimitSourceDefinitionId !== undefined;
}

export function choiceTagGain(p: PublicEventPayload): number | undefined {
  const count = p.tagsAdded;
  if (!quantity(count) || count === 0) return;
  if ((p.tagTollStatus === "tag" && p.tagTollTagsAdded === count) ||
      (p.tagCreditStatus === "received" && p.tagCreditReceivedTags === count))
    return count;
}

function choicePair(
  previous: ChoiceEvent,
  result: ChoiceEvent,
  plan: ChronicleChoiceProgressProjection,
) {
  const p = previous.publicPayload,
    q = result.publicPayload;
  const action = p.actionType ?? previous.type;
  const same = (key: string, other = key) =>
    isCardDefinitionId(p[key]) && p[key] === q[other];
  const source = same("sourceDefinitionId");
  const current = plan.eventOverridesById[previous.eventId] ?? previous;
  const replace = (
    summary?: ChoiceEvent["choiceSummary"],
    fields?: PublicEventPayload,
  ) => {
    plan.supersededByEventId[previous.eventId] = result.eventId;
    if (summary || fields)
      plan.eventOverridesById[result.eventId] = {
        ...result,
        ...(summary ? { choiceSummary: summary } : {}),
        publicPayload: { ...q, ...fields },
      };
  };
  const amend = (change: (payload: PublicEventPayload) => void) => {
    const current = plan.eventOverridesById[previous.eventId] ?? previous;
    const publicPayload = { ...current.publicPayload };
    change(publicPayload);
    plan.eventOverridesById[previous.eventId] = { ...current, publicPayload };
  };
  const remove = (...keys: string[]) => amend(payload => {
    for (const key of keys) delete payload[key];
  });
  const runner = q.actor === "runner",
    corp = q.actor === "corp";
  const sameActor = p.actor !== undefined && q.actor === p.actor;
  const independent = hasIndependentDecision(p);
  // A separately displayed gain stays at the original event, even when
  // its question is folded into the answer. A gain in the title needs that row.
  const effects = p.resolvedEffects;
  const clean = !independent && (effects === undefined || Array.isArray(effects) && !effects.some(e =>
    !e || (!previous.primaryClaimedEffectIds?.has(e.effectId) &&
      (e.kind !== "gain_credits" || e.visibility !== "public" ||
      shouldMergeCardResolverEffect(previous, e) || reportedChoiceEffect(previous, e)))));
  const payment =
    action === "play_event" &&
    quantity(p.normalCreditsSpent) &&
    p.normalCreditsSpent > 0
      ? { playCost: p.normalCreditsSpent }
      : {};
  return {
    p,
    q,
    action,
    same,
    source,
    current,
    amend,
    replace,
    remove,
    runner,
    corp,
    sameActor,
    independent,
    clean,
    payment,
  };
}
type ChoicePair = ReturnType<typeof choicePair>;

// Called only for consecutive events in the same turn and state chain.
export function projectResolvedChoice(
  previous: ChoiceEvent,
  result: ChoiceEvent,
  plan: ChronicleChoiceProgressProjection,
) {
  const pair = choicePair(previous, result, plan);
  if (
    pair.corp &&
    pair.sameActor &&
    pair.p.normalAdvanceOpenedSourceDefinitionId !== undefined
  )
    return projectNormalAdvance(pair);
  projectDrawDecisions(pair);
  if (!pair.clean) return;
  projectRecovery(pair);
  if (!hasRevealedStackInstallClaim(pair.p) && !hasRevealedStackInstallClaim(pair.q))
    projectRevealedInstall(pair);
  if (!pair.sameActor) return;
  if (pair.corp) projectCorpSelection(pair);
  if (pair.runner) {
    projectRunDecisions(pair);
    projectSearch(pair);
  }
}

// The base action may have withdrawn its price from a public credit bank.
// Only this receipt belongs to the quoted discount. Other effects interrupt
// the sequence and must not disappear into an advancement summary.
function onlyAdvancePayment(p: PublicEventPayload) {
  const effects = p.resolvedEffects ?? [];
  if (!effects.length) return true;
  const [payment] = effects;
  return (
    effects.length === 1 &&
    payment?.kind === "counter_change" &&
    payment.visibility === "public" &&
    payment.side === "corp" &&
    payment.counterType === "bit" &&
    quantity(p.basicAdvanceDiscount) &&
    p.basicAdvanceDiscount > 0 &&
    payment.removedCounterAmount === p.basicAdvanceDiscount &&
    isCardDefinitionId(payment.sourceDefinitionId) &&
    cardDefinitionIdsFromCsv(
      p.basicAdvanceDiscountSourceDefinitionIds,
    ).includes(payment.sourceDefinitionId)
  );
}

function projectNormalAdvance({
  p,
  q,
  action,
  current,
  independent,
  replace,
}: ChoicePair) {
  const prior = current.choiceSummary;
  const start = action === "advance_card" && !p.normalAdvanceOutcomes;
  const source = p.normalAdvanceOpenedSourceDefinitionId;
  const results = q.normalAdvanceOutcomes;
  if (
    (!start &&
      (action !== "resolve_choice" || prior?.kind !== "normalAdvance")) ||
    independent ||
    hasIndependentDecision(q) ||
    (start && !onlyAdvancePayment(p)) ||
    !isCardDefinitionId(source) ||
    typeof p.normalAdvanceServerId !== "string" ||
    p.normalAdvanceServerId !== q.normalAdvanceServerId ||
    !quantity(p.normalAdvanceRootPosition) ||
    p.normalAdvanceRootPosition === 0 ||
    p.normalAdvanceRootPosition !== q.normalAdvanceRootPosition ||
    p.normalAdvanceTargetDefinitionId !== q.normalAdvanceTargetDefinitionId ||
    !quantity(p.normalAdvanceCreditCost) ||
    !quantity(p.normalAdvanceOfferedAmount) ||
    p.normalAdvanceOfferedAmount === 0 ||
    !Array.isArray(results) ||
    results.length !== 1
  )
    return;
  const result = results[0];
  if (result?.sourceDefinitionId !== source) return;
  const effects = q.resolvedEffects ?? [];
  if (result.status === "paid") {
    const effect = effects[0];
    if (
      result.paidCredits !== p.normalAdvanceCreditCost ||
      effects.length !== 1 ||
      !effect ||
      !isAdvancementPlacementEffect(effect) ||
      effect.effectId !== result.placementEffectId ||
      effect.sourceDefinitionId !== source ||
      effect.counterMutation?.amount !== p.normalAdvanceOfferedAmount
    )
      return;
  } else if (
    result.status !== "declined" ||
    result.paidCredits !== 0 ||
    result.placementEffectId !== undefined ||
    effects.length
  )
    return;

  // Effect IDs restart in each choice. Keep earlier outcomes with their own effects.
  const earlier = prior?.kind === "normalAdvance" ? [...prior.earlier, p] : [];
  const base = current.publicPayload;
  replace(
    { kind: "normalAdvance", earlier },
    {
      basicAdvanceCreditCost: base.basicAdvanceCreditCost,
      basicAdvanceDiscount: base.basicAdvanceDiscount,
      basicAdvanceDiscountSourceDefinitionIds:
        base.basicAdvanceDiscountSourceDefinitionIds,
    },
  );
}

function projectDrawDecisions({
  p,
  q,
  action,
  same,
  source,
  replace,
  remove,
  runner,
  corp,
  sameActor,
  independent,
  payment,
}: ChoicePair) {
  if (
    runner &&
    same("tagRemovalSourceDefinitionId") &&
    p.tagRemovalStatus === "offered" &&
    q.tagRemovalStatus === "resolved" &&
    quantity(p.tagRemovalMaximum) &&
    q.tagRemovalMaximum === p.tagRemovalMaximum &&
    quantity(q.removedTags) &&
    q.removedTags <= p.tagRemovalMaximum
  ) {
    if (
      sameActor &&
      !independent &&
      action === "play_event" &&
      p.cardDefinitionId === p.tagRemovalSourceDefinitionId &&
      p.resolvedEffects?.length
    ) {
      if (
        quantity(p.drawnCount) &&
        onlyDraws(p, p.cardDefinitionId, p.drawnCount)
      )
        return replace({ kind: "tags", drawn: p.drawnCount, ...payment });
      // An empty Stack reports an explicit zero draw effect without drawnCount.
      if (p.drawnCount === undefined && onlyDraws(p, p.cardDefinitionId, 0))
        return replace({ kind: "tags", drawn: 0, ...payment });
    }
    remove(
      "tagRemovalStatus",
      "tagRemovalMaximum",
      "tagRemovalSourceDefinitionId",
    );
  }

  if (corp && sameActor && source && p.hiddenZoneAction === q.hiddenZoneAction &&
      ((action === "play_operation" && p.cardDefinitionId === p.sourceDefinitionId) ||
       (action === "resolve_choice" && p.strategicPlanningGroupChoiceResolved === true))) {
    const shuffled = p.hiddenZoneAction === "classic_corporate_shuffle_hq_to_rd" &&
      p.movedCount === undefined && q.movedCount === 1 && q.movedCardCount === 1;
    const ordered = p.hiddenZoneAction === "corp_draw_then_order_hq_on_rd" &&
      p.orderedHqOnRdStatus === "offered" && q.orderedHqOnRdStatus === "placed" &&
      quantity(p.orderedHqOnRdCount) && p.orderedHqOnRdCount > 0 && p.orderedHqOnRdCount === q.orderedHqOnRdCount;
    // Without its question, an operation shows the ordinary draw. A replacement still owns its receipt.
    if ((shuffled || ordered) && corpDrawResultEffect(p))
      remove("hiddenZoneAction", ...(action === "play_operation" ? ["corpDrawResultEffectId"] : []));
  }

  if (sameActor && source && action === "resolve_choice") {
    if (
      runner &&
      p.handDiscardStatus === "pending" &&
      q.handDiscardStatus === "resolved" &&
      p.discardCount === q.discardCount &&
      p.crashEverettDisposition !== undefined
    )
      remove("handDiscardStatus");
    if (
      corp &&
      p.corpDiscardSelectionStarted === true &&
      q.hiddenZoneAction === "draw_discard" &&
      p.corpDiscardSelectionCount === q.movedCount &&
      p.strategicPlanningGroupChoiceResolved === true
    )
      remove("corpDiscardSelectionStarted");
  }
  if (
    sameActor &&
    !independent &&
    action === "activated_card_ability" &&
    source &&
    p.cardDefinitionId === p.sourceDefinitionId
  ) {
    if (
      runner &&
      p.handDiscardStatus === "pending" &&
      q.handDiscardStatus === "resolved" &&
      p.discardZone === "heap" &&
      q.discardZone === "heap" &&
      quantity(p.drawnCount) &&
      quantity(q.discardCount) &&
      p.discardCount === q.discardCount &&
      quantity(q.gainedCredits) &&
      onlyDraws(p, p.sourceDefinitionId, p.drawnCount)
    )
      return replace({
        kind: "discard",
        drawn: p.drawnCount,
        count: q.discardCount,
        gain: q.gainedCredits,
      });
    if (
      corp &&
      p.corpDiscardSelectionStarted === true &&
      q.hiddenZoneAction === "draw_discard" &&
      quantity(p.corpDiscardDrawnCount) &&
      quantity(q.movedCount) &&
      q.movedCount === p.corpDiscardSelectionCount &&
      (q.corpDiscardCreditGainPending === false ||
        (q.corpDiscardCreditGainPending === true &&
          q.creditGainReplacement?.opened?.sourceDefinitionId ===
            p.sourceDefinitionId &&
          !q.creditGainReplacement?.resolved)) &&
      quantity(q.corpDiscardCreditsGained) &&
      onlyDraws(p, p.sourceDefinitionId, p.corpDiscardDrawnCount)
    )
      return replace({
        kind: "discard",
        drawn: p.corpDiscardDrawnCount,
        count: q.movedCount,
        gain: q.corpDiscardCreditsGained,
      });
  }
}
function projectRecovery({ p, q, action, same, replace, corp }: ChoicePair) {
  if (
    corp &&
    p.actor === "runner" &&
    action === "trash_accessed_card" &&
    p.accessRecoverySelectionStarted === true &&
    q.hiddenZoneAction === "access_recovery" &&
    same("accessRecoverySelectionSourceDefinitionId", "sourceDefinitionId") &&
    same(
      "accessRecoverySelectionTargetDefinitionId",
      "accessRecoveryTargetDefinitionId",
    ) &&
    p.cardDefinitionId === q.accessRecoveryTargetDefinitionId &&
    p.serverId === q.serverId &&
    quantity(p.accessTrashTotalCost) &&
    typeof q.accessRecoveryUsed === "boolean" &&
    (q.accessRecoveryUsed
      ? p.accessRecoverySelectionCreditCost === q.accessRecoveryCreditsPaid
      : q.accessRecoveryCreditsPaid === 0)
  )
    return replace({ kind: "recovery", trashCost: p.accessTrashTotalCost });
}
function projectRevealedInstall({
  p,
  q,
  action,
  same,
  source,
  replace,
  runner,
  corp,
  sameActor,
}: ChoicePair) {
  const box = "p3_38_look_top_stack_show_to_corp_then_install_matching";
  if (
    p.hiddenZoneAction === box &&
    quantity(p.revealCount) &&
    typeof p.shownCardDefinitionIds === "string"
  ) {
    if (
      action === "activated_card_ability" &&
      p.actor === "runner" &&
      corp &&
      source &&
      q.hiddenZoneAction === box &&
      p.shownCardDefinitionIds === q.shownCardDefinitionIds &&
      p.revealCount === q.revealCount
    )
      return replace();
    if (
      action === "resolve_choice" &&
      p.actor === "corp" &&
      runner &&
      same("sourceDefinitionId", "revealedStackInstallSourceDefinitionId") &&
      isCardDefinitionId(q.revealedStackInstallProgramDefinitionId) &&
      cardDefinitionIdsFromCsv(p.shownCardDefinitionIds).includes(
        q.revealedStackInstallProgramDefinitionId,
      ) &&
      (q.revealedStackInstallStatus === "installed" ||
        q.revealedStackInstallStatus === "memory" ||
        q.revealedStackInstallStatus === "trash_prevention")
    )
      return replace();
  }
  if (!sameActor) return;
  if (
    runner &&
    action === "resolve_choice" &&
    p.revealedStackInstallStatus === "trash_prevention" &&
    same("revealedStackInstallSourceDefinitionId") &&
    same("revealedStackInstallProgramDefinitionId") &&
    typeof p.imminentEventId === "string" &&
    p.imminentEventId === q.imminentEventId &&
    (p.eventModificationWindowOpened === true ||
      p.eventModificationOutcome === "target_choice_opened" ||
      p.eventModificationOutcome === "next_window_opened" ||
      p.replacementOutcome === "target_order_choice_opened") &&
    (q.revealedStackInstallStatus === "installed" ||
      q.revealedStackInstallStatus === "memory" ||
      q.eventModificationOutcome === "next_window_opened" ||
      q.eventModificationOutcome === "target_choice_opened" ||
      q.replacementOutcome === "target_order_choice_opened")
  )
    return replace();
  if (
    runner &&
    p.revealedStackInstallStatus === "memory" &&
    q.revealedStackInstallStatus === "installed" &&
    same("revealedStackInstallSourceDefinitionId") &&
    same("revealedStackInstallProgramDefinitionId") &&
    p.installDeferredForMemory === true &&
    q.installed === true &&
    isCardDefinitionId(p.revealedStackInstallPreventionSourceDefinitionId)
  )
    return replace(undefined, {
      revealedStackInstallPreventionSourceDefinitionId:
        p.revealedStackInstallPreventionSourceDefinitionId,
      revealedStackInstallPreventionDisposition:
        p.revealedStackInstallPreventionDisposition,
      revealedStackInstallPreventedCount: p.revealedStackInstallPreventedCount,
      revealedStackInstallPreventionPaidCredits:
        p.revealedStackInstallPreventionPaidCredits,
      installDeferredForMemory: true,
    });
}
function projectCorpSelection({
  p,
  q,
  action,
  same,
  source,
  replace,
}: ChoicePair) {
  if (
    action === "activated_card_ability" &&
    source &&
    p.hiddenZoneAction === "archives_bottom" &&
    q.hiddenZoneAction === "archives_bottom" &&
    isCardDefinitionId(q.targetCardDefinitionId) &&
    q.movedCount === 1
  )
    return replace();
  if (
    action === "activated_card_ability" &&
    source &&
    p.advancementCounterChoiceOpened === true &&
    p.advancementSourceOverloaded === true &&
    q.advancementCounterChoiceResolved === true &&
    quantity(q.addedAdvancementCounters) &&
    p.advancementCounterAmount === q.addedAdvancementCounters &&
    p.installedPositionKey === q.installedPositionKey
  )
    return replace({ kind: "overload" });
  if (
    action === "play_operation" &&
    p.upgradeExchangeStatus === "search" &&
    same("upgradeExchangeSourceDefinitionId") &&
    same("upgradeExchangePredecessorDefinitionId") &&
    typeof p.upgradeExchangeServerId === "string" &&
    p.upgradeExchangeServerId === q.upgradeExchangeServerId &&
    ["declined", "complete", "installed"].includes(
      String(q.upgradeExchangeStatus),
    )
  )
    return replace();
}

function projectRunDecisions({
  p,
  q,
  action,
  same,
  amend,
  replace,
  remove,
}: ChoicePair) {
  const reserve = p.programReserveChanges,
    decision = q.programReserveChanges?.[0];
  // A subsequent choice only supersedes the question, never the loss or empty trigger.
  const passed = p.passIceProgramTrash?.length;
  const runAction = !passed && (action === "start_run" || action === "continue_run");
  const offer = reserve?.at(-1);
  if (
    offer?.status === "opened" &&
    decision?.sourceDefinitionId === offer.sourceDefinitionId &&
    (decision.status === "prepared" || decision.status === "declined")
  ) {
    if (runAction && reserve?.length === 1 && p.serverId === q.serverId) return replace();
    if (passed && (q.serverId === undefined || p.serverId === q.serverId))
      return amend(payload => {
        const remaining = payload.programReserveChanges?.slice(0, -1);
        if (remaining?.length) payload.programReserveChanges = remaining;
        else delete payload.programReserveChanges;
      });
  }

  if (
    same("tagTollOpenedDefinitionId", "tagTollSourceDefinitionId") &&
    typeof p.tagTollOpenedServerId === "string" &&
    p.tagTollOpenedServerId === q.tagTollServerId &&
    p.tagTollTagAmount === q.tagTollTagsRequested &&
    (q.tagTollStatus === "pay"
      ? p.tagTollCreditCost === q.tagTollCreditsPaid
      : q.tagTollStatus === "tag" || q.tagTollStatus === "tag_pending")
  ) {
    if (runAction && p.tagTollStatus === undefined) return replace();
    remove(
      "tagTollOpenedDefinitionId",
      "tagTollOpenedServerId",
      "tagTollCreditCost",
      "tagTollTagAmount",
    );
  }
  if (
    same("tagCreditOpenedSourceDefinitionId", "tagCreditSourceDefinitionId") &&
    ["pending", "declined", "received", "avoided"].includes(
      String(q.tagCreditStatus),
    )
  ) {
    if (runAction && p.tagCreditStatus === undefined) return replace();
    remove(
      "tagCreditOpenedSourceDefinitionId",
      "tagCreditOfferedCredits",
      "tagCreditOfferedTags",
    );
  }
  if (
    p.tagTollStatus === "tag_pending" &&
    q.tagTollStatus === "tag" &&
    same("tagTollSourceDefinitionId") &&
    p.tagTollServerId === q.tagTollServerId &&
    p.tagTollTagsRequested === q.tagTollTagsRequested &&
    quantity(p.tagsAdded) &&
    p.tagsAdded > 0 &&
    p.tagsAdded === q.tagTollTagsAdded &&
    typeof q.runTagReceiptRemovalAccepted === "boolean"
  )
    return replace();
  if (
    p.eventModificationWindowOpened === true &&
    quantity(p.eventModificationWindowId) &&
    p.eventModificationWindowId === q.eventModificationWindowId &&
    p.imminentEventId === q.imminentEventId &&
    q.eventModificationDecision !== undefined &&
    ((p.tagTollStatus === "tag_pending" &&
      q.tagTollStatus === "tag" &&
      same("tagTollSourceDefinitionId") &&
      p.tagTollServerId === q.tagTollServerId) ||
      (p.tagCreditStatus === "pending" &&
        same("tagCreditSourceDefinitionId") &&
        ["avoided", "received"].includes(String(q.tagCreditStatus))))
  )
    return replace();
}
function projectSearch({
  p,
  q,
  action,
  source,
  replace,
  payment,
}: ChoicePair) {
  // The native revealed Stack-to-Grip flow (with or without an install grant)
  // remains the owner even if its presentation marker itself is damaged.
  if ([p, q].some(payload => payload.temporaryProgramInstallPhase!==undefined || payload.temporaryProgramInstallLocal!==undefined || payload.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_choice" || payload.hiddenZoneAction==="p3_38_stack_or_trash_program_install_source_selected" || payload.hiddenZoneAction==="p3_38_stack_or_trash_program_install" || (Array.isArray(payload.chronicleParts)&&payload.chronicleParts.some(part=>part?.receipt?.kind==="temporaryProgramInstall")) || payload.directStackInstallPhase!==undefined || payload.directStackInstallLocal!==undefined || payload.hiddenZoneAction==="p3_38_search_stack_install" || payload.revealedSearchInstall === true || payload.drawInstallFromSearch === true ||
    (Array.isArray(payload.chronicleParts) && payload.chronicleParts.some(part => part?.receipt?.kind === "revealedSearchInstall")))) return;

  if (
    !source ||
    !p.sourceDefinitionId ||
    p.hiddenZoneAction !== q.hiddenZoneAction ||
    (action !== "play_event" && action !== "activated_card_ability")
  )
    return;
  const heap = p.hiddenZoneAction === "p3_37_search_trash_to_grip";
  if (
    (heap || p.hiddenZoneAction === "p3_37_search_stack_to_grip") &&
    q.searchDestination === "runner_grip" &&
    p.searchedZone === q.searchedZone &&
    q.searchedZone === (heap ? "runner_heap" : "runner_stack") &&
    quantity(q.selectedCount) &&
    q.selectedCount === q.movedCardCount &&
    q.selectedCount <= 1 &&
    typeof q.shufflePerformed === "boolean"
  ) {
    const target = q.publicRevealDefinitionId;
    if (
      target !== undefined &&
      (!isCardDefinitionId(target) ||
        q.publicRevealKind !== "reveal" ||
        q.selectedCount < 1)
    )
      return;
    if (target === undefined && (q.publicRevealKind === "reveal" || heap))
      return;
    return replace(
      {
        kind: "search",
        played: action === "play_event",
        ...payment,
        trashed: p.sourceTrashed === true,
        source: p.sourceDefinitionId,
        count: q.selectedCount,
        zone: heap ? "heap" : "stack",
        shuffled: q.shufflePerformed,
        ...(target !== undefined ? { target } : {}),
      },
      { cardDefinitionId: p.sourceDefinitionId },
    );
  }
}
