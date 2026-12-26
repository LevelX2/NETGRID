import { currentCorpRestrictedCreditBanks } from "../runtime/corp-restricted-credit-reserve";
import type { CorpGenericDefenseSignal } from "./corp-defense-contracts";
import type { PlanSchedulerContext } from "./plan-scheduler";

export function corpGenericDefensePriorityClass(
  genericSignals: readonly CorpGenericDefenseSignal[],
): "P2" | "P3" | "P5" | "P6" {
  if (
    genericSignals.some(
      (signal) =>
        signal.urgent &&
        ((signal.phase === "prepare_access_protection" &&
          signal.defenseId.startsWith("innermost-hq-ice-operation:")) ||
          signal.phase === "install_ice" ||
          signal.phase === "install_defense_support" ||
          signal.phase === "repair_ice_counters" ||
          signal.phase === "fund_rez_reserve" ||
          signal.phase === "resolve_install_targets" ||
          signal.phase === "resolve_rez_subtype" ||
          signal.phase === "resolve_encounter_augmentation" ||
          signal.phase === "resolve_root_to_hq" ||
          signal.phase === "resolve_maintenance_pair_strain_repair" ||
          signal.phase === "resolve_global_ice_strain" ||
          signal.phase === "resolve_successful_run_grip_shuffle" ||
          signal.phase === "resolve_start_subtype_strain_repair" ||
          signal.phase === "resolve_corp_maintenance" ||
          signal.phase === "resolve_ice_reserve" ||
          signal.phase === "resolve_archives_root_rez" ||
          signal.phase === "resolve_sysop_root_support" ||
          signal.phase === "deploy_sysop_root_support" ||
          signal.phase === "deploy_multicompile" ||
          signal.phase === "resolve_multicompile" ||
          signal.phase === "prepare_critical_path" ||
          signal.phase === "resolve_critical_path" ||
          signal.phase === "resolve_run_redirect" ||
          signal.phase === "resolve_rez_or_trash" ||
          signal.phase === "resolve_temporary_named_ice_rez" ||
          signal.phase === "resolve_ice_rez_payment" ||
          signal.phase === "resolve_program_trash" ||
          signal.phase === "resolve_breaker_counter" ||
          signal.phase === "resolve_hardware_trash" ||
          signal.phase === "resolve_post_pass_ice_lifecycle" ||
          signal.phase === "resolve_strength_counter_transfer" ||
          (signal.phase === "draw_for_ice" &&
            signal.centralPressure === "terminal") ||
          signal.phase === "activate_run_defense" ||
          signal.phase === "recover_exposed_agenda" ||
          signal.phase === "pass_encounter" ||
          (signal.phase === "rez_response" &&
            signal.rezWindowVerdict === "productive")),
    )
  )
    return "P2";
  if (
    genericSignals.some(
      (signal) =>
        // Current executability does not make ordinary remote prebuild expire.
        // Its exact parent remains P6; score support has a separate delegated
        // contract, and concrete central pressure retains its own priority.
        signal.handArchiveDrawHorizon !== undefined ||
        ((signal.phase === "prepare_maintenance" ||
          signal.phase === "repair_ice_maintenance") &&
          signal.centralPressure === "material") ||
        (signal.immediateInstallSupport && signal.parentKind !== "remote") ||
        (signal.phase === "install_defense_support" &&
          signal.protectedCentralServerId !== undefined &&
          signal.centralPressure === "material") ||
        (signal.phase === "install_ice" &&
          (signal.installRoute?.progressKind ===
            "scoreline_central_tax_allocation" ||
            signal.centralPressure === "material" ||
            signal.centralPressure === "acute")),
    )
  ) {
    return "P3";
  }
  if (
    genericSignals.some(
      (signal) =>
        (signal.phase === "rez_response" &&
          signal.rezWindowVerdict === "productive") ||
        signal.phase === "repair_ice_counters" ||
        signal.phase === "purchase_paid_fort_ice_strength",
    )
  )
    return "P5";
  if (
    genericSignals.some(
      (signal) =>
        (signal.serverId === "hq" ||
          signal.serverId === "rd" ||
          signal.installedAccessReceiver !== undefined) &&
        signal.value > 8,
    )
  )
    return "P5";
  return "P6";
}

