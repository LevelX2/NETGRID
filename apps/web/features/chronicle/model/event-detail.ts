import type { FaceupCorpHqDiscardPresentation } from "./faceup-corp-hq-discards";
import { runRewindDetail } from "./chronicle-run-rewind";
import { activatedRun } from "./activated-run";
import { cardRunOpening } from "./card-run-opening";
import { runStartEncounter } from "./run-start-movement";
import { breakerPause } from "./breaker-payment";
import { deckHostDetail } from "./chronicle-deck-host";
import { tagShieldAndConnectionPreventionDetail } from "./chronicle-tag-shield";
import { temporaryNamedIceRezDetail } from "./chronicle-temporary-named-ice-rez";
import type { ChoiceEvent } from "./resolved-choices";
import { resolvedChoiceDetail } from "./resolved-choice-detail";
import type { ChronicleContext, ChronicleViewer } from "./types";
import type { ChronicleDetail } from "./detail-types";
import {
  createEventDetailContext,
  type EventDetailContext,
} from "./event-detail-context";
import { maintenanceCompletionDetail } from "./maintenance-completion-detail";
import { nextApproachRezDiscountDetail } from "./chronicle-next-approach-rez-discount";
import { iceMeasurementDetail } from "./chronicle-ice-measurements";
import { iceReserveDetail } from "./chronicle-ice-reserve";
import { programReserveDetail } from "./chronicle-program-reserve";
import { strengthCounterTransferDetail } from "./chronicle-strength-counter-transfer";
import { accessInstalledTrashDetail } from "./chronicle-access-trash";
import { corpResourceTrashDetail } from "./chronicle-corp-resource-trash";
import {
  printedSubroutineDrawOpenedDetail,
  printedSubroutineDrawDeclinedDetail,
  corpDrawProgressDetail,
  corpRdReorderDrawDetail,
  handDiscardDetail,
  drawAndInstallDetail,
  completionDrawDetail,
  corpDrawAndRecoveryDetail,
  groupDrawReplacementDetail,
  scoredAgendaDrawDecisionDetail,
} from "./event-details/draws";
import {
  installedIcePositionDetail,
  revealedStackInstallationDetail,
  heapInstallationAndProgramSwapDetail,
  upgradeAndScoreBuildDetail,
  archivesRootInstallationDetail,
  archivesAccessReturnDetail,
  corpHiddenZoneMovementDetail,
  hqRetentionDetail,
  fortReclamationDetail,
  fortRebuildDetail,
  gripShuffleDetail,
  programInstallationMemoryDetail,
  automaticStoredInstallationDetail,
  resourceTrashDetail,
  publicZoneTransitionDetail,
} from "./event-details/card-movement";
import {
  creditDecisionDetail,
  agendaPointRezDetail,
  rezStateCostsDetail,
  diceChoiceDetail,
  secretSpendDetail,
  cardSaleDetail,
  dieProbeDetail,
  creditReserveDetail,
  accessPaymentDetail,
  rolledCreditGainDetail,
} from "./event-details/payments";
import {
  creditAccessReplacementDetail,
  beforeAccessDetail,
  agendaSearchAccessReplacementDetail,
  accessReplacementDecisionDetail,
  privateAccessLookDetail,
  runReplacementAndStartDetail,
} from "./event-details/access";
import {
  postPassDerezDetail,
  postPassDecisionDetail,
  rezSubtypeDetail,
  rezAndTrashDetail,
  passIceProgramTrashDetail,
  passAndRunContinuationDetail,
} from "./event-details/run-progress";
import {
  traceBoostDetail,
  traceStartReactionDetail,
  tracePaymentAndStartDetail,
} from "./event-details/trace";
import {
  standaloneAdvanceDiscountDetail,
  advancementChoiceOpenedDetail,
  scoredTitleDifficultyDetail,
  normalAdvanceDetail,
  agendaRevealIncomeDetail,
  agendaAccessOutcomeDetail,
  advancementPlacementDetail,
} from "./event-details/advancement";
import {
  tagRemovalDetail,
  postMeatDamageDetail,
  tagThresholdDamageDetail,
  drawTaxDetail,
  drawTaxPrevention,
  damageForCreditsDetail,
} from "./event-details/damage-tags";
import {
  runStartRedirectDetail,
  prepaidRunDetail,
  conditionalAccessAndExposeDetail,
  fortRunWindowDetail,
} from "./event-details/run-start";
import {
  encounterAndSubroutineDetail,
  iceStrengthChangeDetail,
  breakerOutcomeDetail,
} from "./event-details/encounters";
import { repairDetail } from "./event-details/maintenance";
import {
  automaticDamagePreventionDetail,
  preventionDetail,
} from "./event-details/prevention";
import {
  stackAndHeapSearchDetail,
  exposeDetail,
  revealedReorderAndInstallationDetail,
  securityPurgeDetail,
} from "./event-details/search-reveal";
import {
  restrictedActionBundleDetail,
  actionDebtDetail,
} from "./event-details/turn-actions";
import {
  virusPurgeDetail,
  agendaCreditCountersDetail,
  storedAndVirusCountersDetail,
} from "./event-details/counters";

