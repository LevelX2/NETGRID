import { deckTactic } from "../../deck-tactics";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { accessEffectsInZone } from "../../runtime/corp-access-effects";
import {
  currentInstalledAccess,
  accessInstallPreparation,
  ambushInstallExposure,
  projectedAccessAfterRez,
} from "./ambush-access-facts";
import {
  ambushSiteAccess,
  ambushInstallInventory,
  ambushSiteKey,
  definitionSupportsAmbushPlan,
} from "./ambush-install-facts";
import { legalActionResourceCost } from "../../runtime/action-cost";
import {
  isRemoteServerId,
  isChoiceSourceOf,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import {
  hasFreeAccessRunProhibition,
  accessRunProhibitionInstallValue,
} from "./access-run-prohibition-preparation";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import { selectableChoiceOptions } from "../../runtime/choice-option";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { corpCurrentRunAccessServerId } from "../defense/corp-central-defense-facts-adapter";
import { candidateTargetIds } from "../../actions/action-candidate-facts";
import { accessInstalledTrashChoiceSignal } from "./corp-access-installed-trash-choice";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import { corpRdRecyclingSignals } from "./corp-access-zone-preparation";
import { corpMaintenanceAccessSignal } from "./corp-maintenance-access";
import { corpAccessPaymentChoiceSignal } from "./corp-access-payment-choice";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import type { CorpStrategicIntentProfile } from "../../corp-strategic-intent";

import { readCorpCounterBankPreparationQuote } from "../score/corp-counter-bank-score-plan";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";

import { reconstructBeliefState } from "../../belief-state";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";

export const CORP_AMBUSH_COMMITMENT_VERSION =
  "corp_ambush_commitment_v1" as const;

const MATERIAL_KNOWN_ACCESS_THREAT_MINIMUM = 60;
const COMPROMISED_AMBUSH_REUSE_VALUE = 120;
const PREPARED_REMOTE_FOLLOWUP_VALUE = 40;
const ADVANCEMENT_INVESTMENT_VALUE_PER_COUNTER = 20;
const RECYCLING_CLICK_COST_VALUE = 40;
const CREDIT_COST_VALUE = 10;

export function buildCorpAmbushPlanSignals(params: {
  observe?: import("../../plans/corp-decision-observation").CorpOwnerObservation[];
  reservedScoreServerIds?: ReadonlySet<string>;
  reservedScoreCredits?: number;
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  previous: ResidentPlanPortfolio | undefined;
}): CorpAmbushSignal[] {
  const maintenanceAccess = corpMaintenanceAccessSignal(
    params.input,
    params.candidates,
  );
  const accessPayment = corpAccessPaymentChoiceSignal(
    params.input,
    params.candidates,
  );
  const accessProgramBounce = accessProgramTargetChoiceSignal(
    params.input,
    params.candidates,
  );
  const accessInstalledTrash = accessInstalledTrashChoiceSignal(
    params.input,
    params.candidates,
  );
  const reactions = [
    maintenanceAccess,
    accessPayment,
    accessProgramBounce,
    accessInstalledTrash,
  ].filter((signal): signal is CorpAmbushSignal => signal !== undefined);
  const inventory = ambushInstallInventory(params.input, params.candidates);
  const continued = continuedAmbushSignals(params, inventory).filter(
    (signal) =>
      !reactions.some(
        (current) => current.sourceInstanceId === signal.sourceInstanceId,
      ),
  );
  const continuedSourceIds = new Set(
    continued.map((signal) => signal.sourceInstanceId),
  );
  const currentAccessRez = currentInstalledAccessRezSignals(
    params,
    continuedSourceIds,
  );
  const current = [...reactions, ...continued, ...currentAccessRez];
  const strategicIntent = (params.input as AiDecisionInputWithDeckCapabilities)
    .ownCorpStrategicIntent;
  if (!strategicIntent || !corpIntentSupportsAmbush(strategicIntent)) {
    params.observe?.push({
      module: "corp.ambush_and_bluff",
      action: null,
      subject: "new_ambush",
      reason: "intent_excludes_new_ambush",
      retained: false,
    });
    return current;
  }
  const recycling = corpRdRecyclingSignals(
    params.input,
    params.candidates,
    params.previous,
    params.reservedScoreServerIds,
    params.reservedScoreCredits,
  );
  const plannedDecoys = scoreDecoySignals({
    ...params,
    continuedSourceIds,
  });
  const planned = params.input.playerView.own.gripOrHq.flatMap(
    (source): CorpAmbushSignal[] => {
      if (
        continuedSourceIds.has(source.instanceId) ||
        source.known !== true ||
        !source.definitionId ||
        !definitionSupportsAmbushPlan(params.input, source.definitionId)
      ) {
        return [];
      }
      const refusal = inventory.duplicates(source)
        ? "ambush_copy_already_installed"
        : !ambushVisibleConditionsSatisfied(params.input, source.definitionId)
          ? "ambush_missing_visible_condition"
          : !agendaAmbushInstallHasDecisivePayoff(params.input, source)
            ? "ambush_incidental_agenda"
            : undefined;
      if (refusal) {
        if (params.observe)
          for (const candidate of inventory.forSource(source.instanceId)) {
            const site = currentLegalActionsById(params.input).get(
              candidate.actionId,
            )?.payload?.serverId;
            params.observe.push({
              module: "corp.ambush_and_bluff",
              action: candidate.actionId,
              subject: source.instanceId,
              ...(typeof site === "string" ? { site } : {}),
              reason: refusal,
              retained: false,
            });
          }
        return [];
      }
      return visibleGripAmbushSignals(
        params.input,
        inventory.forSource(source.instanceId),
        source,
        undefined,
        params.reservedScoreServerIds,
        params.reservedScoreCredits ?? 0,
        params.observe,
      );
    },
  );

  return [...current, ...plannedDecoys, ...recycling, ...planned];
}

function accessProgramTargetChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpAmbushSignal | undefined {
  const choice = input.playerView.pendingChoice;
  const marking = isChoiceSourceOf(choice?.source, "rip.access_mark") === true;
  if (
    input.side !== "corp" ||
    choice?.kind !== "select_cards" ||
    (!marking &&
      !isChoiceSourceOf(choice.source, "proteus.return_runner_programs")) ||
    choice.side !== "corp" ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.visibility !== (marking ? "public" : "hidden_info_barrier") ||
    choice.minSelections !== (marking ? 1 : 0) ||
    (marking && choice.maxSelections !== 1) ||
    choice.maxSelections <= 0
  ) {
    return undefined;
  }
  const mark = readCompleteChoiceBindings(choice.source, "rip.access_mark");
  const binding =
    mark ??
    readCompleteChoiceBindings(choice.source, "proteus.return_runner_programs");
  if (!binding || binding.stateVersion !== input.playerView.stateVersion) {
    return undefined;
  }
  const { sourceCardId: sourceInstanceId, effectIndex } = binding;
  const location = installedCardLocation(input, sourceInstanceId);
  const sourceDefinitionId = location?.card.definitionId;
  if (
    !sourceDefinitionId ||
    location.card.known !== true ||
    location.card.owner !== "corp" ||
    (!marking && !definitionSupportsProgramBounceAmbush(sourceDefinitionId))
  ) {
    return undefined;
  }
  if (mark) {
    const source =
      planningCardByDefinitionId(sourceDefinitionId)?.engine.accessEffects?.[
        effectIndex
      ];
    const step = source?.effects[mark.stepIndex];
    const activation = source?.installedSourceActivation ?? "requires_rezzed";
    if (
      !source?.sourceZones.includes("installed") ||
      (activation === "requires_rezzed" && location.card.rezzed !== true) ||
      (activation === "unrezzed_only" && location.card.rezzed === true) ||
      step?.kind !== "choose_installed_icebreaker_counter"
    )
      return undefined;
    const advancement = Math.max(
      0,
      Math.floor(location.card.advancementCounters ?? 0),
    );
    if (
      step.scaleBy
        ? advancement <= 0 || mark.amount !== advancement * step.amount
        : mark.amount !== undefined
    )
      return undefined;
  }
  const resolveCandidates = candidates.filter(
    (candidate) =>
      candidate.semanticActionType === "choice.resolve" &&
      candidate.actionType === "resolve_choice",
  );
  if (resolveCandidates.length !== 1) return undefined;
  const resolveAction = exactCurrentChoiceAction(input, choice);
  if (resolveAction?.actionId !== resolveCandidates[0]!.actionId)
    return undefined;
  const selectableOptions = selectableChoiceOptions(choice.options);
  const visiblePrograms = new Map(
    (input.playerView.opponent.rig ?? [])
      .filter(
        (card) =>
          card.known === true &&
          card.owner === "runner" &&
          card.controller === "runner" &&
          card.type === "program" &&
          (!marking || card.subtypes?.includes("icebreaker") === true),
      )
      .map((card) => [card.instanceId, card] as const),
  );
  const optionBindings = selectableOptions.map((option) => ({
    optionId: option.id,
    cardId: typeof option.value === "string" ? option.value : undefined,
  }));
  if (
    optionBindings.length !== visiblePrograms.size ||
    optionBindings.some(
      (binding) =>
        !binding.cardId ||
        binding.optionId !== `card_${binding.cardId}` ||
        !visiblePrograms.has(binding.cardId),
    )
  ) {
    return undefined;
  }
  const selected = optionBindings
    .map((binding) => ({
      ...binding,
      card: visiblePrograms.get(binding.cardId!)!,
    }))
    .sort(
      (left, right) =>
        (marking
          ? Number((left.card.counters?.rip ?? 0) > 0) -
            Number((right.card.counters?.rip ?? 0) > 0)
          : 0) ||
        visibleProgramTargetScore(right.card) -
          visibleProgramTargetScore(left.card) ||
        left.optionId.localeCompare(right.optionId),
    )
    .slice(0, choice.maxSelections);
  const purpose = marking ? "access_icebreaker_mark" : "access_program_bounce";
  return {
    commitmentVersion: CORP_AMBUSH_COMMITMENT_VERSION,
    ambushId: `${purpose}:${choice.choiceId}`,
    sourceDefinitionId,
    sourceInstanceId,
    actionIds: [resolveAction.actionId],
    serverId: location.serverId,
    phase: "trigger",
    purposeCode: `resolve_${purpose}:${sourceInstanceId}`,
    assignedDomainPlanIds: ["corp.ambush_bluff"],
    duplicateAlreadyInstalled: false,
    affordableOrSupportable: true,
    plannedAtStateVersion: input.playerView.stateVersion,
    plannedAdvancementTarget: Math.max(
      0,
      location.card.advancementCounters ?? 0,
    ),
    value: 1_000,
    evidenceCode: `corp_ambush_${purpose}_owned:${sourceInstanceId}`,
    accessProgramTargetChoiceBinding: {
      actionId: resolveAction.actionId,
      choiceId: choice.choiceId,
      choiceSource: choice.source,
      observedAtStateVersion: input.playerView.stateVersion,
      selectedOptionIds: selected.map((entry) => entry.optionId),
      targetProgramInstanceIds: selected.map((entry) => entry.cardId!),
      evidenceCodes: [
        `corp_ambush_${purpose}_owned`,
        "current_engine_choice",
        "visible_target_value",
      ],
    },
  };
}

function definitionSupportsProgramBounceAmbush(definitionId: number): boolean {
  const hint = AI_HINTS_BY_CARD.get(definitionId);
  return (
    (hint?.strategyAnchors?.includes("corp.ambush_bluff") === true ||
      hint?.lineSupport?.includes("corp.ambush_bluff") === true) &&
    hint.targetProfiles?.some(
      (profile) =>
        "purpose" in profile &&
        profile.purpose === "bounce_high_value_runner_program",
    ) === true
  );
}

function visibleProgramTargetScore(card: VisibleCard): number {
  const counters = Object.values(card.counters ?? {}).reduce(
    (sum, value) => sum + (typeof value === "number" ? value : 0),
    0,
  );
  const isIcebreaker = card.subtypes?.some(
    (subtype) => subtype.toLocaleLowerCase() === "icebreaker",
  );
  return (
    (isIcebreaker ? 100_000 : 0) +
    counters * 1_000 +
    Math.max(0, card.installCost ?? 0) * 10 +
    Math.max(0, card.memoryCost ?? 0)
  );
}

function scoreDecoySignals(params: {
  observe?: import("../../plans/corp-decision-observation").CorpOwnerObservation[];
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  continuedSourceIds: ReadonlySet<string>;
}): CorpAmbushSignal[] {
  if (params.input.playerView.own.clicks < 2) return [];
  const followupAgenda = params.input.playerView.own.gripOrHq
    .filter(
      (card) =>
        card.known === true &&
        card.type === "agenda" &&
        card.definitionId !== undefined,
    )
    .sort(
      (left, right) =>
        (left.advancementRequirement ?? Number.MAX_SAFE_INTEGER) -
          (right.advancementRequirement ?? Number.MAX_SAFE_INTEGER) ||
        (right.agendaPoints ?? 0) - (left.agendaPoints ?? 0) ||
        left.instanceId.localeCompare(right.instanceId),
    )[0];
  if (!followupAgenda) return [];

  return params.input.playerView.own.gripOrHq.flatMap(
    (source): CorpAmbushSignal[] => {
      if (
        params.continuedSourceIds.has(source.instanceId) ||
        source.known !== true ||
        !source.definitionId ||
        !readCorpCounterBankPreparationQuote(params.input, source, "corp_hq")
      ) {
        return [];
      }
      const routes = params.candidates
        .filter(
          (candidate) =>
            candidate.semanticActionType === "install.card" &&
            candidate.sourceCardInstanceId === source.instanceId,
        )
        .flatMap((candidate) => {
          const serverId = candidateTargetIds(candidate).find((target) =>
            isRemoteServerId(target),
          );
          const server = params.input.playerView.servers.find(
            (entry) => entry.id === serverId,
          );
          const action = currentLegalActionsById(params.input).get(
            candidate.actionId,
          );
          const creditCost =
            action?.type === "install_card" &&
            action.source === source.instanceId &&
            action.payload?.placement === "root" &&
            action.payload.serverId === serverId
              ? legalActionResourceCost(action, "credits")
              : undefined;
          if (
            !serverId ||
            !server ||
            server.root.length > 0 ||
            server.ice.length === 0 ||
            creditCost === undefined ||
            creditCost > params.input.playerView.own.credits - 1
          ) {
            return [];
          }
          const protection = assessBestFundedCorpScoreProtection({
            serverIce: server.ice,
            runnerRig: params.input.playerView.opponent.rig ?? [],
            runnerSetAside:
              params.input.playerView.specialZones?.setAside ?? [],
            ...(params.input.playerView.opponent.memoryUsed !== undefined
              ? {
                  runnerMemoryUsed: params.input.playerView.opponent.memoryUsed,
                }
              : {}),
            ...(params.input.playerView.opponent.memoryLimit !== undefined
              ? {
                  runnerMemoryLimit:
                    params.input.playerView.opponent.memoryLimit,
                }
              : {}),
            runnerCredits: params.input.playerView.opponent.credits,
            targetServerId: server.id,
            observedAtStateVersion: params.input.playerView.stateVersion,
            availableCorpCredits: params.input.playerView.own.credits,
            availableCorpClicks: params.input.playerView.own.clicks,
            availableCorpAgendaPoints: params.input.playerView.own.agendaPoints,
            scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
            maximumRunnerAccessSuccessProbability: {
              numerator: 1,
              denominator: 2,
            },
          });
          if (
            protection.knowledge !== "known" ||
            protection.protection.runnerAccessSuccessProbability.numerator === 0
          ) {
            return [];
          }
          return [
            {
              candidate,
              serverId,
              creditCost,
              value:
                140 +
                Math.min(3, server.ice.length) * 10 +
                Math.min(
                  20,
                  protection.protection.runnerCreditsRemainingOnBestAccessPath,
                ),
            },
          ];
        })
        .sort(
          (left, right) =>
            right.value - left.value ||
            left.serverId.localeCompare(right.serverId) ||
            left.candidate.actionId.localeCompare(right.candidate.actionId),
        );

      if (params.observe)
        for (const route of routes)
          params.observe.push({
            module: "corp.ambush_and_bluff",
            subject: followupAgenda.instanceId,
            action: route.candidate.actionId,
            site: route.serverId,
            reason: "decoy_site_rank",
            retained: true,
          });
      return routes.map(
        (selected): CorpAmbushSignal => ({
          commitmentVersion: CORP_AMBUSH_COMMITMENT_VERSION,
          ambushId: `score-decoy:${source.instanceId}:${selected.serverId}:${followupAgenda.instanceId}`,
          sourceDefinitionId: source.definitionId!,
          sourceInstanceId: source.instanceId,
          actionIds: [selected.candidate.actionId],
          serverId: selected.serverId,
          phase: "install",
          patternKind: "score_decoy",
          followupAgendaInstanceId: followupAgenda.instanceId,
          runnerCreditsAtPlanStart: params.input.playerView.opponent.credits,
          purposeCode: `establish_score_decoy_then_reassess_followup:${followupAgenda.instanceId}:${selected.serverId}`,
          assignedDomainPlanIds: ["corp.ambush_bluff"],
          duplicateAlreadyInstalled: false,
          affordableOrSupportable: true,
          plannedAtStateVersion: params.input.playerView.stateVersion,
          plannedAdvancementTarget: 1,
          value: selected.value,
          evidenceCode: `corp_score_decoy_preplanned_exact_install:${source.instanceId}:${selected.serverId}:${followupAgenda.instanceId}`,
          installRoute: {
            actionId: selected.candidate.actionId,
            creditCost: selected.creditCost,
            fundingGap: 0,
            costSource: "legal_action",
          },
        }),
      );
    },
  );
}

function visibleGripAmbushSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  source: VisibleCard,
  previous: CorpAmbushSignal | undefined,
  reservedScoreServerIds: ReadonlySet<string> | undefined,
  reservedScoreCredits: number,
  observe?: import("../../plans/corp-decision-observation").CorpOwnerObservation[],
): CorpAmbushSignal[] {
  const accessEffects = accessEffectsInZone(source.definitionId!, "installed");
  const runProhibition = hasFreeAccessRunProhibition(source.definitionId!);
  const occupiesScoreSlot = source.type === "asset" || source.type === "agenda";
  const reservesScoreSlot = (serverId: string) =>
    occupiesScoreSlot && reservedScoreServerIds?.has(serverId) === true;
  const actionsById = currentLegalActionsById(input);
  const ranked = candidates
    .flatMap((candidate) => {
      const serverId = candidateTargetIds(candidate).find(
        (id) =>
          isAmbushRemoteInstallServer(id) ||
          (runProhibition && (id === "hq" || id === "rd")),
      );
      const refuse = (reason: string): never[] => {
        observe?.push({
          module: "corp.ambush_and_bluff",
          action: candidate.actionId,
          subject: source.instanceId,
          ...(serverId ? { site: serverId } : {}),
          reason,
          retained: false,
        });
        return [];
      };
      if (!serverId) return refuse("ambush_unsupported_site");
      if (reservesScoreSlot(serverId))
        return refuse("ambush_score_slot_reserved");
      const legalAction = actionsById.get(candidate.actionId);
      if (
        legalAction?.type !== "install_card" ||
        legalAction.source !== source.instanceId ||
        legalAction.payload?.serverId !== serverId ||
        legalAction.payload.placement !== "root"
      )
        return refuse("ambush_unbound_install");
      const creditCost = legalActionResourceCost(legalAction, "credits");
      if (creditCost === undefined)
        return refuse("ambush_unknown_install_price");
      const accessPreparation =
        accessEffects.length > 0
          ? accessInstallPreparation(
              input,
              source,
              legalAction,
              serverId,
              accessEffects,
              creditCost,
              reservedScoreCredits,
            )
          : undefined;
      if (accessEffects.length > 0 && !accessPreparation)
        return refuse("ambush_unknown_access_terms");
      const server = input.playerView.servers.find(
        (entry) => entry.id === serverId,
      );
      const pairedToll =
        server &&
        accessPreparation &&
        accessPreparation.paymentCredits > 0 &&
        deckTactic(input) === "access_traps" &&
        server.root.every((c) => c.known && c.type === "upgrade") &&
        server.root.some(
          (c) =>
            c.rezzed &&
            !c.maintenance &&
            c.definitionId !== undefined &&
            planningCardByDefinitionId(
              c.definitionId,
            )?.engine.successfulRunFollowups?.some(
              (e) =>
                e.kind === "runner_pay_or_take_tags" &&
                e.creditCost > 0 &&
                e.tags > 0,
            ),
        );
      if (
        serverId !== "new_remote" &&
        (!server || (!runProhibition && server.root.length > 0 && !pairedToll))
      )
        return refuse(server ? "ambush_occupied_site" : "ambush_missing_site");
      const prohibitionValue = runProhibition
        ? accessRunProhibitionInstallValue(input, serverId)
        : undefined;
      if (runProhibition && prohibitionValue === undefined)
        return refuse("ambush_no_run_prohibition");
      return [
        {
          candidate,
          creditCost,
          accessPreparation,
          serverId,
          serverValue:
            prohibitionValue ??
            (server
              ? ordinaryAmbushServerValue(input, server, !!pairedToll)
              : 80),
        },
      ];
    })
    .sort(
      (left, right) =>
        right.serverValue - left.serverValue ||
        Number(right.serverId === previous?.serverId) -
          Number(left.serverId === previous?.serverId) ||
        left.creditCost - right.creditCost ||
        left.serverId.localeCompare(right.serverId) ||
        left.candidate.actionId.localeCompare(right.candidate.actionId),
    );
  if (
    !ranked.length &&
    (runProhibition || (previous && reservesScoreSlot(previous.serverId)))
  )
    return [];
  const plannedAtStateVersion =
    previous?.plannedAtStateVersion ?? input.playerView.stateVersion;
  const plannedAdvancementTarget = Math.max(
    previous?.plannedAdvancementTarget ?? 0,
    ambushAdvancementTarget(input, source.definitionId!),
  );
  // A blocked goal survives a missing quote without borrowing another site's action.
  const routes = ranked.length ? ranked : [undefined];
  const centralReserve = ranked.some(
    (route) => (route.accessPreparation?.paymentCredits ?? 0) > 0,
  )
    ? corpFundedCentralProtectionReserve(input, source.instanceId)
    : 0;
  const exposureFor =
    accessEffects.length && ranked.length
      ? ambushInstallExposure(input, source)
      : undefined;
  return routes.map((selected): CorpAmbushSignal => {
    const serverId = selected?.serverId ?? previous?.serverId ?? "new_remote";
    const accessPreparation = selected?.accessPreparation;
    const requiredCredits = selected
      ? selected.creditCost +
        (accessPreparation
          ? accessPreparation.rezCredits +
            accessPreparation.paymentCredits +
            accessPreparation.reservedScoreCredits
          : 0)
      : undefined;
    // A later access payment competes with the funded central protection.
    // Install/rez-only credits can cover setup, never the access payment.
    const paidAccess =
      accessPreparation && accessPreparation.paymentCredits > 0;

    const unavailableCredits =
      paidAccess && selected
        ? Math.max(
            0,
            (input.playerView.own.installRezOnlyCredits ?? 0) -
              selected.creditCost -
              accessPreparation.rezCredits,
          )
        : 0;
    const fundingGap =
      requiredCredits === undefined
        ? undefined
        : Math.max(
            0,
            requiredCredits +
              (paidAccess ? centralReserve : 0) +
              unavailableCredits -
              input.playerView.own.credits,
          );
    if (observe && selected)
      observe.push({
        module: "corp.ambush_and_bluff",
        subject: source.instanceId,
        action: selected.candidate.actionId,
        site: serverId,
        reason: fundingGap ? "ambush_funding_required" : "ambush_site_rank",
        retained: true,
      });
    const installExposure =
      accessPreparation && selected
        ? exposureFor?.(selected.creditCost, accessPreparation)
        : undefined;
    return {
      commitmentVersion: CORP_AMBUSH_COMMITMENT_VERSION,
      ambushId: `ambush:${ambushSiteKey(source.instanceId, serverId)}`,
      ...(installExposure ? { installExposure } : {}),
      sourceDefinitionId: source.definitionId!,
      sourceInstanceId: source.instanceId,
      actionIds: selected ? [selected.candidate.actionId] : [],
      serverId,
      phase: "install",
      purposeCode: `establish_ambush:${source.definitionId}:${serverId}`,
      assignedDomainPlanIds: ["corp.ambush_bluff"],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      plannedAtStateVersion,
      plannedAdvancementTarget,
      value: selected
        ? 100 +
          selected.serverValue +
          (fundingGap === 0 && installExposure
            ? accessSetupValue(
                installExposure,
                input.playerView.own.gripOrHq.length,
              )
            : 0)
        : 100,
      evidenceCode: selected
        ? `corp_ambush_preplanned_exact_install:${source.definitionId}:${serverId}`
        : `corp_ambush_visible_root_route_unknown:${source.definitionId}:${serverId}`,
      ...(selected && fundingGap !== undefined
        ? {
            installRoute: {
              actionId: selected.candidate.actionId,
              creditCost: selected.creditCost,
              fundingGap,
              ...(paidAccess ? { centralReserve } : {}),
              costSource: "legal_action" as const,
              ...(accessPreparation ? { accessPreparation } : {}),
            },
          }
        : {}),
    };
  });
}

