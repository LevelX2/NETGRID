import { isCorpHandArchiveChoiceSource } from "../actions/corp-hand-archive-facts";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import {
  isCardDefinitionId,
  RUNNER_BAD_PUBLICITY_RESPONSE,
  CORP_FORT_RUN_ICE_RESERVE_KIND,
  readCorpSuccessfulRunInterventionSource,
  isChoiceSourceOf,
  isBoundChoiceSource,
} from "@netgrid/shared";
import { isExistingRunServerId, isNonNegativeSafeInteger, isNonEmptyString } from "./values";

import type {
  ChoiceContext,
  ChoiceOption,
  OptionMetadata,
  OptionValue,
} from "./choice-context";

export function sanitizeCorpMetadata(
  {
    choice,
    playerViewSide,
    playerViewStateVersion,
    servers,
  }: Pick<
    ChoiceContext,
    "choice" | "playerViewSide" | "playerViewStateVersion" | "servers"
  >,
  option: ChoiceOption,
  value: OptionValue,
  metadata: OptionMetadata,
) {
  if (isChoiceSourceOf(choice.source, "corp_run_start.marker_order")) {
    const m = option.metadata;
    if (playerViewSide !== "corp" || choice.side !== "corp" || choice.stateVersion !== playerViewStateVersion ||
        !m || !isCardDefinitionId(m.sourceDefinitionId) || typeof value !== "string" ||
        option.id !== `marker_${value}` || (m.optionKind !== "core" && m.optionKind !== "net") ||
        !Number.isSafeInteger(m.amount) || m.amount! <= 0 ||
        !Number.isSafeInteger(m.secondaryAmount) || m.secondaryAmount! <= 0)
      throw Error("corp_marker_order_metadata_invalid");
    return { sourceDefinitionId: m.sourceDefinitionId, amount: m.amount!,
      secondaryAmount: m.secondaryAmount!, optionKind: m.optionKind };
  }
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    choice.source === RUNNER_BAD_PUBLICITY_RESPONSE &&
    option.id !== "decline"
  ) {
    const m = option.metadata;
    const [stage, source, sysop] = option.id.split(":");
    const isRez = stage === "rez";
    if (
      choice.stateVersion !== playerViewStateVersion ||
      value !== option.id ||
      !m ||
      (stage !== "rez" && stage !== "prevent") ||
      m.optionKind !== (isRez ? "bad_publicity_response_rez" : "bad_publicity_response_prevent") ||
      !isNonNegativeSafeInteger(m.creditCost) ||
      !isNonNegativeSafeInteger(m.preventionPoolCreditCost) ||
      !isNonNegativeSafeInteger(m.amount) ||
      !isNonNegativeSafeInteger(m.secondaryAmount) ||
      m.secondaryAmount === 0 ||
      !isExistingRunServerId(m.targetServerId) ||
      !isCardDefinitionId(m.targetDefinitionId) ||
      !servers.some((fort) => fort.id === m.targetServerId &&
        visibleInstalledRoot(fort).some((c) => c.known && c.controller === "corp" &&
          c.instanceId === source && c.definitionId === m.targetDefinitionId &&
          (c.rezzed === true) !== isRez)) ||
      (isRez ? sysop !== undefined : (!isCardDefinitionId(m.sourceDefinitionId) ||
        !servers.some((fort) => visibleInstalledRoot(fort).some((c) => c.known && c.rezzed &&
          c.controller === "corp" && c.subtypes?.includes("sysop") &&
          c.instanceId === sysop && c.definitionId === m.sourceDefinitionId))))
    ) throw Error("corp_bad_publicity_response_actor_quote_invalid");
    metadata = {
      ...metadata,
      optionKind: m.optionKind,
      creditCost: m.creditCost,
      preventionPoolCreditCost: m.preventionPoolCreditCost,
      amount: m.amount,
      secondaryAmount: m.secondaryAmount,
      targetServerId: m.targetServerId,
      targetDefinitionId: m.targetDefinitionId,
      ...(m.sourceDefinitionId === undefined ? {} : { sourceDefinitionId: m.sourceDefinitionId }),
    };
  }
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    choice.source === "corp.operation_optional_swapped_ice_rez" &&
    option.id !== "done"
  ) {
    const m = option.metadata;
    if (
      choice.stateVersion !== playerViewStateVersion ||
      value !== option.id ||
      m?.optionKind !== "rez" ||
      !isNonEmptyString(m.targetCardInstanceId) ||
      !isNonNegativeSafeInteger(m.creditCost) ||
      !servers.some((server) =>
        server.ice.some(
          (ice) =>
            ice.instanceId === m.targetCardInstanceId &&
            ice.known &&
            !ice.rezzed &&
            ice.controller === "corp",
        ),
      )
    )
      throw Error("swapped_ice_rez_actor_quote_invalid");
    metadata = {
      ...metadata,
      targetCardInstanceId: m.targetCardInstanceId,
      creditCost: m.creditCost,
      optionKind: "rez",
    };
  }
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    isChoiceSourceOf(choice.source, "corp_hand_archive.hq_before_access") &&
    option.id === "overload_zero"
  ) {
    const m = option.metadata;
    if (
      value !== 0 ||
      choice.stateVersion !== playerViewStateVersion ||
      m?.optionKind !== "overload_without_targets" ||
      m.maintenanceSourceCardId !== choice.sourceCardInstanceId ||
      !servers.some((server) =>
        visibleInstalledRoot(server).some(
          (card) =>
            card.known &&
            card.rezzed &&
            !card.maintenance &&
            card.controller === "corp" &&
            card.owner === "corp" &&
            card.instanceId === choice.sourceCardInstanceId &&
            card.definitionId === choice.sourceCardDefinitionId,
        ),
      )
    )
      throw Error("invalid_corp_hand_archive_zero_overload_metadata");
    metadata = {
      optionKind: "overload_without_targets",
      maintenanceSourceCardId: m.maintenanceSourceCardId!,
    };
  }
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    isCorpHandArchiveChoiceSource(choice.source) &&
    option.metadata?.targetCardInstanceId !== undefined
  ) {
    const m = option.metadata;
    if (
      typeof value !== "string" ||
      m.targetCardInstanceId !== value ||
      !isCardDefinitionId(m.targetDefinitionId)
    )
      throw Error("invalid_corp_hand_archive_target_metadata");
    metadata = {
      ...metadata,
      targetCardInstanceId: m.targetCardInstanceId,
      targetDefinitionId: m.targetDefinitionId,
    };
    if (isChoiceSourceOf(choice.source, "corp_hand_archive.access_recovery")) {
      if (
        m.sourceCardInstanceId !== choice.sourceCardInstanceId ||
        m.maintenanceSourceCardId !== choice.sourceCardInstanceId ||
        typeof m.creditCost !== "number" ||
        !Number.isSafeInteger(m.creditCost) ||
        m.creditCost < 0 ||
        !servers.some((s) =>
          visibleInstalledRoot(s).some(
            (c) =>
              c.instanceId === m.sourceCardInstanceId &&
              c.known &&
              c.controller === "corp",
          ),
        )
      )
        throw Error("invalid_corp_hand_archive_recovery_cost");
      metadata = {
        ...metadata,
        sourceCardInstanceId: m.sourceCardInstanceId!,
        maintenanceSourceCardId: m.maintenanceSourceCardId!,
        creditCost: m.creditCost,
      };
    }
  }
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    isBoundChoiceSource(choice.source, "scored_agenda.draw_or_install", {
      sourceCardId: choice.sourceCardInstanceId,
    })
  ) {
    const m = option.metadata;
    if (option.id === "draw") {
      if (
        value !== "draw" ||
        !Number.isSafeInteger(m?.amount) ||
        m!.amount! < 1
      )
        throw Error("score_build_draw_metadata_invalid");
      metadata = { ...metadata, amount: m!.amount! };
    } else if (m?.secondaryAmount !== undefined) {
      if (!Number.isSafeInteger(m.secondaryAmount) || m.secondaryAmount < 1)
        throw Error("score_build_replacement_metadata_invalid");
      metadata = { ...metadata, secondaryAmount: m.secondaryAmount };
    }
  }
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    (choice.source === "corp.install_hq_upgrades_same_fort" ||
      choice.source === "corp.exchange_rezzed_upgrade_from_rd")
  ) {
    const m = option.metadata;
    if (
      typeof value !== "string" ||
      m?.targetCardInstanceId !== value ||
      !isCardDefinitionId(m.targetDefinitionId) ||
      !m.targetServerId ||
      (m.targetServerId !== "new_remote" &&
        !servers.some((s) => s.id === m.targetServerId)) ||
      !Number.isSafeInteger(m.creditCost) ||
      m.creditCost! < 0 ||
      !Number.isSafeInteger(m.secondaryAmount) ||
      m.secondaryAmount! < 0
    )
      throw Error("hq_upgrade_install_metadata_invalid");
    metadata = {
      ...metadata,
      targetCardInstanceId: value,
      targetDefinitionId: m.targetDefinitionId,
      targetServerId: m.targetServerId,
      creditCost: m.creditCost!,
      secondaryAmount: m.secondaryAmount!,
    };
    if (choice.source === "corp.exchange_rezzed_upgrade_from_rd") {
      const predecessor = servers
        .flatMap(visibleInstalledRoot)
        .find((card) => card.instanceId === m.sourceCardInstanceId);
      if (
        !predecessor ||
        predecessor.definitionId !== m.sourceDefinitionId ||
        !isCardDefinitionId(m.sourceDefinitionId) ||
        !servers.some(
          (server) =>
            server.id === m.targetServerId &&
            visibleInstalledRoot(server).some(
              (card) => card.instanceId === m.sourceCardInstanceId,
            ),
        )
      )
        throw Error("upgrade_exchange_predecessor_metadata_invalid");
      metadata = {
        ...metadata,
        sourceCardInstanceId: m.sourceCardInstanceId!,
        sourceDefinitionId: m.sourceDefinitionId,
      };
    }
  }
  if (choice.source === "successful_run.tag_toll") {
    const m = option.metadata;
    if (
      playerViewSide !== "runner" ||
      choice.side !== "runner" ||
      choice.stateVersion !== playerViewStateVersion ||
      !isCardDefinitionId(choice.sourceCardDefinitionId) ||
      !choice.sourceCardInstanceId ||
      !["pay", "take_tag"].includes(option.id) ||
      value !== option.id ||
      typeof m?.creditCost !== "number" ||
      !Number.isSafeInteger(m.creditCost) ||
      m.creditCost < 0 ||
      typeof m.amount !== "number" ||
      !Number.isSafeInteger(m.amount) ||
      m.amount <= 0 ||
      !servers.some((s) => s.id === m.targetServerId)
    )
      throw Error("successful_run_tag_toll_metadata_invalid");
    metadata = {
      creditCost: m.creditCost,
      amount: m.amount,
      targetServerId: m.targetServerId!,
    };
  }
  const reserveChoice =
    choice.source === "corp_start.ice_reserve" ||
    readCorpSuccessfulRunInterventionSource(choice.source)?.kind ===
      CORP_FORT_RUN_ICE_RESERVE_KIND;
  if (reserveChoice && option.id !== "decline") {
    const m = option.metadata;
    if (
      playerViewSide !== "corp" ||
      choice.side !== "corp" ||
      choice.stateVersion !== playerViewStateVersion ||
      !isNonEmptyString(choice.sourceCardInstanceId) ||
      !isCardDefinitionId(choice.sourceCardDefinitionId) ||
      !isNonEmptyString(value) ||
      typeof m?.creditCost !== "number" ||
      !Number.isSafeInteger(m.creditCost) ||
      m.creditCost < 0 ||
      !isNonEmptyString(m.targetServerId) ||
      !(
        m.targetServerId === "new_remote" ||
        servers.some((server) => server.id === m.targetServerId)
      )
    )
      throw Error("corp_ice_reserve_option_binding_invalid");
    metadata = {
      ...metadata,
      creditCost: m.creditCost,
      targetServerId: m.targetServerId,
    };
  }
  const scoredInstallServerId = option.metadata?.targetServerId;
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    (isBoundChoiceSource(
      choice.source,
      "card_implementation.score_install_hq_ice_on_distinct_forts",
      { sourceCardId: choice.sourceCardInstanceId },
    ) ||
      isBoundChoiceSource(choice.source, "scored_agenda.draw_or_install", {
        sourceCardId: choice.sourceCardInstanceId,
      })) &&
    typeof scoredInstallServerId === "string" &&
    (scoredInstallServerId === "new_remote" ||
      servers.some((server) => server.id === scoredInstallServerId))
  ) {
    const index = option.metadata?.iceInstallIndex;
    const count =
      scoredInstallServerId === "new_remote"
        ? 0
        : servers.find((server) => server.id === scoredInstallServerId)!.ice
            .length;
    if (
      index !== undefined &&
      (!Number.isSafeInteger(index) || index < 0 || index > count)
    )
      throw Error("corp_ice_install_choice_position_invalid");
    metadata = {
      ...metadata,
      targetServerId: scoredInstallServerId,
      ...(index === undefined ? {} : { iceInstallIndex: index }),
    };
  }
  return metadata;
}

