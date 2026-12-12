"use client";
import {
  reconcileBoardSelection,
  type BoardSelection,
} from "./board-choice-selection";
import { type SelectionId } from "../../lib/presented-player-view";
import { useEffect, useMemo, useRef, useState } from "react";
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
export function useBoardChoices(activeView: PlayerView | undefined) {
  const [discardChoiceSelection, setDiscardChoiceSelection] =
    useState<BoardSelection | null>(null);
  const [fieldCardChoiceSelection, setFieldCardChoiceSelection] =
    useState<BoardSelection | null>(null);
  const autoDiscardSubmittedKeyRef = useRef<string | null>(null);
  const activeDiscardChoice =
    activeView?.pendingChoice && isHandDiscardChoice(activeView.pendingChoice)
      ? activeView.pendingChoice
      : null;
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
        activeDiscardChoice?.choiceId,
        activeDiscardOptionIds,
      )?.selectedOptionIds ?? [],
    [
      discardChoiceSelection,
      activeDiscardChoice?.choiceId,
      activeDiscardOptionIds,
    ],
  );
  const selectedDiscardOptionIdSet = useMemo(
    () => new Set(selectedDiscardOptionIds),
    [selectedDiscardOptionIds],
  );
  const activeFieldCardChoice =
    activeView?.pendingChoice &&
    shouldUseFieldCardChoice(activeView.pendingChoice, activeView)
      ? activeView.pendingChoice
      : null;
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
        activeFieldCardChoice?.choiceId,
        activeFieldCardChoiceOptionIds,
      )?.selectedOptionIds ?? [],
    [
      fieldCardChoiceSelection,
      activeFieldCardChoice?.choiceId,
      activeFieldCardChoiceOptionIds,
    ],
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
    if (!activeDiscardChoice) return;
    const required = activeDiscardChoice.maxSelections;
    setDiscardChoiceSelection((current) => {
      const currentSelected =
        current?.choiceId === activeDiscardChoice.choiceId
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
        choiceId: activeDiscardChoice.choiceId,
        selectedOptionIds: nextSelected,
      };
    });
  };
  const toggleFieldCardChoiceCardOptions = (optionIds: SelectionId[]) => {
    if (!activeFieldCardChoice || optionIds.length === 0) return;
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
        current?.choiceId === activeFieldCardChoice.choiceId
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
          choiceId: activeFieldCardChoice.choiceId,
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
            choiceId: activeFieldCardChoice.choiceId,
            selectedOptionIds: [nextOptionId],
          };
        }
        return {
          choiceId: activeFieldCardChoice.choiceId,
          selectedOptionIds: currentSelected,
        };
      }
      return {
        choiceId: activeFieldCardChoice.choiceId,
        selectedOptionIds: [...currentSelected, nextOptionId],
      };
    });
  };
  const clearFieldCardChoiceSelection = () => {
    if (!activeFieldCardChoice) return;
    setFieldCardChoiceSelection({
      choiceId: activeFieldCardChoice.choiceId,
      selectedOptionIds: [],
    });
  };
  useEffect(() => {
    if (!activeDiscardChoice) {
      setDiscardChoiceSelection(null);
      autoDiscardSubmittedKeyRef.current = null;
      return;
    }
    setDiscardChoiceSelection((current) =>
      reconcileBoardSelection(
        current,
        activeDiscardChoice?.choiceId,
        activeDiscardOptionIds,
      ),
    );
  }, [activeDiscardChoice?.choiceId, activeDiscardOptionIds]);
  useEffect(() => {
    if (!activeFieldCardChoice) {
      setFieldCardChoiceSelection(null);
      return;
    }
    setFieldCardChoiceSelection((current) =>
      reconcileBoardSelection(
        current,
        activeFieldCardChoice?.choiceId,
        activeFieldCardChoiceOptionIds,
      ),
    );
  }, [activeFieldCardChoice?.choiceId, activeFieldCardChoiceOptionIds]);
  return {
    activeFieldCardChoice,
    fieldChoiceOptionsForCard,
    selectedFieldCardChoiceOptionIds,
    toggleFieldCardChoiceCardOptions,
    selectedFieldCardChoiceOptionIdSet,
    activeDiscardChoice,
    selectedDiscardOptionIds,
    autoDiscardSubmittedKeyRef,
    discardOptionForCard,
    selectedDiscardOptionIdSet,
    toggleDiscardOption,
    clearFieldCardChoiceSelection,
  };
}