// Compare conditional pressure, not projected damage dealt. The displaced HQ
// effect matters most when this is the only card left in HQ.
function accessSetupValue(
  exposure: NonNullable<CorpAmbushSignal["installExposure"]>,
  hand: number,
) {
  const { installed, forgoneInHq, paymentCredits, rezCredits } = exposure;
  if (installed.threat === null || forgoneInHq.status === "unknown") return 0;
  const foregone = (forgoneInHq.threat ?? 0) / hand;
  return (
    Math.round((installed.threat - foregone) / CREDIT_COST_VALUE) -
    paymentCredits -
    rezCredits
  );
}

function ordinaryAmbushServerValue(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
  pairedToll: boolean,
): number {
  const view = input.playerView;
  const access = ambushSiteAccess(input, server);
  // A known accessible fort can lure the Runner. A visible stop and an
  // unquoted path both rank below an open new remote.
  if (access.knowledge === "unknown") return 70;
  if (access.runnerAccessSuccessProbability.numerator === 0) return 60;
  const tax =
    view.opponent.credits - access.runnerCreditsRemainingOnBestAccessPath;
  return 100 + Number(pairedToll) + Math.min(20, tax);
}

export function corpAmbushAdvanceDispositionEvidence(
  candidate: ActionSemanticCandidate,
  signals: readonly CorpAmbushSignal[],
): string | undefined {
  if (candidate.semanticActionType !== "score.advance_card") return undefined;
  const signal = signals.find(
    (current) =>
      current.sourceInstanceId === candidate.sourceCardInstanceId ||
      candidateTargetIds(candidate).includes(current.sourceInstanceId),
  );
  if (!signal || signal.actionIds.includes(candidate.actionId))
    return undefined;
  if (
    signal.advancementSupportRoute &&
    (signal.phase === "install_support" ||
      signal.phase === "rez_support" ||
      signal.phase === "trigger_support")
  ) {
    return [
      "corp_ambush_advance_deferred_for_exact_support_route",
      signal.sourceInstanceId,
      signal.phase,
      signal.advancementSupportRoute.actionId,
    ].join(":");
  }
  if (signal.phase !== "trigger") return undefined;
  return [
    "corp_ambush_advance_target_already_reached",
    signal.sourceInstanceId,
    Math.max(0, Math.floor(signal.plannedAdvancementTarget)),
  ].join(":");
}

