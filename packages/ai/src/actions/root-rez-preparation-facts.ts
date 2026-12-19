import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import { validateRootRunStartMovementProjection } from "./root-run-start-movement-projection";
import type {
  AiDecisionInput,
  CorpRootRezPreparationQuote,
  LegalAction,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

const integer = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
const closed = (v: object, keys: string[]) =>
  Object.keys(v).every((key) => keys.includes(key));

/** Conditional Engine facts, never a choice of preparation or future action. */
export function currentRootRezPreparationFacts(
  input: AiDecisionInput,
  action: LegalAction,
  optionId?: string,
) {
  const optionQuotes =
    optionId === undefined
      ? undefined
      : action.corpRootInstallOptionQuotes?.filter(
          (q) => q.optionId === optionId,
        );
  if (optionQuotes && optionQuotes.length > 1)
    throw Error("corp_root_install_option_quote_duplicated");
  const raw =
    optionId === undefined
      ? action.payload?.corpRootRezPreparationQuoteJson
      : optionQuotes?.[0] && JSON.stringify(optionQuotes[0]);
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "rules_contract",
      removalCondition:
        "Bind the current root preparation to the exact source, fort geometry, conditional receiver prices, action and state version.",
    });
  };
  if (raw === undefined) {
    const source = [
      ...input.playerView.own.gripOrHq,
      ...(input.playerView.pendingChoice?.source ===
      "corp.exchange_rezzed_upgrade_from_rd"
        ? input.playerView.pendingChoice.options.flatMap((o) =>
            o.card ? [o.card] : [],
          )
        : []),
      ...input.playerView.servers.flatMap((s) => visibleInstalledRoot(s)),
    ].find(
      (c) =>
        c.instanceId ===
        (optionId !== undefined
          ? input.playerView.pendingChoice?.options.find(
              (o) => o.id === optionId,
            )?.value
          : action.type === "resolve_choice" &&
              input.playerView.pendingChoice?.source === "corp.rez_ice_subtype"
            ? input.playerView.pendingChoice.sourceCardInstanceId
            : action.source),
    );
    const engine =
      source?.definitionId &&
      planningCardByDefinitionId(source.definitionId)?.engine;
    const discount =
      engine &&
      closed(engine, [
        "schemaVersion",
        "characteristics",
        "rezTargetBinding",
        "installCapabilities",
        "lifecycle",
        "modifiers",
      ]) &&
      (!engine.installCapabilities ||
        engine.installCapabilities.every(
          (capability) =>
            capability.kind === "one_per_fort" &&
            capability.visibility === "public",
        )) &&
      (!engine.lifecycle ||
        (closed(engine.lifecycle, ["on_corp_start_optional_strain_repair"]) &&
          engine.lifecycle.on_corp_start_optional_strain_repair?.amount === 1 &&
          engine.lifecycle.on_corp_start_optional_strain_repair.visibility ===
            "hidden_info_barrier")) &&
      engine.rezTargetBinding?.kind === "choose_ice_subtype_on_rez" &&
      engine.modifiers?.length &&
      engine.modifiers.every(
        (m) =>
          m.kind === "rez_cost" &&
          m.operation === "reduce" &&
          m.activeWhile === "rezzed" &&
          m.sourceZone === "corp_root" &&
          m.visibility === "public" &&
          m.appliesTo?.cardType === "ice" &&
          m.appliesTo.sameServerAsSource === true &&
          integer(m.amount) &&
          m.amount > 0,
      );
    const movement =
      engine &&
      closed(engine, ["schemaVersion", "characteristics", "fortRunWindows"]) &&
      engine.fortRunWindows?.length === 1 &&
      [
        "move_rezzed_ice_from_other_fort_to_outermost_at_run_start",
        "swap_rezzed_ice_between_forts_at_run_start",
      ].includes(engine.fortRunWindows[0]?.kind ?? "");
    const protection =
      engine &&
      closed(engine, [
        "schemaVersion",
        "characteristics",
        "modifiers",
        "lifecycle",
      ]) &&
      // This optional reaction happens after trashing and does not change the passive price.
      (!engine.lifecycle ||
        (closed(engine.lifecycle, [
          "on_first_other_corp_fort_card_trashed_during_run",
        ]) &&
          engine.lifecycle.on_first_other_corp_fort_card_trashed_during_run
            ?.visibility === "public")) &&
      engine.modifiers?.length &&
      engine.modifiers.every(
        (m) =>
          m.kind === "trash_cost" &&
          m.operation === "increase" &&
          m.activeWhile === "rezzed" &&
          m.sourceZone === "corp_root" &&
          m.visibility === "public" &&
          m.sameServerAsSource === true &&
          ["asset", "upgrade"].includes(m.appliesTo?.cardType ?? "") &&
          integer(m.amount) &&
          m.amount > 0,
      );
    const toll =
      engine &&
      closed(engine, [
        "schemaVersion",
        "characteristics",
        "successfulRunFollowups",
      ]) &&
      engine.successfulRunFollowups?.length === 1 &&
      engine.successfulRunFollowups[0]?.kind === "runner_pay_or_take_tags";
    if (
      (action.type === "rez_card" ||
        (optionId !== undefined &&
          input.playerView.pendingChoice?.options.some(
            (o) =>
              o.id === optionId &&
              input.playerView.servers.some(
                (s) => s.id === o.metadata?.targetServerId,
              ),
          )) ||
        (action.type === "install_card" &&
          (discount || movement || toll) &&
          action.payload?.placement === "root" &&
          input.playerView.servers.some(
            (s) => s.id === action.payload?.serverId,
          )) ||
        (action.type === "resolve_choice" &&
          input.playerView.pendingChoice?.source === "corp.rez_ice_subtype")) &&
      source?.known &&
      !source.maintenance &&
      (action.type === "resolve_choice" || !source.rezzed) &&
      (discount || movement || protection || toll)
    )
      return fail();
    return;
  }
  let q: CorpRootRezPreparationQuote;
  try {
    q = JSON.parse(String(raw));
  } catch {
    return fail();
  }
  const server = input.playerView.servers.find(
    (s) => s.id === q?.sourceServerId,
  );
  const installing = q?.stage === "prepare_source_install";
  const source = (
    installing
      ? [
          ...input.playerView.own.gripOrHq,
          ...(input.playerView.pendingChoice?.source ===
          "corp.exchange_rezzed_upgrade_from_rd"
            ? input.playerView.pendingChoice.options.flatMap((o) =>
                o.card ? [o.card] : [],
              )
            : []),
        ]
      : visibleInstalledRoot(server)
  )?.find((c) => c.instanceId === q?.sourceCardInstanceId);
  const subtypeChoice = q?.stage === "select_rez_subtype";
  const pending = input.playerView.pendingChoice;
  const option =
    optionId === undefined
      ? undefined
      : pending?.options.find((o) => o.id === optionId);
  const choiceInstallation = optionId !== undefined && installing;
  const currentStage = installing
    ? choiceInstallation
      ? action.type === "resolve_choice" &&
        pending?.stateVersion === input.playerView.stateVersion &&
        pending.side === "corp" &&
        action.choiceRequirements?.some(
          (r) => r.choiceId === pending.choiceId,
        ) &&
        q.choiceId === pending.choiceId &&
        q.optionId === optionId &&
        option?.value === source?.instanceId &&
        option?.metadata?.targetDefinitionId === source?.definitionId &&
        option?.metadata?.targetServerId === server?.id &&
        !source?.rezzed
      : action.type === "install_card" &&
        source?.instanceId === action.source &&
        action.payload?.cardId === action.source &&
        action.payload?.placement === "root" &&
        action.payload?.serverId === server?.id &&
        !source.rezzed
    : subtypeChoice
      ? action.type === "resolve_choice" &&
        pending?.source === "corp.rez_ice_subtype" &&
        pending.sourceCardInstanceId === source?.instanceId &&
        pending.sourceCardDefinitionId === source?.definitionId &&
        source?.rezzed &&
        source.selectedSubtype === undefined &&
        q.kind === "local_ice_rez_discount"
      : q?.stage === "prepare_source_rez" &&
        action.type === "rez_card" &&
        source?.instanceId === action.source &&
        !source.rezzed;
  const keys = [
    "schemaVersion",
    "condition",
    "stage",
    "actionId",
    "stateVersion",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "sourceServerId",
    "sourceRezCredits",
    "rootOrder",
    "iceOrder",
    "kind",
    ...(choiceInstallation ? ["choiceId", "optionId"] : []),
  ];
  if (
    !q ||
    !closed(q, [
      ...keys,
      ...(installing ? ["sourceInstallCost"] : []),
      ...(q.kind === "local_ice_rez_discount"
        ? ["subtypeOptions"]
        : q.kind === "unavailable"
          ? ["reason"]
          : q.kind === "local_root_trash_tax"
            ? ["receivers"]
            : q.kind === "successful_run_tag_toll"
              ? ["capabilityKey", "creditCost", "tags"]
              : [
                  "capabilityKey",
                  "activationCredits",
                  "movementKind",
                  "projection",
                ]),
    ]) ||
    !input.legalActions.includes(action) ||
    !actionMatchesCurrentDecision(input, action) ||
    input.side !== "corp" ||
    !currentStage ||
    !server ||
    !source?.known ||
    source.maintenance ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    q.schemaVersion !== "corp-root-rez-preparation-v1" ||
    q.condition !==
      (installing
        ? "same_board_after_source_install_and_rez"
        : "same_board_after_source_rez") ||
    q.actionId !== action.actionId ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.sourceCardInstanceId !== source.instanceId ||
    q.sourceDefinitionId !== source.definitionId ||
    (q.kind === "unavailable"
      ? q.sourceRezCredits !== null
      : !integer(q.sourceRezCredits)) ||
    !Array.isArray(q.rootOrder) ||
    JSON.stringify(q.rootOrder) !==
      JSON.stringify(visibleInstalledRoot(server).map((c) => c.instanceId)) ||
    !Array.isArray(q.iceOrder) ||
    JSON.stringify(q.iceOrder) !==
      JSON.stringify(server.ice.map((c) => c.instanceId)) ||
    action.costs.some(
      (c) =>
        (!(
          q.kind === "unavailable" && q.reason === "unsupported_install_costs"
        ) &&
          !closed(c, installing ? ["credits", "clicks"] : ["credits"])) ||
        !integer(c.credits ?? 0) ||
        !integer(c.clicks ?? 0),
    ) ||
    (installing
      ? !q.sourceInstallCost ||
        !closed(q.sourceInstallCost, ["clicks", "credits"]) ||
        !integer(q.sourceInstallCost.clicks) ||
        !integer(q.sourceInstallCost.credits) ||
        q.sourceInstallCost.clicks !==
          (choiceInstallation
            ? 0
            : action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0)) ||
        q.sourceInstallCost.credits !==
          (choiceInstallation
            ? option?.metadata?.creditCost
            : action.costs.reduce((n, c) => n + (c.credits ?? 0), 0))
      : q.sourceRezCredits !==
        action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0))
  )
    return fail();
  if (q.kind === "unavailable") {
    if (
      !installing ||
      ![
        "installation_choice_required",
        "unsupported_install_costs",
        "installation_not_payable",
      ].includes(q.reason)
    )
      return fail();
    return { quote: q, source, server };
  }
  if (q.kind === "successful_run_tag_toll") {
    const rule = planningCardByDefinitionId(
      source.definitionId!,
    )?.engine.successfulRunFollowups?.find(
      (f) => f.capabilityKey === q.capabilityKey,
    );
    if (
      !rule ||
      rule.kind !== "runner_pay_or_take_tags" ||
      !integer(q.creditCost) ||
      !integer(q.tags) ||
      q.tags === 0 ||
      q.creditCost !== rule.creditCost ||
      q.tags !== rule.tags
    )
      return fail();
    return { quote: q, source, server };
  }
  if (
    q.kind === "local_ice_rez_discount" ||
    q.kind === "local_root_trash_tax"
  ) {
    const binding = planningCardByDefinitionId(source.definitionId!)?.engine
      .rezTargetBinding;
    if (
      q.kind === "local_ice_rez_discount" &&
      (binding?.kind !== "choose_ice_subtype_on_rez" ||
        binding.choices.length < 1 ||
        !Array.isArray(q.subtypeOptions) ||
        q.subtypeOptions.length !== binding.choices.length ||
        new Set(q.subtypeOptions.map((o) => o?.subtype)).size !==
          binding.choices.length ||
        q.subtypeOptions.some(
          (o) =>
            !o ||
            !closed(o, ["subtype", "receivers"]) ||
            !binding.choices.includes(o.subtype),
        ))
    )
      return fail();
    const groups =
      q.kind === "local_ice_rez_discount"
        ? q.subtypeOptions
        : [{ subtype: undefined, receivers: q.receivers }];
    for (const group of groups) {
      if (
        !Array.isArray(group.receivers) ||
        group.receivers.some(
          (r) => !r || typeof r !== "object" || Array.isArray(r),
        ) ||
        new Set(group.receivers.map((r) => r.cardInstanceId)).size !==
          group.receivers.length
      )
        return fail();
      for (const r of group.receivers) {
        const target = (
          q.kind === "local_ice_rez_discount" ? server.ice : visibleInstalledRoot(server)
        ).find((c) => c.instanceId === r.cardInstanceId);
        if (
          !closed(r, [
            "cardInstanceId",
            "definitionId",
            "beforeCredits",
            "afterCredits",
          ]) ||
          !target?.known ||
          target.owner !== "corp" ||
          target.controller !== "corp" ||
          target.definitionId !== r.definitionId ||
          !integer(r.beforeCredits) ||
          !integer(r.afterCredits) ||
          (q.kind === "local_ice_rez_discount"
            ? target.rezzed ||
              target.maintenance ||
              r.afterCredits >= r.beforeCredits ||
              (!installing && !target.subtypes?.includes(group.subtype!)) ||
              (!subtypeChoice &&
                !installing &&
                (target.effectiveRezCostQuote?.complete !== true ||
                  target.effectiveRezCostQuote.finalCredits !==
                    r.beforeCredits))
            : target.instanceId === source.instanceId ||
              !["asset", "upgrade"].includes(target.type ?? "") ||
              r.afterCredits <= r.beforeCredits ||
              !integer(target.trashCost) ||
              r.beforeCredits < target.trashCost)
        )
          return fail();
      }
    }
  } else if (q.kind === "run_start_ice_move") {
    try {
      validateRootRunStartMovementProjection(q);
    } catch {
      return fail();
    }
    if (
      q.projection.complete &&
      q.projection.routes.some(
        (r) =>
          r.corpCreditsAfter !==
          input.playerView.own.credits -
            (q.sourceInstallCost?.credits ?? 0) -
            q.sourceRezCredits -
            q.activationCredits,
      )
    )
      return fail();
  } else return fail();
  return { quote: q, source, server };
}
