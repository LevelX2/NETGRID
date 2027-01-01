import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import type { AppLocale } from "../../i18n/locale";
import { runnerRigForView, runnerRigCardInstanceMarker } from "./breakers";
import { isConcealedRunnerResourceCard } from "./zones";
import { displayedHand, displayedRig } from "../../lib/card-order";
import { actionPresentationText } from "../../i18n/action-presentation";
import { localizedServerDisplayLabel, serverTargetIdForAction } from "./servers";
import { visibleActionCards } from "./references";
import { viewRezActionLabel } from "./rez";

function traceSuccessResourceTargetDetail(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (
    action.type !== "play_operation" ||
    action.payload?.traceSuccessTargetCardId === undefined
  )
    return null;
  const ref = action.payload.traceSuccessTargetCardId;
  if (typeof ref !== "string")
    throw Error("card_action_trace_target_ref_invalid");
  const rig = runnerRigForView(view);
  const card = rig.find((candidate) => candidate.instanceId === ref);
  if (!card) throw Error("card_action_trace_target_missing");
  if (!card.known) {
    if (
      action.payload.hiddenRunnerResource !== true ||
      action.payload.hiddenResourceSlotId !== ref
    )
      throw Error("card_action_trace_hidden_slot_missing");
    const hidden = displayedRig(rig, view.cardOrders).filter(isConcealedRunnerResourceCard);
    const position = hidden.findIndex(
      (candidate) => candidate.instanceId === ref,
    );
    if (position < 0)
      throw Error("card_action_trace_hidden_slot_position_missing");
    return actionPresentationText(locale, "actionHiddenResourceTarget", {
      number: position + 1,
    });
  }
  const title =
    publicCardTitle(card.definitionId, cardPresentationsById, locale) ??
    card.title;
  if (!title) throw Error("card_action_trace_target_title_missing");
  const marker = runnerRigCardInstanceMarker(rig, ref);
  return marker ? `${title} ${marker}` : title;
}

export function archivesRootInstallActionTargetDetail(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (
    action.payload?.cardImplementationEffectKind !==
    "install_corp_root_from_faceup_archives"
  )
    return null;
  const index = view.own.heapOrArchives.findIndex(
    (card) => card.instanceId === action.payload?.targetCardId,
  );
  const target = view.own.heapOrArchives[index];
  const serverId = action.payload.serverId;
  if (
    !target?.known ||
    !target.faceup ||
    !target.title ||
    (target.type !== "asset" && target.type !== "upgrade") ||
    typeof serverId !== "string"
  )
    throw new Error("card_action_archives_install_target_missing");
  if (
    serverId !== "new_remote" &&
    !view.servers.some((server) => server.id === serverId)
  )
    throw new Error("card_action_archives_install_server_missing");
  const title =
    publicCardTitle(target.definitionId, presentations, locale) ?? target.title;
  const repeated =
    view.own.heapOrArchives.filter(
      (card) => card.known && card.definitionId === target.definitionId,
    ).length > 1;
  const location = repeated
    ? ` · ${localizedServerDisplayLabel("archives", locale)} ${index + 1}`
    : "";
  return `${title}${location} → ${localizedServerDisplayLabel(serverId, locale)}`;
}