function currentInstalledAccessRezSignals(
  params: {
    input: AiDecisionInput;
    candidates: readonly ActionSemanticCandidate[];
    reservedScoreCredits?: number;
  },
  continuedSourceIds: ReadonlySet<string>,
): CorpAmbushSignal[] {
  const serverId = corpCurrentRunAccessServerId(params.input);
  const server = params.input.playerView.servers.find((s) => s.id === serverId);
  if (!server || server.id === "archives") return [];
  return server.root.flatMap((source): CorpAmbushSignal[] => {
    if (continuedSourceIds.has(source.instanceId)) return [];
    const routes = accessWindowRezRoutes(params, {
      card: source,
      serverId: server.id,
    });
    if (routes.length > 1)
      throw ambushContractFailure(
        params.input,
        routes.map((r) => r.candidate.actionId),
        `Installed access source ${source.instanceId} has ambiguous funded rez actions.`,
      );
    const route = routes[0];
    if (!route || !source.definitionId) return [];
    return [
      {
        commitmentVersion: CORP_AMBUSH_COMMITMENT_VERSION,
        ambushId: `installed-access-rez:${source.instanceId}:${server.id}`,
        sourceDefinitionId: source.definitionId,
        sourceInstanceId: source.instanceId,
        serverId: server.id,
        phase: "trigger",
        patternKind: "access_ambush",
        actionIds: [route.candidate.actionId],
        purposeCode: `activate_current_installed_access_effect:${source.instanceId}:${server.id}`,
        assignedDomainPlanIds: ["corp.ambush_bluff"],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        plannedAtStateVersion: params.input.playerView.stateVersion,
        plannedAdvancementTarget: Math.max(0, source.advancementCounters ?? 0),
        accessThreatProjection: route.afterRez,
        value: 800,
        evidenceCode: `corp_ambush_current_installed_access_rez:${source.instanceId}:${server.id}`,
      },
    ];
  });
}

