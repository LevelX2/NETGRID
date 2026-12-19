import { quoteRootRunStartMovement } from "./root-run-start-movement-preparation";
import type {
  CorpRootRezPreparationQuote,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import {
  quoteCorpRezCost,
  quoteCorpRootRezCost,
} from "../payment/corp-rez-cost";
import { quoteAccessTrashCost } from "../../ability-engine/trash-cost-modifiers";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCorpInstallRezCredits } from "../payment/corp-install-rez-payment";
import { definitionFor } from "../state/card-server-lookup";

const moveKind = "move_rezzed_ice_from_other_fort_to_outermost_at_run_start";
const swapKind = "swap_rezzed_ice_between_forts_at_run_start";
const closed = (value: object, keys: string[]) =>
  Object.keys(value).every((key) => keys.includes(key));

export function visibleRootRezPreparationQuote(
  state: GameState,
  action: LegalAction,
  projectInstallation?: () => GameState,
  installation?: {
    cardId: string;
    serverId: string;
    cost: { clicks: number; credits: number };
    choiceId: string;
    optionId: string;
  },
  projectSourceRez?: (state: GameState, sourceId: string) => void,
): CorpRootRezPreparationQuote | undefined {
  if (action.side !== "corp") return;
  const choice = state.pendingChoice;
  const subtypeChoice =
    action.type === "resolve_choice" &&
    choice?.source === "corp.rez_ice_subtype" &&
    choice.continuation?.family === "corp_rez_subtype";
  const installing =
    installation !== undefined ||
    (action.type === "install_card" && action.payload?.placement === "root");
  if (action.type !== "rez_card" && !subtypeChoice && !installing) return;
  const sourceId =
    installation?.cardId ??
    (subtypeChoice ? choice.sourceCardInstanceId : action.source);
  const source = sourceId && state.cardInstances[sourceId];
  const server =
    sourceId &&
    state.corp.servers.find((s) =>
      installing
        ? s.id === (installation?.serverId ?? action.payload?.serverId)
        : s.root.includes(sourceId),
    );
  if (
    !source ||
    !server ||
    source.rezzed !== subtypeChoice ||
    source.maintenance ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint
  )
    return;
  const implementation = cardImplementationForDefinitionId(source.definitionId);
  const toll =
    implementation &&
    closed(implementation, ["cardDefinitionId", "successfulRunFollowups"]) &&
    implementation.successfulRunFollowups?.length === 1 &&
    implementation.successfulRunFollowups[0]?.kind === "runner_pay_or_take_tags"
      ? implementation.successfulRunFollowups[0]
      : undefined;
  const modifiers = implementation?.modifiers;
  const discount =
    implementation &&
    closed(implementation, [
      "cardDefinitionId",
      "rezTargetBinding",
      "modifiers",
      "installCapabilities",
      "lifecycle",
    ]) &&
    (!implementation.installCapabilities ||
      implementation.installCapabilities.every(
        (capability) =>
          capability.kind === "one_per_fort" &&
          capability.visibility === "public",
      )) &&
    (!implementation.lifecycle ||
      (closed(implementation.lifecycle, [
        "on_corp_start_optional_strain_repair",
      ]) &&
        implementation.lifecycle.on_corp_start_optional_strain_repair
          ?.amount === 1 &&
        implementation.lifecycle.on_corp_start_optional_strain_repair
          .visibility === "hidden_info_barrier")) &&
    implementation.rezTargetBinding?.kind === "choose_ice_subtype_on_rez" &&
    implementation.rezTargetBinding.stores === "selectedSubtype" &&
    implementation.rezTargetBinding.visibility === "public" &&
    modifiers?.length &&
    modifiers.every(
      (m) =>
        m.kind === "rez_cost" &&
        m.operation === "reduce" &&
        m.activeWhile === "rezzed" &&
        m.sourceZone === "corp_root" &&
        m.visibility === "public" &&
        m.appliesTo?.cardType === "ice" &&
        m.appliesTo.sameServerAsSource === true &&
        Number.isSafeInteger(m.amount) &&
        m.amount > 0,
    );
  const window =
    implementation?.fortRunWindows?.length === 1
      ? implementation.fortRunWindows[0]
      : undefined;
  const movement =
    implementation &&
    closed(implementation, ["cardDefinitionId", "fortRunWindows"]) &&
    (window?.kind === moveKind || window?.kind === swapKind) &&
    window.timing === "run_start_before_first_approach";
  const protection =
    implementation &&
    closed(implementation, ["cardDefinitionId", "modifiers", "lifecycle"]) &&
    // This optional reaction happens after trashing and does not change the passive price.
    (!implementation.lifecycle ||
      (closed(implementation.lifecycle, [
        "on_first_other_corp_fort_card_trashed_during_run",
      ]) &&
        implementation.lifecycle
          .on_first_other_corp_fort_card_trashed_during_run?.visibility ===
          "public")) &&
    modifiers?.length &&
    modifiers.every(
      (m) =>
        m.kind === "trash_cost" &&
        m.operation === "increase" &&
        m.activeWhile === "rezzed" &&
        m.sourceZone === "corp_root" &&
        m.visibility === "public" &&
        m.sameServerAsSource === true &&
        ["asset", "upgrade"].includes(m.appliesTo?.cardType ?? "") &&
        Number.isSafeInteger(m.amount) &&
        m.amount > 0,
    );
  if (
    (!discount && !movement && !protection && !toll) ||
    (subtypeChoice && !discount)
  )
    return;
  const rdExchange =
    installing &&
    installation !== undefined &&
    choice?.source === "corp.exchange_rezzed_upgrade_from_rd" &&
    state.corpUpgradeExchange?.stage === "search" &&
    state.corpUpgradeExchange.serverId === server.id &&
    choice.choiceId === installation.choiceId &&
    choice.options.some(
      (o) => o.id === installation.optionId && o.value === source.instanceId,
    );
  if (
    installing &&
    ((rdExchange
      ? source.zone.zone !== "rd" || !state.corp.rd.includes(source.instanceId)
      : source.zone.zone !== "hq" ||
        !state.corp.hq.includes(source.instanceId)) ||
      (!installation && action.payload?.cardId !== source.instanceId))
  )
    throw Error("root_rez_preparation_installation_unbound");
  if (installing && !projectInstallation)
    throw Error("root_rez_preparation_installation_owner_missing");
  const installCost = installation?.cost ?? {
    clicks: action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0),
    credits: action.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
  };
  const unsupportedInstallCosts =
    installing && action.costs.some((c) => !closed(c, ["credits", "clicks"]));
  const binding = {
    schemaVersion: "corp-root-rez-preparation-v1" as const,
    condition: installing
      ? ("same_board_after_source_install_and_rez" as const)
      : ("same_board_after_source_rez" as const),
    stage: installing
      ? ("prepare_source_install" as const)
      : subtypeChoice
        ? ("select_rez_subtype" as const)
        : ("prepare_source_rez" as const),
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    ...(installation
      ? { choiceId: installation.choiceId, optionId: installation.optionId }
      : {}),
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    sourceServerId: server.id,
    ...(installing ? { sourceInstallCost: installCost } : {}),
    rootOrder: server.root.slice(),
    iceOrder: server.ice.slice(),
  };
  if (installing && installCost.credits > state.corp.credits)
    return {
      ...binding,
      kind: "unavailable",
      sourceRezCredits: null,
      reason: "installation_not_payable",
    };
  const installed =
    installing && !unsupportedInstallCosts ? projectInstallation!() : state;
  const quote = subtypeChoice
    ? { finalCredits: 0, costs: [] }
    : installing && installed.cardInstances[source.instanceId]?.rezzed
      ? { finalCredits: 0, costs: [] }
      : quoteCorpRootRezCost(installed, source.instanceId);
  if (
    quote.costs.some(
      (c) =>
        !closed(c, ["credits"]) ||
        !Number.isSafeInteger(c.credits) ||
        c.credits! < 0,
    ) ||
    (!installing &&
      action.costs.some(
        (c) =>
          !closed(c, ["credits"]) ||
          !Number.isSafeInteger(c.credits) ||
          c.credits! < 0,
      )) ||
    (!installing &&
      quote.finalCredits !==
        action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0))
  )
    throw Error("root_rez_preparation_current_cost_unbound");
  const base = { ...binding, sourceRezCredits: quote.finalCredits };
  if (unsupportedInstallCosts)
    return {
      ...base,
      kind: "unavailable",
      sourceRezCredits: null,
      reason: "unsupported_install_costs",
    };
  if (installing && installed.pendingChoice)
    return {
      ...base,
      kind: "unavailable",
      sourceRezCredits: null,
      reason: "installation_choice_required",
    };
  const installedSource = installed.cardInstances[source.instanceId]!;
  if (
    installing &&
    (installedSource.zone.zone !== "serverRoot" ||
      installedSource.zone.serverId !== server.id ||
      !installed.corp.servers
        .find((s) => s.id === server.id)
        ?.root.includes(source.instanceId))
  )
    throw Error("root_rez_preparation_installation_result_unbound");
  if (toll) {
    const rules = engineCardByDefinitionId(
      source.definitionId,
    )?.engine.successfulRunFollowups?.filter(
      (r) => r.kind === "runner_pay_or_take_tags",
    );
    const rule = rules?.[0];
    if (
      rules?.length !== 1 ||
      !rule ||
      rule.kind !== "runner_pay_or_take_tags" ||
      rule.creditCost !== toll.creditCost ||
      rule.tags !== toll.tags
    )
      throw Error("root_rez_preparation_toll_capability_unbound");
    if (
      !Number.isSafeInteger(toll.creditCost) ||
      toll.creditCost < 0 ||
      !Number.isSafeInteger(toll.tags) ||
      toll.tags <= 0
    )
      throw Error("root_rez_preparation_toll_amount_invalid");
    return {
      ...base,
      kind: "successful_run_tag_toll",
      capabilityKey: rule.capabilityKey,
      creditCost: toll.creditCost,
      tags: toll.tags,
    };
  }
  if (discount || protection) {
    const projected: GameState = {
      ...installed,
      cardInstances: {
        ...installed.cardInstances,
        [source.instanceId]: { ...installedSource, rezzed: true, faceup: true },
      },
    };
    if (protection)
      return {
        ...base,
        kind: "local_root_trash_tax",
        receivers: installed.corp.servers
          .find((s) => s.id === server.id)!
          .root.flatMap((id) => {
            const card = state.cardInstances[id]!,
              definition = definitionFor(state, id);
            if (
              id === source.instanceId ||
              card.controller !== "corp" ||
              !["asset", "upgrade"].includes(definition.type) ||
              !Number.isSafeInteger(definition.trashCost)
            )
              return [];
            const before = quoteAccessTrashCost(
                state,
                id,
                definition,
                definition.trashCost!,
              ),
              after = quoteAccessTrashCost(
                projected,
                id,
                definition,
                definition.trashCost!,
              );
            return after.totalCost > before.totalCost
              ? [
                  {
                    cardInstanceId: id,
                    definitionId: card.definitionId,
                    beforeCredits: before.totalCost,
                    afterCredits: after.totalCost,
                  },
                ]
              : [];
          }),
      };
    if (
      !implementation?.rezTargetBinding ||
      (source.selectedSubtype !== undefined && subtypeChoice)
    )
      throw Error("root_rez_preparation_subtype_binding_unbound");
    const beforeSourceRez: GameState = {
      ...installed,
      cardInstances: {
        ...installed.cardInstances,
        [source.instanceId]: { ...installedSource, rezzed: false },
      },
    };
    return {
      ...base,
      kind: "local_ice_rez_discount",
      subtypeOptions: implementation.rezTargetBinding.choices.map(
        (subtype) => ({
          subtype,
          receivers: server.ice.flatMap((id) => {
            const ice = state.cardInstances[id]!;
            if (
              ice.rezzed ||
              ice.maintenance ||
              ice.controller !== "corp" ||
              cardImplementationForDefinitionId(ice.definitionId)?.variableRez
            )
              return [];
            const selectedSource: GameState = {
              ...projected,
              cardInstances: {
                ...projected.cardInstances,
                [source.instanceId]: {
                  ...projected.cardInstances[source.instanceId]!,
                  selectedSubtype: subtype,
                },
              },
            };
            // The conditional branch has completed this exact mandatory choice.
            // Leaving it pending would deliberately keep its discount inactive.
            if (subtypeChoice) delete selectedSource.pendingChoice;
            const before = quoteCorpRezCost(beforeSourceRez, id),
              after = quoteCorpRezCost(selectedSource, id);
            if (
              [before, after].some((q) =>
                q.costs.some(
                  (c) =>
                    !closed(c, ["credits"]) ||
                    !Number.isSafeInteger(c.credits) ||
                    c.credits! < 0,
                ),
              )
            )
              return [];
            return after.finalCredits < before.finalCredits
              ? [
                  {
                    cardInstanceId: id,
                    definitionId: ice.definitionId,
                    beforeCredits: before.finalCredits,
                    afterCredits: after.finalCredits,
                  },
                ]
              : [];
          }),
        }),
      ),
    };
  }
  if (
    (window?.kind !== moveKind && window?.kind !== swapKind) ||
    window.costs.length !== 1 ||
    window.costs[0]?.kind !== "credit" ||
    !Number.isSafeInteger(window.costs[0].amount) ||
    window.costs[0].amount < 0
  )
    throw Error("root_rez_preparation_movement_cost_unbound");
  return {
    ...base,
    kind: "run_start_ice_move",
    capabilityKey: window.capabilityKey,
    activationCredits: window.costs[0].amount,
    movementKind: window.kind,
    projection: quoteRootRunStartMovement(
      state,
      installed,
      source.instanceId,
      server.id,
      window,
      projectSourceRez,
    ),
  };
}