export function sparePartTargetDetail(
  view: PlayerView,
  action: LegalAction,
  presentations: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  const trade =
    action.payload?.cardImplementationEffectKind ===
    "prepare_next_turn_reserve_trade";
  if (
    !trade &&
    action.payload?.cardImplementationEffectKind !==
      "reserve_heap_card_for_memory"
  )
    return null;
  const cards =
    trade && action.payload?.reserveTradeFromZone === "grip"
      ? displayedHand(view)
      : view.own.heapOrArchives;
  const target = cards.find(
    (c) => c.instanceId === action.payload?.targetCardId,
  );
  if (!target?.known)
    throw Error("spare_part_memory_presentation_target_missing");
  const title =
    publicCardTitle(target.definitionId, presentations, locale) ?? target.title;
  if (!title) throw Error("spare_part_memory_presentation_title_missing");
  const copies = cards.filter((c) => c.definitionId === target.definitionId);
  const targetLabel =
    copies.length > 1 ? `${title} · ${cards.indexOf(target) + 1}` : title;
  if (trade && action.payload?.secondTargetCardId !== undefined) {
    const material = view.own.gripOrHq.find(
      (c) => c.instanceId === action.payload?.secondTargetCardId,
    );
    if (!material?.known)
      throw Error("reserve_trade_material_presentation_missing");
    const name =
      publicCardTitle(material.definitionId, presentations, locale) ??
      material.title;
    if (!name) throw Error("reserve_trade_material_title_missing");
    const duplicates =
      view.own.gripOrHq.filter((c) => c.definitionId === material.definitionId)
        .length > 1;
    return `${targetLabel} · ${actionPresentationText(locale, "actionTrashReserveMaterial", { card: duplicates ? `${name} · ${displayedHand(view).indexOf(material) + 1}` : name })}`;
  }
  return targetLabel;
}

function programSwapActionTargetDetail(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  const kind = action.payload?.cardImplementationEffectKind;
  const reinstall = kind === "return_and_reinstall_same_program";
  if (
    !reinstall &&
    kind !== "return_installed_program_then_install_grip_program"
  )
    return null;
  const cards = visibleActionCards(view);
  const targetTitle = (id: unknown): string => {
    const card =
      typeof id === "string"
        ? cards.find((entry) => entry.instanceId === id)
        : undefined;
    if (!card?.known)
      throw new Error("card_action_program_swap_target_missing");
    const title =
      publicCardTitle(card.definitionId, cardPresentationsById, locale) ??
      card.title;
    if (!title)
      throw new Error("card_action_program_swap_target_title_missing");
    const zone = [displayedHand(view), displayedRig(view.own.rig ?? [], view.cardOrders)].find((cards) =>
      cards.includes(card),
    );
    return zone &&
      zone.some(
        (c) => c !== card && c.known && c.definitionId === card.definitionId,
      )
      ? title + " · " + (zone.indexOf(card) + 1)
      : title;
  };
  const targets = reinstall
    ? targetTitle(action.payload?.targetCardId)
    : `${targetTitle(action.payload?.targetCardId)} → ${targetTitle(action.payload?.secondTargetCardId)}`;
  const routes: string[] = [];
  if (typeof action.payload?.hostOnCardId === "string")
    routes.push(
      actionPresentationText(locale, "actionInstallIn", {
        target: targetTitle(action.payload.hostOnCardId),
      }),
    );
  if (action.payload?.runnerProgramTrashBeforeInstall === true)
    routes.push(
      actionPresentationText(locale, "actionInstallWithProgramTrash"),
    );
  return [targets, ...routes].join(" · ");
}

function isOperationIceRezAction(action: LegalAction): boolean {
  return (
    action.type === "play_operation" &&
    action.payload?.cardImplementationEffectKind ===
      "rez_installed_ice_with_credit_reduction"
  );
}

export function operationIceRezActionLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
): string | null {
  if (!isOperationIceRezAction(action)) return null;
  const label = viewRezActionLabel(view, action, cardPresentationsById, locale);
  const target = installedIceActionTargetDetail(
    view,
    action,
    cardPresentationsById,
    locale,
    label,
  );
  if (!target) throw new Error("card_action_operation_rez_target_missing");
  return `${label}: ${target}`;
}