function accessWindowRezRoutes(
  params: {
    input: AiDecisionInput;
    candidates: readonly ActionSemanticCandidate[];
    reservedScoreCredits?: number;
  },
  location: { card: VisibleCard; serverId: string },
) {
  const { input } = params;
  const sourceDefinitionId = location.card.definitionId;
  const run = input.playerView.run;
  if (
    input.side !== "corp" ||
    location.card.known !== true ||
    location.card.owner !== "corp" ||
    !sourceDefinitionId ||
    location.card.rezzed === true ||
    location.card.maintenance === true ||
    input.playerView.timingPoint !== "run.movement_rez_window" ||
    run?.phase !== "movement" ||
    run.position?.kind !== "server" ||
    run.position.serverId !== run.attackedServerId ||
    corpCurrentRunAccessServerId(input) !== location.serverId
  )
    return [];
  return params.candidates.flatMap((candidate) => {
    if (
      candidate.sourceCardInstanceId !== location.card.instanceId ||
      candidate.actionType !== "rez_card" ||
      candidate.semanticActionType !== "corp_window.rez"
    )
      return [];
    const action = currentLegalActionsById(input).get(candidate.actionId);
    if (
      !action ||
      action.type !== "rez_card" ||
      action.source !== location.card.instanceId ||
      action.payload?.serverId !== location.serverId
    )
      return [];
    const rezCredits = legalActionResourceCost(action, "credits");
    const reservedCredits = params.reservedScoreCredits ?? 0;
    if (
      rezCredits === undefined ||
      !Number.isSafeInteger(reservedCredits) ||
      reservedCredits < 0 ||
      input.playerView.own.credits - rezCredits < reservedCredits
    )
      return [];
    const beforeRez = projectKnownCorpCardAccessEffect({
      input,
      sourceDefinitionId,
      sourceCard: location.card,
    });
    const afterRez = projectedAccessAfterRez(
      input,
      location.card,
      rezCredits,
      true,
    );
    return beforeRez.status !== "unknown" &&
      afterRez.status === "complete" &&
      afterRez.corpCanPayActivation !== false &&
      (afterRez.activationCreditCost ?? 0) + reservedCredits <=
        input.playerView.own.credits - rezCredits &&
      afterRez.threatValue > beforeRez.threatValue
      ? [{ candidate, afterRez }]
      : [];
  });
}

