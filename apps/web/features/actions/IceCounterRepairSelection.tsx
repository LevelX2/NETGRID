"use client";

import {
  createContext,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { Crosshair, X } from "lucide-react";
import type { VisibleCard } from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { actionPresentationText } from "../../i18n/action-presentation";
import { boardCardActionLabel } from "../../app/action-board-ui";
import type { FieldChoiceCardProps } from "../game-board/RunnerBoardStrips";
import { useCardDisplayPresentations } from "../cards/card-display-settings";
import { useLocale } from "use-intl/react";
import { OverflowAwareActionButton } from "./ActionControls";
import {
  canExtendIceCounterRepairTargets,
  iceCounterRepairActionForTargets,
  iceCounterRepairGroupKey,
  iceCounterRepairTargetIds,
} from "./ice-counter-repair-selection";

export type IceCounterRepairSelectionState = {
  offerKey: string;
  stateVersion: number;
  groupKey: string;
  targetIds: string[];
};

type SelectionOptions = {
  view: PlayerView | undefined;
  offerKey: string | undefined;
  disabled: boolean;
  locale: string;
  onBegin(): void;
  onAction(action: LegalAction): boolean;
};

export function iceCounterRepairSelectionController({
  view,
  offerKey,
  disabled,
  locale,
  onBegin,
  onAction,
  selection,
  setSelection,
}: SelectionOptions & {
  selection: IceCounterRepairSelectionState | null;
  setSelection: Dispatch<SetStateAction<IceCounterRepairSelectionState | null>>;
}) {
  const currentActions = (current: IceCounterRepairSelectionState | null) => {
    if (
      !current ||
      !view ||
      view.side !== "corp" ||
      view.pendingChoice ||
      current.offerKey !== offerKey ||
      current.stateVersion !== view.stateVersion
    )
      return [];
    return view.legalActions.filter(
      (action) => iceCounterRepairGroupKey(action) === current.groupKey,
    );
  };
  const actions = currentActions(selection);
  const active = actions.length > 0;
  const targetIds = active ? selection!.targetIds : [];
  const eligibleIds = new Set(actions.flatMap(iceCounterRepairTargetIds));
  if (
    view &&
    [...eligibleIds].some(
      (id) =>
        !view.servers.some((server) =>
          server.ice.some((card) => card.instanceId === id),
        ),
    )
  )
    throw new Error("ice_counter_repair_installed_target_missing");
  const selectedAction = iceCounterRepairActionForTargets(actions, targetIds);
  return {
    active,
    targetIds,
    maxTargets: Math.max(
      0,
      ...actions.map((action) => iceCounterRepairTargetIds(action).length),
    ),
    selectedAction,
    begin(action: LegalAction) {
      const groupKey = iceCounterRepairGroupKey(action);
      if (
        groupKey === null ||
        disabled ||
        !view ||
        !offerKey ||
        view.side !== "corp" ||
        view.pendingChoice ||
        !view.legalActions.includes(action)
      )
        return;
      setSelection({
        offerKey,
        stateVersion: view.stateVersion,
        groupKey,
        targetIds: [],
      });
      onBegin();
    },
    cardProps(card: VisibleCard): FieldChoiceCardProps {
      if (!eligibleIds.has(card.instanceId)) return {};
      const selected = targetIds.includes(card.instanceId);
      const unavailable =
        disabled ||
        (!selected &&
          !canExtendIceCounterRepairTargets(actions, [
            ...targetIds,
            card.instanceId,
          ]));
      const toggle = () => {
        if (unavailable) return;
        setSelection((current) => {
          const currentOffers = currentActions(current);
          if (!current || currentOffers.length === 0) return current;
          const next = current.targetIds.includes(card.instanceId)
            ? current.targetIds.filter((id) => id !== card.instanceId)
            : [...current.targetIds, card.instanceId];
          return canExtendIceCounterRepairTargets(currentOffers, next)
            ? { ...current, targetIds: next }
            : current;
        });
      };
      return {
        choiceSelected: selected,
        choiceShortcut: {
          selected,
          disabled: unavailable,
          label: actionPresentationText(locale, "iceRepairSelectTarget"),
          selectedLabel: actionPresentationText(
            locale,
            "iceRepairUnselectTarget",
          ),
          onToggle: toggle,
        },
        onSelect: toggle,
      };
    },
    clear() {
      if (!disabled && active) setSelection({ ...selection!, targetIds: [] });
    },
    cancel() {
      setSelection(null);
    },
    submit() {
      if (!disabled && selectedAction && onAction(selectedAction))
        setSelection(null);
    },
  };
}

export type IceCounterRepairSelectionController = ReturnType<
  typeof iceCounterRepairSelectionController
>;
export const IceCounterRepairSelectionContext =
  createContext<IceCounterRepairSelectionController | null>(null);

export function useIceCounterRepairSelection(
  options: SelectionOptions,
): IceCounterRepairSelectionController {
  const [selection, setSelection] =
    useState<IceCounterRepairSelectionState | null>(null);
  return iceCounterRepairSelectionController({
    ...options,
    selection,
    setSelection,
  });
}

export function IceCounterRepairSelectionPanel({
  selection,
  view,
  disabled,
}: {
  selection: IceCounterRepairSelectionController;
  view: PlayerView;
  disabled: boolean;
}) {
  const locale = useLocale();
  const presentations = useCardDisplayPresentations();
  return (
    <section
      className="section setupPanel"
      data-testid="ice-counter-repair-selection"
    >
      <h2>
        <Crosshair size={16} />
        {actionPresentationText(locale, "actionRepairIce")}
      </h2>
      <p className="meta">
        {actionPresentationText(locale, "iceRepairChooseTargets", {
          max: selection.maxTargets,
        })}
        {` · ${selection.targetIds.length}/${selection.maxTargets}`}
      </p>
      <div className="fieldChoiceControls">
        {selection.selectedAction ? (
          <OverflowAwareActionButton
            action={selection.selectedAction}
            className="button actionButton primary wide"
            label={boardCardActionLabel(
              view,
              selection.selectedAction,
              presentations,
              locale,
            )}
            onClick={selection.submit}
            disabled={disabled}
            data-testid="ice-counter-repair-submit"
          />
        ) : (
          <button
            className="button primary wide"
            disabled
            type="button"
            data-testid="ice-counter-repair-submit"
          >
            {actionPresentationText(locale, "actionRepairIce")}
          </button>
        )}
        <button
          className="button wide"
          type="button"
          disabled={disabled || selection.targetIds.length === 0}
          onClick={selection.clear}
        >
          <X size={15} />
          {actionPresentationText(locale, "choiceClearSelection")}
        </button>
        <button
          className="button wide"
          type="button"
          onClick={selection.cancel}
        >
          <X size={15} />
          {actionPresentationText(locale, "archivesInstallCancel")}
        </button>
      </div>
    </section>
  );
}
