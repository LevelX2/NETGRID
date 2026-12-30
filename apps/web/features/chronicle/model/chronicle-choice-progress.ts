import { corpDrawReplacement, corpDrawResultEffect } from "./chronicle-corp-draw";
import { quantity } from "./detail-payload";
import { chroniclePrimaryPresentation } from "./sequence-presentation";
import {
  isCardDefinitionId,
  projectChronicleSequences,
  type MatchEventId,
  type PublicEventPayload,
  type PublicGameEvent,
} from "@netgrid/shared";
import {
  hasIndependentDecision,
  programMemoryStep,
  projectResolvedChoice,
  type ChoiceEvent,
} from "./resolved-choices";

export type ChronicleChoiceProgressProjection = {
  eventOverridesById: Record<MatchEventId, ChoiceEvent>;
  supersededByEventId: Record<MatchEventId, MatchEventId>;
};

/** Projects completed public choices; the engine journal stays unchanged. */
export function chronicleChoiceProgressProjection(
  events: readonly PublicGameEvent[],
  primary = chroniclePrimaryPresentation(projectChronicleSequences(events)),
): ChronicleChoiceProgressProjection {
  const eventOverridesById: Record<MatchEventId, ChoiceEvent> = {};
  const supersededByEventId: Record<MatchEventId, MatchEventId> = {};
  const openedTurnStartOrders = new Map<string, PublicGameEvent>();
  const baseDisplay = (event: PublicGameEvent): ChoiceEvent => {
    const ids = primary.ownedEffects(event);
    return ids ? { ...event, primaryClaimedEffectIds: ids } : event;
  };
  for (const event of events) {
    const display = baseDisplay(event);
    if (display !== event) eventOverridesById[event.eventId] = display;
    const resolved = event.publicPayload.turnStartOrderResolved;
    if (resolved) {
      const previous = openedTurnStartOrders.get(
        `${resolved.side}:${resolved.stateVersion}`,
      );
      if (previous) {
        const publicPayload = { ...previous.publicPayload };
        delete publicPayload.turnStartOrderOpened;
        delete publicPayload.corpStartOrderSourceDefinitionIds;
        delete publicPayload.corpStartOrderSourceLocations;
        delete publicPayload.runnerStartOrderOpened;
        delete publicPayload.runnerStartOrderSourceDefinitionIds;
        delete publicPayload.runnerStartOrderHiddenSourceCount;
        eventOverridesById[previous.eventId] = { ...(eventOverridesById[previous.eventId] ?? baseDisplay(previous)), publicPayload };
      }
    }
    const opened = event.publicPayload.turnStartOrderOpened;
    if (opened)
      openedTurnStartOrders.set(`${opened.side}:${opened.stateVersion}`, event);
  }
  for (let index = 1; index < events.length; index += 1) {
    const originalPrevious = events[index - 1]!;
    const originalResult = events[index]!;
    const previous = baseDisplay(originalPrevious);
    const result = baseDisplay(originalResult);
    const hasBoundPrimaryContinuation = primary.hasContinuation(originalPrevious.eventId, originalResult.eventId);
    if (
      result.eventId !== previous.eventId + 1 ||
      result.stateVersionBefore !== previous.stateVersionAfter ||
      result.turnSerial !== previous.turnSerial
    )
      continue;
    const progress = previous.publicPayload;
    const outcome = result.publicPayload;
    const sameSource = (key: string, resultKey = key) =>
      isCardDefinitionId(progress[key]) && progress[key] === outcome[resultKey];
    const sameActor =
      progress.actor !== undefined && progress.actor === outcome.actor;
    const removePrompt = (...keys: string[]) => {
      const current = eventOverridesById[previous.eventId] ?? previous;
      const publicPayload = { ...current.publicPayload };
      for (const key of keys) delete publicPayload[key];
      eventOverridesById[previous.eventId] = { ...current, publicPayload };
    };

    const draw = progress.scoredAgendaStartDrawOpened;
    if (draw && answersScoredAgendaDraw(draw, result)) removePrompt("scoredAgendaStartDrawOpened");
    const drawChoice = progress.corpDrawChoiceOpened;
    const completed = drawChoice && (outcome.actionType ?? result.type) === "resolve_choice" && sameActor
      ? corpDrawReplacement(outcome) : undefined;
    const answeredDraw = drawChoice && completed && completed.id === drawChoice.sourceDefinitionId &&
      completed.count === drawChoice.count && completed.base === drawChoice.base &&
      outcome.corpMandatoryDraw === progress.corpMandatoryDraw &&
      outcome.corpMandatoryCardCount === progress.corpMandatoryCardCount &&
      outcome.corpMandatoryTotalBaseDrawCount === progress.corpMandatoryTotalBaseDrawCount &&
      (!progress.corpRdReorderDrawPending || (outcome.corpRdReorderDrawResolved &&
        sameSource("corpRdReorderSourceDefinitionId") && typeof progress.arrangedCount === "number" &&
        outcome.corpRdReorderArrangedCount === progress.arrangedCount)) &&
      (!drawChoice.drawSourceDefinitionId || corpDrawResultEffect(outcome)?.sourceDefinitionId === drawChoice.drawSourceDefinitionId);
    if (answeredDraw) {
      const action = progress.actionType ?? previous.type;
      if (progress.corpRdDrawOrderUnresolved && (action === "mandatory_draw" || action === "draw_card"))
        supersededByEventId[previous.eventId] = result.eventId;
      else if (progress.upgradeBuildStatus !== "drawing")
        removePrompt("corpDrawChoiceOpened", "corpRdReorderDrawPending");
    }

    // Borrow display context from the question, never its independent outcomes.
    const combine = (publicPayload: PublicEventPayload) => {
      eventOverridesById[result.eventId] = { ...result, publicPayload, ownPayload: outcome };
      supersededByEventId[previous.eventId] = result.eventId;
    };

    const step = progress.maintenanceCompletionChanges?.[0];
    const next = outcome.maintenanceCompletionChanges?.[0];
    if (
      progress.maintenanceCompletionChanges?.length === 1 &&
      step?.serverId &&
      step.serverId === next?.serverId &&
      step.sourceDefinitionId === next.sourceDefinitionId &&
      (outcome.actionType ?? result.type) === "resolve_choice"
    ) {
      if (
        step.status === "hardware_opened" &&
        (next.status === "hardware_searching" ||
          next.status === "hardware_declined")
      ) {
        // The offer may share the paid run start. Only remove the prompt.
        removePrompt("maintenanceCompletionChanges");
      } else if (
        step.status === "hardware_searching" &&
        (next.status === "hardware_installed" ||
          next.status === "hardware_not_found")
      ) {
        supersededByEventId[previous.eventId] = result.eventId;
      }
    }

    // A successful run can open the replacement window on the paid run
    // action itself. Carry its ordinal through the hidden steps to the result.
    if (
      sameActor &&
      progress.actor === "runner" &&
      typeof progress.serverLabel === "string" &&
      progress.serverLabel === outcome.serverLabel
    ) {
      const sources = progress.accessReplacementSourceDefinitionIds;
      const declined =
        outcome.accessReplacementDecision === "declined" &&
        sources === outcome.accessReplacementSourceDefinitionIds;
      const used =
        outcome.accessReplacement === "private_look" &&
        isCardDefinitionId(outcome.sourceDefinitionId) &&
        typeof sources === "string" &&
        sources.split(",").includes(String(outcome.sourceDefinitionId));
      const confirmed =
        progress.accessReplacement === "private_look" &&
        outcome.accessReplacement === "private_look" &&
        (progress.actionType ?? previous.type) === "activated_card_ability" &&
        (outcome.actionType ?? result.type) === "resolve_choice" &&
        sameSource("sourceDefinitionId") &&
        progress.privateLookZone === outcome.privateLookZone &&
        progress.privateLookCount === outcome.privateLookCount;
      if (confirmed) {
        const gains = progress.resolvedEffects?.filter(
          (effect) =>
            effect.kind === "gain_credits" &&
            effect.reason === "card_resolver" &&
            effect.side === "runner" &&
            effect.visibility === "public" &&
            effect.sourceDefinitionId === progress.sourceDefinitionId,
        );
        if (gains?.length) {
          eventOverridesById[result.eventId] = {
            ...(eventOverridesById[result.eventId] ?? result),
            choiceSummary: { kind: "privateLook", gains },
          };
        }
      }
      if (progress.accessReplacementDecision === "offered" && (declined || used)) {
        if (progress.passIceProgramTrash?.length)
          removePrompt("accessReplacementDecision", "accessReplacementSourceDefinitionIds");
        else supersededByEventId[previous.eventId] = result.eventId;
      }
      if (confirmed) supersededByEventId[previous.eventId] = result.eventId;
    }

    const pendingProgramId =
      progress.installedProgramDefinitionId ??
      progress.targets?.installedProgramDefinitionId;
    const installedProgramId =
      outcome.installedProgramDefinitionId ??
      outcome.targets?.installedProgramDefinitionId;
    if (
      sameActor &&
      progress.actor === "runner" &&
      (progress.actionType ?? previous.type) === "install_card" &&
      (outcome.actionType ?? result.type) === "resolve_choice" &&
      programMemoryStep(progress) === "install" &&
      programMemoryStep(outcome) === "install" &&
      (progress.installDeferredForMemory ??
        progress.targets?.installDeferredForMemory) === true &&
      isCardDefinitionId(pendingProgramId) &&
      pendingProgramId === installedProgramId &&
      !hasSeparateOutcome(progress)
    ) {
      const installed = outcome.installed ?? outcome.targets?.installed;
      const host = progress.hostDefinitionId ?? progress.targets?.hostDefinitionId;
      const target = outcome.hostDefinitionId ?? outcome.targets?.hostDefinitionId;
      if (typeof installed === "boolean" &&
          (host === target || (installed && host === undefined && isCardDefinitionId(target))))
        supersededByEventId[previous.eventId] = result.eventId;
      else if (installed === false && target === undefined && isCardDefinitionId(host))
        combine({ ...outcome, hostDefinitionId: host });
    }

    if (
      sameActor &&
      progress.actor === "corp" &&
      progress.hiddenZoneAction === "hq_upgrade_install" &&
      outcome.hiddenZoneAction === "hq_upgrade_install" &&
      (!drawChoice || answeredDraw) &&
      sameSource("upgradeBuildSourceDefinitionId") &&
      ["choice", "installed", "drawing"].includes(
        String(progress.upgradeBuildStatus),
      ) &&
      ["choice", "installed", "drawing", "complete"].includes(
        String(outcome.upgradeBuildStatus),
      ) &&
      continuesUpgradeBuild(progress, outcome) &&
      (progress.upgradeBuildInstalledCount === 0 ||
        (typeof progress.upgradeBuildServerId === "string" &&
          progress.upgradeBuildServerId === outcome.upgradeBuildServerId)) &&
      // Only the cumulative entry is replaced. Rez and Region effects have their own entries.
      !hasIndependentDecision(progress)
    )
      supersededByEventId[previous.eventId] = result.eventId;

    if (
      sameActor &&
      progress.programSwapStatus === "installation_pending" &&
      ["installed", "exchanged"].includes(String(outcome.programSwapStatus)) &&
      sameSource("programSwapSourceDefinitionId") &&
      sameSource("returnedProgramDefinitionId") &&
      !hasSeparateOutcome(progress) &&
      !progress.programReserveChanges?.some(change => change.status !== "returned") &&
      (progress.normalCreditsSpent === undefined ||
        progress.normalCreditsSpent === 0)
    ) {
      // The public return to Grip can release a spare before the install is settled.
      const releases = progress.programReserveChanges;
      combine({
        ...outcome,
        programSwapStatus: "exchanged",
        ...(releases?.length && {
          programReserveChanges: [...releases, ...(outcome.programReserveChanges ?? [])],
        }),
      });
    }

    if ((outcome.actionType ?? result.type) !== "resolve_choice") continue;

    projectResolvedChoice(previous, result, {
      eventOverridesById,
      supersededByEventId,
    }, hasBoundPrimaryContinuation);

    if (
      sameActor &&
      progress.actor === "runner" &&
      progress.hiddenZoneAction === "p3_37_look_top_stack_take_matching" &&
      sameSource("sourceDefinitionId") &&
      hasBoundPrimaryContinuation &&
      !hasSeparateOutcome(progress, previous.primaryClaimedEffectIds) &&
      !hasSeparateOutcome(outcome, result.primaryClaimedEffectIds)
    ) {
      const taken = outcome.takenCardCount;
      const remaining = outcome.stackRemainderCount;
      if (
        (progress.actionType ?? previous.type) === "install_card" &&
        progress.takenCardCount === undefined &&
        outcome.hiddenZoneAction === progress.hiddenZoneAction &&
        progress.privateLookCount === outcome.privateLookCount &&
        typeof taken === "number" &&
        typeof remaining === "number" &&
        taken + remaining === progress.privateLookCount &&
        typeof outcome.stackRemainderPending === "boolean"
      ) {
        const { resolvedEffects: _effects, chronicleParts: _parts, stackInspectionResults: _facts, ...primary } = progress;
        combine({
          ...primary,
          ...outcome,
          actionType: "install_card",
          creditChanges: [...(progress.creditChanges ?? []), ...(outcome.creditChanges ?? [])],
        });
      } else if (
        (progress.actionType ?? previous.type) === "resolve_choice" &&
        progress.stackRemainderPending === true &&
        outcome.hiddenZoneAction === "stack_inspection_remainder" &&
        outcome.stackRemainderPending === false &&
        !outcome.creditChanges?.length &&
        typeof remaining === "number" &&
        remaining === progress.stackRemainderCount
      ) {
        // Carry the installation and the public reveal through the private ordering.
        const selection = eventOverridesById[previous.eventId] ?? previous;
        const { resolvedEffects: _effects, chronicleParts: _parts, stackInspectionResults: _facts, ...primary } = selection.publicPayload;
        combine({ ...primary, stackRemainderPending: false,
          ...(outcome.chronicleParts && {chronicleParts:outcome.chronicleParts}),
          ...(outcome.stackInspectionResults && {stackInspectionResults:outcome.stackInspectionResults}),
        });
      }
    }

    if (
      progress.scoreBuildStatus === "choice" &&
      sameSource("scoreBuildSourceDefinitionId") &&
      ["drawing", "drawn", "installed"].includes(
        String(outcome.scoreBuildStatus),
      )
    )
      removePrompt("scoreBuildStatus");

    if (
      sameSource(
        "corpRootToHqOpenedDefinitionId",
        "corpRootToHqSourceDefinitionId",
      ) &&
      typeof progress.corpRootToHqOpenedServerId === "string" &&
      progress.corpRootToHqOpenedServerId === outcome.corpRootToHqServerId &&
      typeof outcome.corpRootToHqReturned === "boolean"
    )
      removePrompt("corpRootToHqOpenedDefinitionId", "corpRootToHqOpenedServerId");

    if (
      progress.encounterAugmentationOpened === true &&
      sameSource("encounterAugmentationSourceDefinitionId") &&
      typeof outcome.encounterAugmentationAccepted === "boolean"
    )
      removePrompt("encounterAugmentationOpened");

    if (
      sameActor &&
      progress.actor === "corp" &&
      progress.rezSubtypeChoiceOpened === true &&
      outcome.rezSubtypeChosen === true &&
      typeof progress.rezSubtypeChoiceCardInstanceId === "string" &&
      progress.rezSubtypeChoiceCardInstanceId ===
        outcome.selectedSubtypeCardInstanceId &&
      sameSource(
        "rezSubtypeChoiceCardDefinitionId",
        "selectedSubtypeCardDefinitionId",
      )
    ) {
      removePrompt(
        "rezSubtypeChoiceOpened",
        "rezSubtypeChoiceCardDefinitionId",
      );
      if (
        (progress.actionType ?? previous.type) === "rez_card" &&
        ["wall", "sentry", "code_gate"].includes(
          String(outcome.selectedSubtype),
        ) &&
        (progress.resolvedEffects?.length ?? 0) === 0 &&
        outcome.rezSubtypeChoiceOpened !== true &&
        !hasSeparateOutcome(outcome)
      ) {
        // Keep the completed entry at the choice, with the original rez's
        // action, payment and run context. The engine events stay untouched.
        combine({
          ...eventOverridesById[previous.eventId]!.publicPayload,
          ...outcome,
          actionType: "rez_card",
        });
      }
    }

    if (
      (progress.actionType ?? previous.type) === "continue_run" &&
      progress.encounterContinue === true &&
      progress.subroutineModeChoiceOpened === true &&
      (outcome.actionType ?? result.type) === "resolve_choice" &&
      typeof progress.subroutineIndex === "number" &&
      typeof outcome.subroutineModeSelected === "string" &&
      sameSource("sourceDefinitionId") &&
      progress.subroutineIndex === outcome.subroutineIndex
    ) {
      // Earlier subroutines can resolve in the same event that opens the mode.
      if (hasSeparateOutcome(progress))
        removePrompt("subroutineModeChoiceOpened");
      else supersededByEventId[previous.eventId] = result.eventId;
    }

    const corpChoice = (outcome.actionType ?? result.type) === "resolve_choice" &&
      outcome.actor === "corp";
    // A redirect closes the entire window. Paying an ICE cost can instead
    // open another window with the same redirect options on the same run.
    const redirects = progress.redirectSourceDefinitionIds;
    const sameRedirect = corpChoice && progress.startOfRunRedirectWindowOpened === true &&
      progress.runStartRedirectRunId !== undefined &&
      progress.runStartRedirectRunId === outcome.runStartRedirectRunId &&
      progress.originalServerId !== undefined && progress.originalServerId === outcome.originalServerId &&
      typeof redirects === "string" && redirects.length > 0;
    const redirected = sameRedirect && outcome.startOfRunRedirectDecision === "apply" &&
      isCardDefinitionId(outcome.runStartRedirectSourceDefinitionId) &&
      redirects.split(",").includes(String(outcome.runStartRedirectSourceDefinitionId));
    if (redirected || (sameRedirect && redirects === outcome.redirectSourceDefinitionIds &&
        (outcome.startOfRunRedirectDecision === "pass" || outcome.startOfRunRedirectWindowOpened === true)))
      removePrompt("startOfRunRedirectWindowOpened");

    let strengthPaid = false;
    const pending = progress.runStartStrength;
    const resolved = outcome.runStartStrength;
    if (progress.runStartStrengthDecision === "offered" && pending?.sources?.length && redirected &&
        pending.serverId === outcome.originalServerId && pending.runId === outcome.runStartRedirectRunId)
      removePrompt("runStartStrengthDecision");
    if (progress.runStartStrengthDecision === "offered" && pending?.sources?.length && corpChoice &&
        resolved && pending.serverId === resolved.serverId && pending.runId === resolved.runId) {
      const used = outcome.fortRunWindowAbility === "boost_other_fort_ice_at_run_start" &&
        pending.sources.some(source => source.sourceDefinitionId === resolved.sourceDefinitionId &&
          source.icePosition === resolved.sourceIcePosition);
      const declined = outcome.runStartStrengthDecision === "declined" &&
        pending.sources.length === resolved.sources?.length &&
        pending.sources.every((source, i) =>
          source.sourceDefinitionId === resolved.sources?.[i]?.sourceDefinitionId &&
          source.icePosition === resolved.sources?.[i]?.icePosition);
      strengthPaid = used;
      if (used || declined) removePrompt("runStartStrengthDecision");
    }

    const offer = progress.runStartReorderWindow;
    const selected = outcome.runStartReorder;
    const ordering = progress.runStartReorder;
    if (corpChoice && sameActor && ordering?.stage === "selecting" && selected?.stage === "confirmed" &&
        ordering.runId === selected.runId && ordering.serverId === selected.serverId &&
        ordering.iceCount === selected.iceCount && ordering.sourceDefinitionId === selected.sourceDefinitionId &&
        ordering.sourceRootPosition === selected.sourceRootPosition)
      supersededByEventId[previous.eventId] = result.eventId;

    const reorderChosen = corpChoice && offer?.decision === "offered" && selected &&
      selected.stage !== "confirmed" && offer.runId === selected.runId &&
      offer.serverId === selected.serverId && offer.iceCount === selected.iceCount &&
      offer.sources.some(s => s.sourceDefinitionId === selected.sourceDefinitionId &&
        s.sourceRootPosition === selected.sourceRootPosition);
    const matchesOffer = (runId: unknown, serverId: unknown) =>
      offer?.decision === "offered" && runId === offer.runId && serverId === offer.serverId;
    if (reorderChosen) {
      if (matchesOffer(progress.runStartRedirectRunId, progress.originalServerId))
        removePrompt("startOfRunRedirectWindowOpened");
      if (matchesOffer(pending?.runId, pending?.serverId))
        removePrompt("runStartStrengthDecision");
    }
    const declinedReorder = outcome.runStartReorderWindow;
    if (corpChoice && offer?.decision === "offered" && (
      reorderChosen || (redirected && matchesOffer(outcome.runStartRedirectRunId, outcome.originalServerId)) ||
      (strengthPaid && matchesOffer(pending?.runId, pending?.serverId)) ||
      (declinedReorder?.decision === "declined" && matchesOffer(declinedReorder.runId, declinedReorder.serverId) &&
        offer.iceCount === declinedReorder.iceCount && offer.sources.length === declinedReorder.sources.length &&
        offer.sources.every((s, i) => s.sourceDefinitionId === declinedReorder.sources[i]?.sourceDefinitionId &&
          s.sourceRootPosition === declinedReorder.sources[i]?.sourceRootPosition))
    )) removePrompt("runStartReorderWindow");

    // All offered upgrades compete in a single window. After a payment
    // use only the renewed offers, even if a different upgrade was paid.
    const window = progress.runStartIceMovement;
    const moved = outcome.runStartIceMovement;
    const request = progress.runSpendLimitRequest;
    const declaration = outcome.runSpendLimitDeclaration;
    if (request?.kind === "automatic" && declaration &&
        (outcome.actionType ?? result.type) === "resolve_choice" && outcome.actor === "runner" &&
        request.runId === declaration.runId && request.serverId === declaration.serverId &&
        request.sourceDefinitionId === declaration.sourceDefinitionId &&
        request.sourceRootPosition === declaration.sourceRootPosition)
      removePrompt("runSpendLimitRequest");

    // Requiring the declaration ends this Corp window. Its answer can
    // renew it, so remove only the preceding event's matching offers.
    const limit = progress.runSpendLimitOffer;
    const required = outcome.runSpendLimitRequest;
    const matchesLimit = (runId: unknown, serverId: unknown) =>
      limit && limit.runId === runId && limit.serverId === serverId;
    const requested = corpChoice && required && (
      required.kind === "rez" ||
      (limit && matchesLimit(required.runId, required.serverId) && limit.sources.some(source =>
        source.sourceDefinitionId === required.sourceDefinitionId &&
        source.sourceRootPosition === required.sourceRootPosition)));
    if (requested) {
      if (matchesLimit(required.runId, required.serverId)) removePrompt("runSpendLimitOffer");
      if (required.kind !== "automatic") {
        if (progress.startOfRunRedirectWindowOpened && progress.runStartRedirectRunId === required.runId &&
            progress.originalServerId === required.serverId)
          removePrompt("startOfRunRedirectWindowOpened");
        if (progress.runStartStrengthDecision === "offered" && pending?.runId === required.runId &&
            pending.serverId === required.serverId)
          removePrompt("runStartStrengthDecision");
        if (matchesOffer(required.runId, required.serverId)) removePrompt("runStartReorderWindow");
        if (window?.runId === required.runId && window.serverId === required.serverId) {
          if (progress.runStartIceMoveDecision === "offered") removePrompt("runStartIceMoveDecision");
          if (progress.runStartIceSwapDecision === "offered") removePrompt("runStartIceSwapDecision");
        }
      }
    }
    if ((redirected && matchesLimit(outcome.runStartRedirectRunId, outcome.originalServerId)) ||
        (reorderChosen && matchesLimit(offer.runId, offer.serverId)) ||
        (strengthPaid && matchesLimit(pending?.runId, pending?.serverId)))
      removePrompt("runSpendLimitOffer");

    if (corpChoice && window?.sources?.length) {
      const payment = moved?.payment;
      const sameWindow = moved?.runId === window.runId && moved.serverId === window.serverId;
      const paid = sameWindow && payment && window.sources.some(source =>
        source.sourceDefinitionId === payment.sourceDefinitionId &&
        source.sourceRootPosition === payment.sourceRootPosition &&
        source.creditCost === payment.creditCost &&
        (source.kind === "move"
          ? outcome.fortRunWindowAbility === "move_rezzed_ice_from_other_fort_to_outermost_at_run_start"
          : outcome.fortRunWindowAbility === "swap_rezzed_ice_between_forts_at_run_start"));
      // Spending the last available credit can also close the redirect
      // option. Any renewed offer belongs to the new event.
      if (paid && progress.startOfRunRedirectWindowOpened === true &&
          progress.runStartRedirectRunId === window.runId && progress.originalServerId === window.serverId)
        removePrompt("startOfRunRedirectWindowOpened");
      if (paid && matchesLimit(window.runId, window.serverId))
        removePrompt("runSpendLimitOffer");
      const sameStrength = pending?.serverId === window.serverId && pending.runId === window.runId;
      if (paid && sameStrength && progress.runStartStrengthDecision === "offered")
        removePrompt("runStartStrengthDecision");
      if (paid && matchesOffer(window.runId, window.serverId))
        removePrompt("runStartReorderWindow");
      const closed = paid || (strengthPaid && sameStrength) ||
        (reorderChosen && matchesOffer(window.runId, window.serverId)) ||
        (redirected && window.serverId === outcome.originalServerId &&
          window.runId === outcome.runStartRedirectRunId);
      for (const [kind, key] of [
        ["move", "runStartIceMoveDecision"], ["swap", "runStartIceSwapDecision"],
      ] as const) {
        if (progress[key] !== "offered") continue;
        const offered = window.sources.filter(s => s.kind === kind);
        if (!offered.length) continue;
        const declined = moved?.sources?.filter(s => s.kind === kind);
        if (closed || (sameWindow && outcome[key] === "declined" &&
            offered.length === declined?.length && offered.every((s, i) =>
              s.sourceDefinitionId === declined[i]?.sourceDefinitionId &&
              s.sourceRootPosition === declined[i]?.sourceRootPosition &&
              s.creditCost === declined[i]?.creditCost)))
          removePrompt(key);
      }
    }
    if (
      progress.runStartExposeChoice === true &&
      sameSource(
        "runStartExposeChoiceSourceDefinitionId",
        "runStartExposeSourceDefinitionId",
      ) &&
      typeof outcome.runStartExposePaid === "boolean"
    )
      removePrompt("runStartExposeChoice");
  }
  return { eventOverridesById, supersededByEventId };
}