function continuedAmbushSignals(
  params: {
    observe?: import("../../plans/corp-decision-observation").CorpOwnerObservation[];
    reservedScoreServerIds?: ReadonlySet<string>;
    reservedScoreCredits?: number;
    input: AiDecisionInput;
    candidates: readonly ActionSemanticCandidate[];
    previous: ResidentPlanPortfolio | undefined;
  },
  inventory: ReturnType<typeof ambushInstallInventory>,
): CorpAmbushSignal[] {
  if (!params.previous) return [];
  const processedHand = new Set<string>();
  const exactSites = new Set<string>();
  for (const previous of params.previous.instances) {
    if (previous.moduleId !== "corp.ambush_and_bluff") continue;
    const state = previous.moduleState as {
      kind?: string;
      signal?: CorpAmbushSignal;
    };
    if (
      state.kind === "ambush" &&
      state.signal?.phase === "install" &&
      state.signal.serverId !== "new_remote"
    )
      exactSites.add(
        ambushSiteKey(state.signal.sourceInstanceId, state.signal.serverId),
      );
  }
  return params.previous.instances.flatMap((instance): CorpAmbushSignal[] => {
    if (instance.moduleId !== "corp.ambush_and_bluff") return [];
    const moduleState = instance.moduleState as {
      kind?: string;
      signal?: Partial<CorpAmbushSignal>;
    };
    if (moduleState.kind !== "ambush") return [];
    const signal = moduleState.signal;
    if (!signal || signal.commitmentVersion !== CORP_AMBUSH_COMMITMENT_VERSION)
      return [];
    if (
      !signal.sourceInstanceId ||
      !signal.sourceDefinitionId ||
      !Number.isFinite(signal.plannedAdvancementTarget) ||
      !Number.isFinite(signal.plannedAtStateVersion)
    ) {
      throw ambushContractFailure(
        params.input,
        [],
        `Resident ambush plan ${instance.instanceId} has an incomplete sequence commitment.`,
      );
    }
    if (signal.normalAdvanceChoice) return [];
    if (signal.patternKind === "rd_recycle") return []; // Rediscover the exact current source/zone and legal route.
    const sourceInstanceId = signal.sourceInstanceId;
    const sourceDefinitionId = signal.sourceDefinitionId;
    const plannedAdvancementTarget = signal.plannedAdvancementTarget!;
    const visibleGripSource = visibleGripCard(params.input, sourceInstanceId);
    if (visibleGripSource) {
      if (signal.patternKind === "score_decoy") return [];
      if (
        signal.accessPaymentChoiceBinding ||
        processedHand.has(sourceInstanceId) ||
        inventory.duplicates(visibleGripSource) ||
        !ambushVisibleConditionsSatisfied(params.input, sourceDefinitionId) ||
        visibleGripSource.known !== true ||
        visibleGripSource.definitionId !== signal.sourceDefinitionId ||
        !agendaAmbushInstallHasDecisivePayoff(params.input, visibleGripSource)
      )
        return [];
      processedHand.add(sourceInstanceId);
      return visibleGripAmbushSignals(
        params.input,
        inventory.forSource(sourceInstanceId),
        visibleGripSource,
        signal as CorpAmbushSignal,
        params.reservedScoreServerIds,
        params.reservedScoreCredits ?? 0,
        params.observe,
      );
    }
    const location = installedCardLocation(params.input, sourceInstanceId);
    if (!location || location.card.definitionId !== sourceDefinitionId)
      return [];
    if (
      signal.serverId === "new_remote" &&
      exactSites.has(ambushSiteKey(sourceInstanceId, location.serverId))
    )
      return [];
    if (
      signal.accessPaymentChoiceBinding &&
      (!isRemoteServerId(location.serverId) ||
        location.serverId !== signal.serverId ||
        !accessEffectsInZone(sourceDefinitionId, "installed").length)
    )
      return [];
    if (location.serverId === "archives") return [];
    if (
      signal.serverId !== "new_remote" &&
      signal.serverId !== location.serverId
    ) {
      // Another exact owner may legally install the same visible card on a
      // different server. The old ambush commitment no longer owns that
      // location and must retire; a fresh proposal may assess the new board.
      return [];
    }
    if (
      residentScorePlanOwnsInstalledAgenda(
        params.previous!,
        sourceInstanceId,
        location.serverId,
      )
    ) {
      // An installed agenda can have incidental on-access punishment while an
      // exact score project owns its advancement route. Once that project is
      // resident, the older ambush sequence must retire instead of publishing
      // a second disposition for the same advance_card LegalAction.
      return [];
    }
    // Rezzing a score decoy publicly ends its bluff purpose. In particular,
    // the score plan may have rezzed a counter bank for a one-time emergency
    // liquidation. Keeping the old decoy resident after that handoff lets the
    // ambush owner buy the same counter back forever. Retire only this exact
    // cross-owner commitment; ordinary rezzed ambushes still keep their
    // trigger route below.
    if (signal.patternKind === "score_decoy" && location.card.rezzed === true) {
      return [];
    }

    const triggerCandidates = params.candidates.filter(
      (candidate) =>
        candidate.sourceCardInstanceId === sourceInstanceId &&
        candidate.semanticActionType === "card_ability.trigger",
    );
    if (triggerCandidates.length > 1) {
      throw ambushContractFailure(
        params.input,
        triggerCandidates.map((candidate) => candidate.actionId),
        `Resident ambush ${sourceInstanceId} has ambiguous trigger actions; bind the exact on-access ability semantics.`,
      );
    }
    const accessWindowRezCandidates = accessWindowRezRoutes(
      params,
      location,
    ).map((route) => route.candidate);
    if (accessWindowRezCandidates.length > 1) {
      throw ambushContractFailure(
        params.input,
        accessWindowRezCandidates.map((candidate) => candidate.actionId),
        `Resident ambush ${sourceInstanceId} has ambiguous funded access-window rez actions.`,
      );
    }
    const exactTriggerCandidate =
      triggerCandidates[0] ?? accessWindowRezCandidates[0];
    const runnerKnowledge = reconstructBeliefState(
      params.input,
    ).corpOpponentModel?.runnerKnownCorpCardMemory.find(
      (entry) => entry.cardInstanceId === sourceInstanceId,
    );
    const accessThreatProjection = runnerKnowledge
      ? currentInstalledAccess(params.input, location.card)
      : undefined;
    const recycleCandidates = params.candidates
      .filter(
        (candidate) =>
          candidate.semanticActionType ===
            "corp_board.return_installed_card_to_hq" &&
          candidateTargetIds(candidate).includes(sourceInstanceId) &&
          candidate.sourceCardInstanceId !== undefined &&
          candidate.sourceDefinitionId !== undefined,
      )
      .sort(
        (left, right) =>
          recyclingActionCostValue(left) - recyclingActionCostValue(right) ||
          left.actionId.localeCompare(right.actionId),
      );
    const recycleCandidate = recycleCandidates[0];
    const recycleCostKnown =
      recycleCandidate?.costProfile.costKnownStatus !== "unknown";
    const knownThreatMaterial =
      accessThreatProjection?.status === "complete" &&
      accessThreatProjection.corpCanPayActivation !== false &&
      accessThreatProjection.threatValue >=
        MATERIAL_KNOWN_ACCESS_THREAT_MINIMUM;
    const knownThreatWeak =
      accessThreatProjection?.status === "not_applicable" ||
      (accessThreatProjection?.status === "complete" && !knownThreatMaterial);
    const currentCounters = Math.max(0, location.card.advancementCounters ?? 0);
    const accessPunishValue = accessThreatProjection?.threatValue ?? 0;
    const advancementInvestmentValue =
      currentCounters * ADVANCEMENT_INVESTMENT_VALUE_PER_COUNTER;
    const preparedRemoteFollowupValue =
      signal.patternKind === "score_decoy" ? PREPARED_REMOTE_FOLLOWUP_VALUE : 0;
    const recyclingCostValue = recycleCandidate
      ? recyclingActionCostValue(recycleCandidate)
      : 0;
    const holdValue = accessPunishValue + advancementInvestmentValue;
    const recycleValue =
      COMPROMISED_AMBUSH_REUSE_VALUE +
      preparedRemoteFollowupValue -
      recyclingCostValue;
    const advancementTarget = Math.max(0, Math.floor(plannedAdvancementTarget));
    const advanceCandidates = params.candidates.filter(
      (candidate) =>
        candidate.semanticActionType === "score.advance_card" &&
        (candidate.sourceCardInstanceId === sourceInstanceId ||
          candidateTargetIds(candidate).includes(sourceInstanceId)),
    );
    if (advanceCandidates.length > 1) {
      throw ambushContractFailure(
        params.input,
        advanceCandidates.map((candidate) => candidate.actionId),
        `Resident ambush ${sourceInstanceId} has ambiguous advancement actions.`,
      );
    }
    // A known card without an access effect has lost its bluff purpose.
    // Current counters are sunk investment, not a reason to buy them back.
    // Weak but real access effects may still improve through advancement.
    const advancementHasPurpose =
      runnerKnowledge === undefined ||
      accessThreatProjection?.status !== "not_applicable";
    const supportRoute = advancementHasPurpose
      ? ambushAdvancementSupportRoute({
          input: params.input,
          candidates: params.candidates,
          sourceInstanceId,
          serverId: location.serverId,
          currentCounters,
          advancementTarget,
        })
      : undefined;
    const selectRecycle =
      supportRoute === undefined &&
      exactTriggerCandidate === undefined &&
      runnerKnowledge !== undefined &&
      recycleCandidate !== undefined &&
      recycleCostKnown &&
      knownThreatWeak &&
      recycleValue > holdValue;
    const selected =
      supportRoute?.candidate ??
      exactTriggerCandidate ??
      (selectRecycle
        ? recycleCandidate
        : advancementHasPurpose && currentCounters < advancementTarget
          ? advanceCandidates[0]
          : undefined);
    const phase =
      supportRoute?.phase === "install"
        ? ("install_support" as const)
        : supportRoute?.phase === "rez"
          ? ("rez_support" as const)
          : supportRoute?.phase === "trigger"
            ? ("trigger_support" as const)
            : exactTriggerCandidate !== undefined
              ? ("trigger" as const)
              : selectRecycle
                ? ("recycle" as const)
                : advancementHasPurpose && currentCounters < advancementTarget
                  ? ("advance" as const)
                  : ("trigger" as const);
    const {
      advancementSupportRoute: _previousAdvancementSupportRoute,
      accessPaymentChoiceBinding: _expiredPayment,
      installRoute: _completedInstall,
      installExposure: _oldExposure,
      recycleRoute: _oldRecycle,
      accessThreatProjection: _oldThreat,
      compromisedDisposition: _oldDisposition,
      ...retainedSignal
    } = signal as CorpAmbushSignal;
    return [
      {
        ...retainedSignal,
        ...(signal.accessPaymentChoiceBinding
          ? {
              ambushId: `ambush:${ambushSiteKey(sourceInstanceId, location.serverId)}`,
              plannedAtStateVersion: params.input.playerView.stateVersion,
              plannedAdvancementTarget: currentCounters,
            }
          : {}),
        serverId: location.serverId,
        phase,
        actionIds: selected ? [selected.actionId] : [],
        purposeCode:
          phase === "install_support"
            ? `install_ambush_advancement_support:${sourceInstanceId}:${location.serverId}`
            : phase === "rez_support"
              ? `rez_ambush_advancement_support:${sourceInstanceId}:${location.serverId}`
              : phase === "trigger_support"
                ? `convert_ambush_advancement_support:${sourceInstanceId}:${location.serverId}`
                : phase === "recycle"
                  ? "recycle_compromised_ambush_to_hq"
                  : phase === "advance"
                    ? `advance_committed_ambush_to:${advancementTarget}`
                    : "wait_for_or_convert_committed_ambush_access",
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: selected !== undefined || phase === "trigger",
        value:
          phase === "trigger_support"
            ? 900
            : phase === "rez_support"
              ? 850
              : phase === "install_support"
                ? 340
                : phase === "trigger" && selected
                  ? 800
                  : phase === "recycle"
                    ? 360
                    : phase === "advance"
                      ? runnerKnowledge
                        ? 220
                        : 300
                      : knownThreatMaterial
                        ? (accessThreatProjection?.threatValue ?? 0)
                        : 0,
        evidenceCode:
          phase === "install_support"
            ? `corp_ambush_advancement_support_exact_install:${supportRoute?.supportSourceInstanceId}:${sourceInstanceId}:${location.serverId}`
            : phase === "rez_support"
              ? `corp_ambush_advancement_support_exact_rez:${supportRoute?.supportSourceInstanceId}:${sourceInstanceId}:${location.serverId}`
              : phase === "trigger_support"
                ? `corp_ambush_advancement_support_exact_trigger:${supportRoute?.supportSourceInstanceId}:${sourceInstanceId}:${location.serverId}`
                : phase === "recycle"
                  ? `corp_ambush_recycle_selected:${signal.sourceInstanceId}`
                  : runnerKnowledge && knownThreatMaterial
                    ? `corp_ambush_hold_selected_for_material_known_threat:${signal.sourceInstanceId}`
                    : selected
                      ? `corp_ambush_sequence_exact_${phase}:${signal.sourceInstanceId}`
                      : `corp_ambush_sequence_waiting_for_access:${signal.sourceInstanceId}`,
        runnerKnowledgeState: runnerKnowledge ? "known_exact" : "unknown",
        bluffCompromised: runnerKnowledge !== undefined,
        ...(runnerKnowledge
          ? {
              compromisedDisposition:
                phase === "recycle"
                  ? ("recycle_to_hq" as const)
                  : phase === "trigger" && exactTriggerCandidate !== undefined
                    ? ("trigger_on_access" as const)
                    : ("hold_known_threat" as const),
            }
          : {}),
        ...(accessThreatProjection ? { accessThreatProjection } : {}),
        decisionEvidenceCodes: [
          ...(runnerKnowledge
            ? [
                "runner_knows_installed_corp_card_exact",
                "corp_ambush_bluff_compromised",
              ]
            : []),
          ...(runnerKnowledge && recycleCandidate
            ? ["corp_ambush_recycle_route_available"]
            : []),
          ...(runnerKnowledge && recycleCandidate && !recycleCostKnown
            ? ["corp_ambush_recycling_cost_unknown"]
            : []),
          ...(runnerKnowledge
            ? [
                `corp_ambush_access_punish_value:${accessPunishValue}`,
                `corp_ambush_advancement_investment_value:${advancementInvestmentValue}`,
                `corp_ambush_reuse_value:${COMPROMISED_AMBUSH_REUSE_VALUE}`,
                `corp_ambush_prepared_remote_followup_value:${preparedRemoteFollowupValue}`,
                `corp_ambush_recycling_cost_value:${recyclingCostValue}`,
              ]
            : []),
          ...(phase === "recycle"
            ? ["corp_ambush_recycle_selected"]
            : runnerKnowledge && knownThreatMaterial
              ? [
                  "corp_ambush_known_access_threat_material",
                  "corp_ambush_hold_selected_for_material_known_threat",
                ]
              : runnerKnowledge && knownThreatWeak
                ? ["corp_ambush_known_access_threat_not_applicable"]
                : []),
        ],
        ...(phase === "recycle" && recycleCandidate
          ? {
              recycleRoute: {
                actionId: recycleCandidate.actionId,
                recyclerSourceInstanceId:
                  recycleCandidate.sourceCardInstanceId!,
                recyclerSourceDefinitionId:
                  recycleCandidate.sourceDefinitionId!,
                targetCardInstanceId: sourceInstanceId,
              },
            }
          : {}),
        ...(supportRoute
          ? {
              advancementSupportRoute: {
                phase: supportRoute.phase,
                actionId: supportRoute.candidate.actionId,
                supportSourceInstanceId: supportRoute.supportSourceInstanceId,
                supportSourceDefinitionId:
                  supportRoute.supportSourceDefinitionId,
                targetCardInstanceId: sourceInstanceId,
                serverId: location.serverId,
                creditCost: supportRoute.creditCost,
              },
            }
          : {}),
      },
    ];
  });
}