export function sanitizeAdvanceReward(
  {
    choice,
    playerViewSide,
    playerViewStateVersion,
    servers,
  }: Pick<
    ChoiceContext,
    "choice" | "playerViewSide" | "playerViewStateVersion" | "servers"
  >,
  option: ChoiceOption,
  metadata: OptionMetadata,
) {
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    choice.source === "corp.normal_root_advance_reward"
  ) {
    const m = option.metadata;
    const server = servers.find((s) => s.id === m?.targetServerId);
    const target = visibleInstalledRoot(server).find(
      (c) => c.instanceId === m?.targetCardInstanceId,
    );
    if (
      choice.stateVersion !== playerViewStateVersion ||
      !m ||
      !target?.known ||
      !isNonNegativeSafeInteger(m.creditCost) ||
      !isNonNegativeSafeInteger(m.amount) ||
      m.amount === 0 ||
      typeof m.targetRezQuoteComplete !== "boolean" ||
      (m.targetRezQuoteComplete === true &&
        !isNonNegativeSafeInteger(m.targetRezCredits)) ||
      !isNonNegativeSafeInteger(m.sourceRootPosition) ||
      visibleInstalledRoot(server).indexOf(target) + 1 !== m.sourceRootPosition
    )
      throw Error("invalid_normal_advance_reward_quote");
    metadata = {
      ...metadata,
      targetCardInstanceId: target.instanceId,
      targetServerId: server!.id,
      sourceRootPosition: m.sourceRootPosition,
      creditCost: m.creditCost,
      amount: m.amount,
      targetRezQuoteComplete: m.targetRezQuoteComplete,
      ...(m.targetRezQuoteComplete === true
        ? { targetRezCredits: m.targetRezCredits }
        : {}),
    };
  }
  return metadata;
}