export function installedIceTargetPresentation(
  serverId: string,
  iceIndex: number,
  title: string | null | undefined,
  locale: AppLocale,
): string {
  return [
    `${localizedServerDisplayLabel(serverId, locale)} ICE ${iceIndex + 1}`,
    title,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function installedIceActionTargetDetail(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
  label: string,
): string | null {
  const runLock = action.type === "play_event" && action.payload?.runRezLockTargetPosition !== undefined;
  const installTarget =
    action.type === "install_card" &&
    action.payload?.selectedCardId !== undefined;
  let targetCardId =
    action.type === "break_subroutine" || action.type === "pump_breaker"
      ? action.payload?.iceId
      : action.payload?.targetCardId;
  if (installTarget) {
    const serverId = action.payload?.selectedTargetServerId;
    const position = action.payload?.selectedTargetIcePosition;
    const server = view.servers.find((s) => s.id === serverId);
    if (
      !server ||
      typeof position !== "number" ||
      !Number.isInteger(position) ||
      position < 1 ||
      !server.ice[position - 1]
    )
      throw Error("card_action_install_ice_position_missing");
    targetCardId = server.ice[position - 1]!.instanceId;
  }
  if (
    targetCardId === undefined &&
    action.payload?.targetIceIndex !== undefined
  ) {
    const serverId = runLock ? serverTargetIdForAction(action) : action.payload.targetServerId;
    const server = view.servers.find((s) => s.id === serverId);
    const index = action.payload.targetIceIndex;
    if (
      !server ||
      typeof index !== "number" ||
      !Number.isSafeInteger(index) ||
      index < 0 ||
      !server.ice[index] ||
      (runLock && action.payload.runRezLockTargetPosition !== index + 1)
    )
      throw Error("card_action_bound_ice_position_missing");
    targetCardId = server.ice[index]!.instanceId;
  }
  if (typeof targetCardId !== "string") return null;
  for (const server of view.servers) {
    const iceIndex = server.ice.findIndex(
      (ice) => ice.instanceId === targetCardId,
    );
    if (iceIndex < 0) continue;
    const ice = server.ice[iceIndex]!;
    const title = ice.known
      ? (publicCardTitle(ice.definitionId, cardPresentationsById, locale) ??
        ice.title)
      : undefined;
    if (ice.known && !title)
      throw new Error("card_action_ice_target_title_missing");
    // The run-lock label already names the fort and the bound ICE position.
    if (runLock) return title ?? null;
    const hasRezVariant =
      action.payload?.variableRezKind !== undefined ||
      action.payload?.iceRezDerezDonorIceId !== undefined ||
      action.payload?.iceRezDerezSourceCardId !== undefined ||
      action.payload?.discountedRezSourceCardId !== undefined;
    const target =
      title && hasRezVariant && !isOperationIceRezAction(action)
        ? viewRezActionLabel(view, action, cardPresentationsById, locale, title)
        : title && !label.includes(title)
          ? title
          : null;
    const subroutineIndex = action.payload?.subroutineIndex;
    const subroutine =
      typeof subroutineIndex === "number" &&
      Number.isInteger(subroutineIndex) &&
      subroutineIndex >= 0
        ? actionPresentationText(locale, "targetSubroutine", {
            number: subroutineIndex + 1,
          })
        : null;
    return [
      installedIceTargetPresentation(server.id, iceIndex, target, locale),
      subroutine,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return null;
}

export function actionTargetDetail(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
  label: string,
): string | null {
  if (
    action.type === "activated_card_ability" &&
    action.payload?.cardImplementationEffectKind ===
      "expose_concealed_runner_resource"
  ) {
    const options = displayedRig(runnerRigForView(view), view.cardOrders).filter(
      isConcealedRunnerResourceCard,
    );
    const index = options.findIndex(
      (card) => card.instanceId === action.payload?.hiddenResourceSlotId,
    );
    return index < 0
      ? null
      : actionPresentationText(locale, "actionHiddenResourceTarget", {
          number: index + 1,
        });
  }
  return (
    sparePartTargetDetail(view, action, cardPresentationsById, locale) ??
    traceSuccessResourceTargetDetail(
      view,
      action,
      cardPresentationsById,
      locale,
    ) ??
    programSwapActionTargetDetail(
      view,
      action,
      cardPresentationsById,
      locale,
    ) ??
    installedIceActionTargetDetail(
      view,
      action,
      cardPresentationsById,
      locale,
      label,
    )
  );
}