function answersScoredAgendaDraw(
  opened: NonNullable<PublicEventPayload["scoredAgendaStartDrawOpened"]>,
  { publicPayload: p, type }: PublicGameEvent,
) {
  if ((p.actionType ?? type) !== "resolve_choice" || p.actor !== "corp" || p.sourceDefinitionId !== opened.sourceDefinitionId)
    return false;
  if ("amount" in opened)
    return (p.scoredAgendaStartDrawDecision === "skip" && p.selectedAdditionalDrawCount === 0) ||
      (p.scoredAgendaStartDrawDecision === "draw" && p.selectedAdditionalDrawCount === opened.amount);
  return p.resolvedEffects?.some(e => {
    if (e.kind !== "counter_change" || e.visibility !== "public" || e.side !== "corp" ||
        e.sourceDefinitionId !== opened.sourceDefinitionId || e.counterType !== "franchise") return false;
    const spent = e.reason === "mandatory_draw_skipped" ? 1 : e.reason === "mandatory_draw_skip_declined" ? 0 : undefined;
    return spent !== undefined && e.amount === spent && e.removedCounterAmount === spent &&
      e.remainingCounters === opened.franchiseCounters - spent;
  });
}

function continuesUpgradeBuild(before: PublicEventPayload, after: PublicEventPayload): boolean {
  const drawing = before.upgradeBuildStatus === "drawing";
  const advances = (key: string, fixed = false) => {
    const a = before[key], b = after[key];
    return quantity(a) && quantity(b) && (fixed ? b === a : b >= a);
  };
  return (!drawing || after.upgradeBuildStatus === "complete") &&
    advances("upgradeBuildInstalledCount", drawing) &&
    advances("upgradeBuildCreditsPaid", drawing) &&
    advances("upgradeBuildDrawCount");
}

function hasSeparateOutcome(payload: PublicEventPayload, claimedEffects?: ReadonlySet<number>): boolean {
  const effects = payload.resolvedEffects;
  return hasIndependentDecision(payload) ||
    (effects !== undefined && (!Array.isArray(effects) ||
      effects.some(effect => !effect || !claimedEffects?.has(effect.effectId))));
}