export function genericDefenseFundingRequirement(
  signal: CorpGenericDefenseSignal,
  currentCredits?: number,
):
  | Readonly<{
      gap: number;
      targetCredits?: number;
      iceInstanceId: string;
    }>
  | undefined {
  if (signal.centralPair && signal.centralPair.gap > 0 && signal.installRoute) {
    return {
      gap: signal.centralPair.gap,
      targetCredits: signal.centralPair.target,
      iceInstanceId: signal.installRoute.projection.sourceCardInstanceId,
    };
  }
  if (
    signal.phase === "install_ice" &&
    (signal.installRoute?.disposition === "funding_only" ||
      (signal.installRoute?.disposition === "productive" &&
        !signal.installRoute.projection.funded))
  ) {
    const projection = signal.installRoute.projection;
    const gap =
      projection.after.minimumAdditionalCreditsToSatisfy ??
      signal.installRoute.rezFundingGap;
    if (typeof gap !== "number" || !Number.isSafeInteger(gap) || gap <= 0) {
      return undefined;
    }
    const targetCredits =
      currentCredits === undefined ? undefined : currentCredits + gap;
    if (
      currentCredits !== undefined &&
      (!Number.isSafeInteger(currentCredits) ||
        currentCredits < 0 ||
        !Number.isSafeInteger(targetCredits))
    )
      return undefined;
    return {
      gap,
      ...(targetCredits !== undefined ? { targetCredits } : {}),
      iceInstanceId: projection.sourceCardInstanceId,
    };
  }
  const reserve = signal.rezReserveNeed;
  const restrictedCredits = reserve?.storedRestrictedCredits ?? 0;
  if (
    signal.phase !== "fund_rez_reserve" ||
    !signal.targetIceInstanceId ||
    !reserve ||
    !Number.isSafeInteger(reserve.currentCredits) ||
    !Number.isSafeInteger(reserve.requiredCredits) ||
    !Number.isSafeInteger(reserve.fundingGap) ||
    reserve.fundingGap <= 0 ||
    !Number.isSafeInteger(restrictedCredits) ||
    restrictedCredits < 0 ||
    reserve.currentCredits < 0 ||
    reserve.requiredCredits <= reserve.currentCredits ||
    reserve.fundingGap !==
      reserve.requiredCredits - reserve.currentCredits - restrictedCredits
  ) {
    return undefined;
  }
  return {
    gap: reserve.fundingGap,
    targetCredits: reserve.requiredCredits - restrictedCredits,
    iceInstanceId: signal.targetIceInstanceId,
  };
}

export function genericDefenseFundingRequirementIsCurrent(
  context: PlanSchedulerContext,
  signal: CorpGenericDefenseSignal,
  requirement: Readonly<{
    gap: number;
    targetCredits?: number;
    iceInstanceId: string;
  }>,
): boolean {
  const expected = genericDefenseFundingRequirement(
    signal,
    context.input.playerView.own.credits,
  );
  if (
    !expected ||
    expected.gap !== requirement.gap ||
    expected.targetCredits !== requirement.targetCredits ||
    expected.iceInstanceId !== requirement.iceInstanceId
  )
    return false;
  if (signal.phase === "install_ice") {
    const pair = signal.centralPair;
    if (
      pair &&
      (pair.stateVersion !== context.input.playerView.stateVersion ||
        pair.target !== context.input.playerView.own.credits + pair.gap)
    )
      return false;
    return signal.installRoute?.projection.targetServerId === signal.serverId;
  }
  const reserve = signal.rezReserveNeed;
  const ice = context.input.playerView.servers
    .find((server) => server.id === signal.serverId)
    ?.ice.find(
      (candidate) => candidate.instanceId === requirement.iceInstanceId,
    );
  const quote = ice?.effectiveRezCostQuote;
  return (
    signal.phase === "fund_rez_reserve" &&
    reserve?.observedAtStateVersion === context.input.playerView.stateVersion &&
    reserve.currentCredits === context.input.playerView.own.credits &&
    reserve.requiredCredits - (reserve.storedRestrictedCredits ?? 0) ===
      requirement.targetCredits &&
    ice?.rezzed !== true &&
    quote?.context === "installed" &&
    quote.cardId === requirement.iceInstanceId &&
    quote.targetServerId === signal.serverId &&
    quote.projectedServerId === signal.serverId &&
    quote.expiresAtStateVersion === context.input.playerView.stateVersion &&
    quote.complete === true &&
    quote.mandatoryAdditionalCosts.agendaPoints === 0 &&
    quote.finalCredits === reserve.requiredCredits &&
    (reserve.storedRestrictedCredits ?? 0) ===
      Math.max(
        0,
        ...currentCorpRestrictedCreditBanks(context.input)
          .filter(
            (bank) =>
              bank.advancementCounters > 0 &&
              bank.generalCreditsAvailable ===
                context.input.playerView.own.credits,
          )
          .map((bank) => bank.creditsPerCounter * bank.advancementCounters),
      )
  );
}