// Public result/choice descriptions can overlap. Their explicit order is part
// of the presentation contract: the first matching base describes the event.
// Each family owns its interpretation; none computes legality or game effects.
const BASE_DETAIL_PRESENTERS: readonly ((
  facts: EventDetailContext,
) => ChronicleDetail | { afterAction: ChronicleDetail } | undefined)[] = [
  runStartRedirectDetail,
  temporaryNamedIceRezDetail,
  fortRebuildDetail,
  deckHostDetail,
  drawTaxReactionDetail,
  tagShieldAndConnectionPreventionDetail,
  postMeatDamageDetail,
  resolvedChoiceDetail,
  printedSubroutineDrawOpenedDetail,
  installedIcePositionDetail,
  printedSubroutineDrawDeclinedDetail,
  ({ event, context }) => iceReserveDetail(event, context),
  programReserveDetail,
  ({ event, context }) => strengthCounterTransferDetail(event, context),
  facts => {
    const trash = accessInstalledTrashDetail(facts.event, facts.context, facts.server);
    return trash && facts.b("eventModificationWindowOpened") && facts.s("imminentEventType") === "damage"
      ? appendEventDetail(trash, preventionDetail(facts))
      : trash;
  },
  corpResourceTrashDetail,
  corpDrawProgressDetail,
  revealedStackInstallationDetail,
  creditAccessReplacementDetail,
  agendaPointRezDetail,
  postPassDerezDetail,
  traceBoostDetail,
  standaloneAdvanceDiscountDetail,
  advancementChoiceOpenedDetail,
  heapInstallationAndProgramSwapDetail,
  beforeAccessDetail,
  prepaidRunDetail,
  upgradeAndScoreBuildDetail,
  rezStateCostsDetail,
  conditionalAccessAndExposeDetail,
  fortRunWindowDetail,
  archivesRootInstallationDetail,
  rezSubtypeDetail,
  handDiscardDetail,
  tagRemovalDetail,
  drawAndInstallDetail,
  normalAdvanceDetail,
  // A rez can trigger an encounter alongside its own independent outcome.
  (facts) =>
    facts.action === "rez_card" || facts.action === "rez_ice"
      ? undefined
      : encounterAndSubroutineDetail(facts),
  repairDetail,
  iceStrengthChangeDetail,
  traceStartReactionDetail,
  corpDrawAndRecoveryDetail,
  breakerOutcomeDetail,
  diceChoiceDetail,
  agendaSearchAccessReplacementDetail,
  secretSpendDetail,
  cardSaleDetail,
  archivesAccessReturnDetail,
  tagThresholdDamageDetail,
  dieProbeDetail,
  corpHiddenZoneMovementDetail,
  agendaRevealIncomeDetail,
  rezAndTrashDetail,
  hqRetentionDetail,
  fortReclamationDetail,
  preventionDetail,
  gripShuffleDetail,
  programInstallationMemoryDetail,
  stackAndHeapSearchDetail,
  exposeDetail,
  passAndRunContinuationDetail,
  revealedReorderAndInstallationDetail,
  restrictedActionBundleDetail,
  agendaAccessOutcomeDetail,
  tracePaymentAndStartDetail,
  virusPurgeDetail,
  actionDebtDetail,
  advancementPlacementDetail,
  agendaCreditCountersDetail,
  automaticStoredInstallationDetail,
  creditReserveDetail,
  storedAndVirusCountersDetail,
  accessReplacementDecisionDetail,
  privateAccessLookDetail,
  drawTaxDetail,
  securityPurgeDetail,
  accessPaymentDetail,
  rolledCreditGainDetail,
  damageForCreditsDetail,
  runReplacementAndStartDetail,
  resourceTrashDetail,
  publicZoneTransitionDetail,
];

// The tag question interrupts the draw. Its resolution may already resume it.
function drawTaxReactionDetail(facts: EventDetailContext): ChronicleDetail | undefined {
  if (!drawTaxPrevention(facts.p)) return;
  const draw = drawAndInstallDetail(facts);
  const reaction = tagShieldAndConnectionPreventionDetail(facts) ?? preventionDetail(facts);
  // A pending Runner window is announced once alongside the other public outcomes.
  if (!reaction?.title) return { ...draw, reportedDrawTax: true };
  return {
    ...reaction, ...draw, reportedDrawTax: true,
    title: [reaction.title, draw?.title].filter(Boolean).join(" "),
  };
}

function baseEventDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const postPass = postPassDecisionDetail(facts);
  if (postPass) {
    const prevention = preventionDetail(facts);
    return appendEventDetail(postPass, prevention?.title ? { title: prevention.title } : undefined);
  }
  if (facts.action === "jack_out") return passAndRunContinuationDetail(facts);
  let after: ChronicleDetail | undefined;
  for (const present of BASE_DETAIL_PRESENTERS) {
    const detail = present(facts);
    if (!detail) continue;
    if ("afterAction" in detail) after = appendEventDetail(after, detail.afterAction);
    else return after?.title ? appendEventDetail(detail, { title: after.title }) : detail;
  }
  return after;
}

/** Ordered additions preserve the base metadata except where the addition owns it. */
function appendEventDetail(
  base: ChronicleDetail | undefined,
  addition: ChronicleDetail | undefined,
): ChronicleDetail | undefined {
  if (!addition) return base;
  if (!addition.title) return { ...base, ...addition };
  return {
    ...base,
    ...addition,
    title: [base?.title, addition.title].filter(Boolean).join(" · "),
  };
}

function scoredRunStartTagTollDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const status = facts.s("scoredRunStartTollStatus");
  if (status !== "offered" && status !== "paid" && status !== "ended") return;
  const sourceId = facts.d("scoredRunStartTollSourceDefinitionId");
  const source = facts.name(sourceId);
  const credits = facts.n("scoredRunStartTollCredits");
  const tags = facts.n("scoredRunStartTollTags");
  const remaining = facts.n("scoredRunStartTollOutstanding");
  if (
    !sourceId ||
    !source ||
    credits === undefined ||
    tags === undefined ||
    remaining === undefined
  )
    throw Error("chronicle_scored_run_start_tag_toll_unbound");
  const key =
    status === "offered"
      ? "scoredRunStartTagTollOffered"
      : status === "paid"
        ? "scoredRunStartTagTollPaid"
        : "scoredRunStartTagTollEnded";
  return {
    ...facts.say(key, { source, credits, tags, remaining }, undefined, "run"),
    cardDefinitionId: sourceId,
    cardTitle: source,
  };
}

function corpHardwareThenDamageDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const stage = facts.s("corpHardwareDamageStage");
  if (stage !== "choice" && stage !== "resolved") return;
  if (!facts.sourceId || !facts.name(facts.sourceId))
    throw Error("chronicle_corp_hardware_then_damage_source_missing");
  if (stage === "choice") {
    const limit = facts.n("runnerInstalledMultiTrashMaximumTargets");
    if (limit === undefined)
      throw Error("chronicle_corp_hardware_then_damage_limit_missing");
    return facts.say(
      "corpHardwareThenDamageOpened",
      { limit },
      undefined,
      "danger",
    );
  }
  const selected = facts.n("corpHardwareDamageSelectedCount");
  const trashed = facts.n("corpHardwareDamageTrashedCount");
  const damage = facts.n("damageAmount");
  const names = facts.titles("corpHardwareDamageTrashedDefinitionIds");
  if (
    selected === undefined ||
    trashed === undefined ||
    damage === undefined ||
    facts.b("unpreventableDamage") !== true
  )
    throw Error("chronicle_corp_hardware_then_damage_receipt_unbound");
  return facts.say(
    names.length
      ? "corpHardwareThenDamageResolvedNamed"
      : "corpHardwareThenDamageResolved",
    { selected, trashed, damage, cards: names.join(", ") },
    undefined,
    "danger",
  );
}

function ldlRunStartRezDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const credits = facts.n("corpRunStartCounterRezCredits");
  if (credits === undefined) return;
  const id = facts.d("corpRunStartCounterRezzedDefinitionId");
  const source = facts.name(id);
  if (id === undefined || !source)
    throw Error("chronicle_ldl_run_start_rez_receipt_invalid");
  return {
    ...facts.say(
      "ldlRunStartRezzed",
      { source, credits },
      undefined,
      "economy",
    ),
    cardDefinitionId: id,
    cardTitle: source,
    chips: [source],
  };
}

function qualityCounterCashoutDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const counter = facts.s("counterType");
  if (counter !== "quality" && counter !== "ldl") return;
  const spent = facts.n("removedCounterAmount");
  if (spent === undefined) return;
  const remaining = facts.n("remainingCounters");
  const gain = facts.n("gainedCredits");
  if (
    remaining === undefined ||
    gain === undefined ||
    !facts.sourceId ||
    !facts.name(facts.sourceId)
  )
    throw Error("chronicle_quality_counter_cashout_receipt_invalid");
  return facts.say(
    counter === "quality" ? "qualityCounterSpent" : "ldlCounterSpent",
    { spent, remaining, gain },
    undefined,
    "economy",
  );
}

function runnerRunQuotaDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const stage = facts.s("runnerRunQuotaStage");
  if (
    stage !== "granted" &&
    stage !== "removed" &&
    stage !== "damage" &&
    stage !== "met"
  )
    return;
  const sourceId = facts.d("runnerRunQuotaSourceDefinitionId");
  const source = facts.name(sourceId);
  const markers = facts.n("runnerRunQuotaMarkers");
  const runs = facts.n("runnerRunQuotaRuns");
  if (
    sourceId === undefined ||
    !source ||
    markers === undefined ||
    runs === undefined
  )
    throw Error("chronicle_runner_run_quota_unbound");
  const target = facts.name(facts.d("runnerRunQuotaProgramDefinitionId"));
  const damage = facts.n("runnerRunQuotaDamage");
  if (
    (stage === "removed" && !target) ||
    (stage === "damage" && damage === undefined)
  )
    throw Error("chronicle_runner_run_quota_result_unbound");
  const key =
    stage === "granted"
      ? "runnerRunQuotaGranted"
      : stage === "removed"
        ? "runnerRunQuotaRemoved"
        : stage === "damage"
          ? "runnerRunQuotaDamage"
          : "runnerRunQuotaMet";
  return {
    ...facts.say(
      key,
      { source, markers, runs, target: target ?? "", damage: damage ?? 0 },
      undefined,
      stage === "damage" ? "danger" : "card",
    ),
    cardDefinitionId: sourceId,
    cardTitle: source,
    chips: [source],
  };
}

export function chronicleEventDetail(
  event: ChoiceEvent,
  side: ChronicleViewer,
  context: Omit<ChronicleContext, "side">,
  subject: string,
  server: string,
  faceupHqDiscards: FaceupCorpHqDiscardPresentation,
): ChronicleDetail | undefined {
  const p = event.publicPayload;
  if (breakerPause(p.actionType ?? event.type, p)) return;
  const facts = createEventDetailContext(event, side, context, subject, server, faceupHqDiscards);
  const draw = groupDrawReplacementDetail(facts);
  // A draw decision may itself open the next maintenance offer.
  const completion = maintenanceCompletionDetail(event, context);
  if (completion) return appendEventDetail(draw, completion);
  // Validate additions before rendering the base, without copying or deleting
  // payload fields. Display order is base, measurement, then next-rez discount.
  const discount = nextApproachRezDiscountDetail(event, context);
  const measurement = iceMeasurementDetail(event, context);
  const outcome = runRewindDetail(facts) ?? ldlRunStartRezDetail(facts) ??
    qualityCounterCashoutDetail(facts) ??
    runnerRunQuotaDetail(facts) ??
    corpHardwareThenDamageDetail(facts) ??
    baseEventDetail(facts);
  const decision = passIceProgramTrashDetail(facts) ?? scoredAgendaDrawDecisionDetail(facts) ??
    appendEventDetail(corpRdReorderDrawDetail(facts), draw);
  const action = p.upgradeBuildStatus === "complete"
    ? appendEventDetail(outcome, decision)
    : appendEventDetail(decision, outcome);
  const completionDraw = completionDrawDetail(facts);
  const withCompletionDraw = appendEventDetail(action, completionDraw && {
    ...completionDraw,
    ...(!action?.title && ["repair_card", "install_card"].includes(facts.action) && { includeActionTitle: true }),
  });
  const credit = creditDecisionDetail(facts);
  // A run-end allocation may interrupt a post-pass refusal but owns only
  // its own title, not the already bound cost causes or primary run chips.
  const primary = appendEventDetail(
    appendEventDetail(withCompletionDraw, p.postPassPaymentDecision ? (credit?.title ? { title: credit.title } : undefined) : credit),
    automaticDamagePreventionDetail(facts),
  );
  const onRez =
    facts.action === "rez_card" || facts.action === "rez_ice"
      ? encounterAndSubroutineDetail(facts)
      : undefined;
  const base = appendEventDetail(
    primary,
    onRez && !primary?.title ? { ...onRez, includeActionTitle: true } : onRez,
  );
  const toll = scoredRunStartTagTollDetail(facts);
  const withToll =
    toll?.title &&
    p.scoredRunStartTollStatus === "offered" &&
    (activatedRun(event) !== undefined ||
      cardRunOpening(event) !== undefined ||
      p.runStartLossApplied !== undefined ||
      p.runStartAdvanceGrantedCredits !== undefined ||
      p.runCreditPayments?.some((payment) => payment.purpose === "startTax"))
      ? { ...base, runStartTollOffer: toll.title }
      : appendEventDetail(base, toll);
  const withDifficulty = appendEventDetail(withToll, scoredTitleDifficultyDetail(facts));
  const result = appendEventDetail(appendEventDetail(withDifficulty, measurement), discount);
  const encounter = runStartEncounter(facts);
  return encounter ? { ...result, runStartEncounter: encounter } : result;
}
