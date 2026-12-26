"use client";
import {
  reconcileBoardSelection,
  offeredBoardChoice,
  type BoardSelection,
} from "./board-choice-selection";
import { type SelectionId } from "../../lib/presented-player-view";
import { useEffect, useMemo, useState } from "react";
import type { VisibleCard } from "@netgrid/shared";
import type { PlayerView } from "../../lib/presented-player-view";
import {
  fieldCardChoiceOptionsForCard,
  isHandDiscardChoice,
  shouldUseFieldCardChoice,
} from "../../app/action-board-ui";
type VisibleChoiceOption = NonNullable<
  PlayerView["pendingChoice"]
>["options"][number];
export function useBoardChoices(
  activeView: PlayerView | undefined,
  offerKey: string | undefined,
) {
  const offered = offerKey ? offeredBoardChoice(activeView) : undefined;
  const choice = offered?.choice;
  const [discardChoiceSelection, setDiscardChoiceSelection] =
    useState<BoardSelection | null>(null);
  const [fieldCardChoiceSelection, setFieldCardChoiceSelection] =
    useState<BoardSelection | null>(null);
  const activeDiscardChoice =
    choice && isHandDiscardChoice(choice) ? choice : null;
  const discardKey = activeDiscardChoice ? offerKey : undefined;
  const activeDiscardOptionIds = useMemo(
    () =>
      new Set<SelectionId>(
        activeDiscardChoice?.options.map((option) => option.id) ?? [],
      ),
    [activeDiscardChoice],
  );
  const selectedDiscardOptionIds = useMemo(
    () =>
      reconcileBoardSelection(
        discardChoiceSelection,
        discardKey,
        activeDiscardOptionIds,
      )?.selectedOptionIds ?? [],
    [discardChoiceSelection, discardKey, activeDiscardOptionIds],
  );
  const selectedDiscardOptionIdSet = useMemo(
    () => new Set(selectedDiscardOptionIds),
    [selectedDiscardOptionIds],
  );
  const activeFieldCardChoice =
    choice && activeView && shouldUseFieldCardChoice(choice, activeView)
      ? choice
      : null;
  const fieldKey = activeFieldCardChoice ? offerKey : undefined;
  const activeFieldCardChoiceOptionIds = useMemo(
    () =>
      new Set<SelectionId>(
        activeFieldCardChoice?.options
          .filter((option) => option.selectable !== false)
          .map((option) => option.id) ?? [],
      ),
    [activeFieldCardChoice],
  );
  const selectedFieldCardChoiceOptionIds = useMemo(
    () =>
      reconcileBoardSelection(
        fieldCardChoiceSelection,
        fieldKey,
        activeFieldCardChoiceOptionIds,
      )?.selectedOptionIds ?? [],
    [fieldCardChoiceSelection, fieldKey, activeFieldCardChoiceOptionIds],
  );
  const selectedFieldCardChoiceOptionIdSet = useMemo(
    () => new Set(selectedFieldCardChoiceOptionIds),
    [selectedFieldCardChoiceOptionIds],
  );
  const discardOptionForCard = (
    card: VisibleCard,
  ): VisibleChoiceOption | null => {
    if (!activeDiscardChoice) return null;
    return (
      activeDiscardChoice.options.find(
        (option) => option.value === card.instanceId,
      ) ?? null
    );
  };
  const fieldChoiceOptionsForCard = (
    card: VisibleCard,
  ): VisibleChoiceOption[] => {
    return activeFieldCardChoice && activeView
      ? fieldCardChoiceOptionsForCard(activeFieldCardChoice, activeView, card)
      : [];
  };
  const toggleDiscardOption = (optionId: SelectionId) => {
    if (!activeDiscardChoice || !discardKey) return;
    const required = activeDiscardChoice.maxSelections;
    setDiscardChoiceSelection((current) => {
      const currentSelected =
        current?.offerKey === discardKey
          ? current.selectedOptionIds.filter((id) =>
              activeDiscardOptionIds.has(id),
            )
          : [];
      const nextSelected = currentSelected.includes(optionId)
        ? currentSelected.filter((id) => id !== optionId)
        : currentSelected.length >= required
          ? currentSelected
          : [...currentSelected, optionId];
      return {
        offerKey: discardKey,
        selectedOptionIds: nextSelected,
      };
    });
  };
  const toggleFieldCardChoiceCardOptions = (optionIds: SelectionId[]) => {
    if (!activeFieldCardChoice || !fieldKey || optionIds.length === 0) return;
    const minSelections = Math.max(
      0,
      Math.floor(activeFieldCardChoice.minSelections),
    );
    const maxSelections = Math.max(
      minSelections,
      Math.floor(activeFieldCardChoice.maxSelections),
    );
    setFieldCardChoiceSelection((current) => {
      const currentSelected =
        current?.offerKey === fieldKey
          ? current.selectedOptionIds.filter((id) =>
              activeFieldCardChoiceOptionIds.has(id),
            )
          : [];
      const selectedForCard = optionIds.filter((id) =>
        currentSelected.includes(id),
      );
      const allCardOptionsSelected =
        selectedForCard.length === optionIds.length;
      if (allCardOptionsSelected) {
        return {
          offerKey: fieldKey,
          selectedOptionIds: currentSelected.filter(
            (id) => !optionIds.includes(id),
          ),
        };
      }
      const nextOptionId = optionIds.find(
        (id) => !currentSelected.includes(id),
      );
      if (!nextOptionId || currentSelected.length >= maxSelections) {
        if (nextOptionId && maxSelections === 1) {
          return {
            offerKey: fieldKey,
            selectedOptionIds: [nextOptionId],
          };
        }
        return {
          offerKey: fieldKey,
          selectedOptionIds: currentSelected,
        };
      }
      return {
        offerKey: fieldKey,
        selectedOptionIds: [...currentSelected, nextOptionId],
      };
    });
  };
  const clearFieldCardChoiceSelection = () => {
    if (!activeFieldCardChoice || !fieldKey) return;
    setFieldCardChoiceSelection({
      offerKey: fieldKey,
      selectedOptionIds: [],
    });
  };
  useEffect(() => {
    if (!discardKey) {
      setDiscardChoiceSelection(null);
      return;
    }
    setDiscardChoiceSelection((current) =>
      reconcileBoardSelection(current, discardKey, activeDiscardOptionIds),
    );
  }, [discardKey, activeDiscardOptionIds]);
  useEffect(() => {
    if (!fieldKey) {
      setFieldCardChoiceSelection(null);
      return;
    }
    setFieldCardChoiceSelection((current) =>
      reconcileBoardSelection(
        current,
        fieldKey,
        activeFieldCardChoiceOptionIds,
      ),
    );
  }, [fieldKey, activeFieldCardChoiceOptionIds]);
  return {
    choiceAction: offered?.action,
    activeFieldCardChoice,
    fieldChoiceOptionsForCard,
    selectedFieldCardChoiceOptionIds,
    toggleFieldCardChoiceCardOptions,
    selectedFieldCardChoiceOptionIdSet,
    activeDiscardChoice,
    selectedDiscardOptionIds,
    discardOptionForCard,
    selectedDiscardOptionIdSet,
    toggleDiscardOption,
    clearFieldCardChoiceSelection,
  };
}