/** Quotes the price after the real offered root installation, before income. */
export function visibleEconomyRootInstallationPrice(
  state: GameState,
  action: LegalAction,
  install: () => GameState,
) {
  const targetServerId = action.payload?.serverId;
  if (
    action.side !== "corp" ||
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    typeof targetServerId !== "string"
  )
    return;
  const card = state.cardInstances[action.source];
  if (!card || card.zone.zone !== "hq") return;
  const spec = engineCardByDefinitionId(card.definitionId);
  const runIncome = spec?.engine.fortRunWindows?.some(
    (w) => w.kind === "gain_credits_after_unsuccessful_run_on_same_fort",
  );
  if (
    spec?.cardType !== "asset" &&
    !(spec?.cardType === "upgrade" && runIncome)
  )
    return;
  const incomeEffects = [
    ...(spec.engine.lifecycle?.start_of_corp_turn ?? []).flatMap(
      (a) => a.effects,
    ),
    ...(spec.engine.abilities ?? []).flatMap((a) => a.effects),
  ];
  if (
    !runIncome &&
    !incomeEffects.some(
      (e) =>
        e.kind === "gain_credits" ||
        e.kind === "take_hosted_credits" ||
        e.kind === "trash_own_rezzed_ice_for_credits",
    )
  )
    return;
  const binding = {
    schemaVersion: "corp-economy-root-installation-price-v1",
    stateVersion: state.stateVersion,
    actionId: action.actionId,
    sourceCardId: action.source,
    sourceDefinitionId: card.definitionId,
    targetServerId,
  };
  if (action.costs.some((c) => !closed(c, ["credits", "clicks"])))
    return {
      ...binding,
      complete: false,
      reason: "unsupported_installation_cost",
    };
  // Payment is applied only on the independent clone below.
  const projected = install();
  const root = projected.cardInstances[action.source];
  if (
    projected.pendingChoice ||
    root?.zone.zone !== "serverRoot" ||
    (targetServerId !== "new_remote" && root.zone.serverId !== targetServerId)
  )
    return {
      ...binding,
      complete: false,
      reason: "installation_response_or_target_changed",
    };
  const rez = root.rezzed
    ? undefined
    : quoteCorpRootRezCost(projected, root.instanceId);
  if (
    rez &&
    (rez.costs.some((c) => !closed(c, ["credits"])) ||
      Number(rez.publicPayload.agendaPointCost ?? 0) > 0)
  )
    return { ...binding, complete: false, reason: "unsupported_rez_cost" };
  const rezCredits = rez?.finalCredits ?? 0;
  const payable = rez?.canPay ?? true;
  if (payable && rezCredits > 0)
    spendCorpInstallRezCredits(projected, rezCredits);
  return {
    ...binding,
    complete: true,
    payable,
    rezCredits,
    installCredits: action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
    ...(payable
      ? { generalCreditsAfterSetup: corpGeneralCreditAvailability(projected) }
      : {}),
  };
}