function recyclingActionCostValue(candidate: ActionSemanticCandidate): number {
  return (
    Math.max(0, candidate.costProfile.clickCost ?? 0) *
      RECYCLING_CLICK_COST_VALUE +
    Math.max(0, candidate.costProfile.creditCost ?? 0) * CREDIT_COST_VALUE
  );
}

function residentScorePlanOwnsInstalledAgenda(
  previous: ResidentPlanPortfolio,
  agendaInstanceId: string,
  serverId: string,
): boolean {
  return previous.instances.some((instance) => {
    if (
      instance.moduleId !== "corp.score_agenda" ||
      instance.viability === "completed" ||
      instance.viability === "abandoned"
    ) {
      return false;
    }
    const moduleState = instance.moduleState as {
      kind?: string;
      signal?: {
        agendaInstanceId?: string;
        serverId?: string;
      };
    };
    return (
      moduleState.kind === "score" &&
      moduleState.signal?.agendaInstanceId === agendaInstanceId &&
      moduleState.signal.serverId === serverId
    );
  });
}

function corpIntentSupportsAmbush(intent: CorpStrategicIntentProfile): boolean {
  return (
    intent.side === "corp" &&
    intent.punishPlan.includes("corp.ambush_bluff") &&
    !intent.rejectedIntents.includes("corp.ambush_bluff_blocked") &&
    intent.confidence !== "low"
  );
}

function ambushVisibleConditionsSatisfied(
  input: AiDecisionInput,
  definitionId: number,
): boolean {
  const hint = AI_HINTS_BY_CARD.get(definitionId);
  if (!hint) return false;
  const installedCondition = planningCardByDefinitionId(
    definitionId,
  )?.engine.accessEffects?.find(
    (effect) => effect.condition?.kind === "runner_has_installed_cards",
  )?.condition;
  if (
    installedCondition?.kind === "runner_has_installed_cards" &&
    !(input.playerView.opponent.rig ?? []).some(
      (card) =>
        card.known &&
        card.controller === "runner" &&
        (installedCondition.target === "daemon"
          ? card.type === "program" && card.subtypes?.includes("daemon")
          : card.type === installedCondition.target),
    )
  )
    return false;
  if (
    hint.conditions?.some(
      (condition) => condition.kind === "requires_runner_tagged",
    ) &&
    input.playerView.opponent.tags <= 0
  ) {
    return false;
  }
  if (
    hint.effects?.some(
      (effect) =>
        effect.kind === "program_trash" &&
        effect.scope === "installed_program" &&
        effect.timing === "on_access",
    ) &&
    !(input.playerView.opponent.rig ?? []).some(
      (card) => card.known && card.type === "program",
    )
  ) {
    return false;
  }
  return true;
}

function agendaAmbushInstallHasDecisivePayoff(
  input: AiDecisionInput,
  source: VisibleCard,
): boolean {
  if (source.type !== "agenda") return true;
  if (!source.definitionId) return false;
  const projection = projectKnownCorpCardAccessEffect({
    input,
    sourceDefinitionId: source.definitionId,
    sourceCard: source,
  });
  return (
    projection.status === "complete" &&
    projection.corpCanPayActivation !== false &&
    projection.damage?.runnerSurvivable === false
  );
}

function ambushAdvancementTarget(
  input: AiDecisionInput,
  definitionId: number,
): number {
  const hint = AI_HINTS_BY_CARD.get(definitionId);
  const requiresCounters = hint?.conditions?.some(
    (condition) => condition.kind === "requires_advancement_counter",
  );
  if (!requiresCounters) return 0;
  const scalablePayoff = hint?.requiredMechanics?.some((mechanic) =>
    [
      "source_advancement_counter_count",
      "damage_from_source_advancement_counters",
    ].includes(mechanic),
  );
  return scalablePayoff && corpHasAmbushAdvancementSupport(input) ? 2 : 1;
}

function corpHasAmbushAdvancementSupport(input: AiDecisionInput): boolean {
  return [
    ...input.playerView.own.gripOrHq,
    ...input.playerView.servers.flatMap((server) => server.root),
  ].some(
    (card) =>
      card.known === true &&
      card.definitionId !== undefined &&
      AI_HINTS_BY_CARD.get(card.definitionId)?.planRoles.includes(
        "ambush_advancement_support",
      ) === true,
  );
}

function ambushAdvancementSupportRoute(params: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  sourceInstanceId: string;
  serverId: string;
  currentCounters: number;
  advancementTarget: number;
}):
  | {
      phase: "install" | "rez" | "trigger";
      candidate: ActionSemanticCandidate;
      supportSourceInstanceId: string;
      supportSourceDefinitionId: number;
      creditCost: number;
    }
  | undefined {
  if (params.advancementTarget - params.currentCounters < 2) return undefined;
  const server = params.input.playerView.servers.find(
    (entry) => entry.id === params.serverId,
  );
  if (!server) return undefined;
  const supports = server.root.filter(
    (card) =>
      card.instanceId !== params.sourceInstanceId &&
      card.known === true &&
      card.definitionId !== undefined &&
      AI_HINTS_BY_CARD.get(card.definitionId)?.planRoles.includes(
        "ambush_advancement_support",
      ) === true,
  );
  const installedSupportIds = new Set(supports.map((card) => card.instanceId));
  const rankedTrigger = params.candidates
    .filter((candidate) => {
      if (
        candidate.semanticActionType !== "card_ability.trigger" ||
        !candidate.sourceCardInstanceId ||
        !installedSupportIds.has(candidate.sourceCardInstanceId)
      ) {
        return false;
      }
      const action = currentLegalActionsById(params.input).get(
        candidate.actionId,
      );
      return (
        action?.payload?.fortRunWindowAbility ===
          "add_advancement_counters_after_passing_last_ice_on_this_fort" &&
        action.payload.targetCardId === params.sourceInstanceId &&
        action.payload.serverId === params.serverId
      );
    })
    .sort((left, right) => left.actionId.localeCompare(right.actionId));
  const trigger = rankedTrigger[0];
  if (trigger?.sourceCardInstanceId && trigger.sourceDefinitionId) {
    return {
      phase: "trigger",
      candidate: trigger,
      supportSourceInstanceId: trigger.sourceCardInstanceId,
      supportSourceDefinitionId: trigger.sourceDefinitionId,
      creditCost: trigger.costProfile.creditCost ?? 0,
    };
  }
  const unrezzedSupports = new Set(
    supports
      .filter((card) => card.rezzed !== true)
      .map((card) => card.instanceId),
  );
  const rez = params.candidates
    .filter(
      (candidate) =>
        candidate.semanticActionType === "corp_window.rez" &&
        candidate.sourceCardInstanceId !== undefined &&
        unrezzedSupports.has(candidate.sourceCardInstanceId),
    )
    .sort((left, right) => left.actionId.localeCompare(right.actionId))[0];
  if (rez?.sourceCardInstanceId && rez.sourceDefinitionId) {
    return {
      phase: "rez",
      candidate: rez,
      supportSourceInstanceId: rez.sourceCardInstanceId,
      supportSourceDefinitionId: rez.sourceDefinitionId,
      creditCost: rez.costProfile.creditCost ?? 0,
    };
  }
  if (supports.length > 0) return undefined;
  const gripSupportIds = new Set(
    params.input.playerView.own.gripOrHq
      .filter(
        (card) =>
          card.known === true &&
          card.definitionId !== undefined &&
          AI_HINTS_BY_CARD.get(card.definitionId)?.planRoles.includes(
            "ambush_advancement_support",
          ) === true,
      )
      .map((card) => card.instanceId),
  );
  const installs = params.candidates
    .filter(
      (candidate) =>
        candidate.semanticActionType === "install.card" &&
        candidate.sourceCardInstanceId !== undefined &&
        gripSupportIds.has(candidate.sourceCardInstanceId) &&
        candidateTargetIds(candidate).includes(params.serverId),
    )
    .flatMap((candidate) => {
      const action = currentLegalActionsById(params.input).get(
        candidate.actionId,
      );
      const creditCost = action
        ? legalActionResourceCost(action, "credits")
        : undefined;
      if (
        creditCost === undefined ||
        params.input.playerView.own.credits - creditCost < 5
      ) {
        return [];
      }
      return [{ candidate, creditCost }];
    })
    .sort((left, right) =>
      left.candidate.actionId.localeCompare(right.candidate.actionId),
    );
  const install = installs[0];
  if (
    !install?.candidate.sourceCardInstanceId ||
    !install.candidate.sourceDefinitionId
  )
    return undefined;
  return {
    phase: "install",
    candidate: install.candidate,
    supportSourceInstanceId: install.candidate.sourceCardInstanceId,
    supportSourceDefinitionId: install.candidate.sourceDefinitionId,
    creditCost: install.creditCost,
  };
}

function visibleGripCard(
  input: AiDecisionInput,
  instanceId: string,
): VisibleCard | undefined {
  return input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === instanceId,
  );
}

function installedCardLocation(
  input: AiDecisionInput,
  instanceId: string,
): { card: VisibleCard; serverId: string } | undefined {
  for (const server of input.playerView.servers) {
    const card = server.root.find((entry) => entry.instanceId === instanceId);
    if (card) return { card, serverId: server.id };
  }
  return undefined;
}

function isAmbushRemoteInstallServer(value: string): boolean {
  return value === "new_remote" || isRemoteServerId(value);
}

function ambushContractFailure(
  input: AiDecisionInput,
  unresolvedActionIds: string[],
  removalCondition: string,
): PlanResolutionFailure {
  return new PlanResolutionFailure("missing_plan_module_coverage", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((action) => action.type),
    unresolvedActionIds,
    owner: "plan_module",
    removalCondition,
  });
}
