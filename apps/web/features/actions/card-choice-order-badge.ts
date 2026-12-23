import { readChoiceBindings, isChoiceSourceOf } from "@netgrid/shared";
import {
  optionPresentation,
  type SelectionId,
} from "../../lib/presented-player-view";
import type { PlayerView } from "../../lib/presented-player-view";

import { newBloodReorderTargetLabel } from "../../app/action-board-ui";

type VisibleChoice = NonNullable<PlayerView["pendingChoice"]>;

export function cardChoiceOrderBadge(
  choice: VisibleChoice,
  selectionIndex: number,
  t: (key: any, values?: any) => string,
  locale?: string,
): { label: string; ariaLabel: string } {
  if (
    isRunnerStackTopChooseOneArrangeRestChoice(choice) &&
    selectionIndex === 0
  ) {
    return { label: "1", ariaLabel: t("order.takeToGrip") };
  }
  const newBloodTarget = newBloodReorderTargetLabel(
    choice,
    selectionIndex,
    locale,
  );
  if (newBloodTarget) {
    return {
      label: newBloodTarget,
      ariaLabel: t("order.targetSlot", {
        position: selectionIndex + 1,
        target: newBloodTarget,
      }),
    };
  }
  const position = selectionIndex + 1;
  const deckOrder = choice.deckTopOrderPresentation;
  if (deckOrder?.placement === "bottom")
    return {
      label: String(position),
      ariaLabel: t("order.bottomGroupPosition", {
        position,
        count: choice.maxSelections,
      }),
    };
  if (deckOrder && position === 1)
    return {
      label: t(deckOrder.drawCount > 0 ? "order.firstDraw" : "order.firstTop"),
      ariaLabel: t("order.topPosition", {
        deck: t(`order.deck.${deckOrder.deck}`),
      }),
    };
  if (deckOrder && position === choice.maxSelections)
    return {
      label: t("order.lastBottom", { position }),
      ariaLabel: t("order.bottomPosition", {
        position,
        count: choice.maxSelections,
      }),
    };
  return {
    label: String(position),
    ariaLabel: t("order.position", { position }),
  };
}

export function cardChoiceReadonlyPositionBadge(
  choice: VisibleChoice,
  optionId: SelectionId,
): { label: string; ariaLabel: string } | null {
  const cardOptions = readonlyRdCardOptions(choice);
  if (cardOptions.length <= 1) return null;
  const optionIndex = cardOptions.findIndex((option) => option.id === optionId);
  if (optionIndex < 0) return null;
  const position = optionIndex + 1;
  if (position === 1) {
    return {
      label: "1 · F&E-Spitze",
      ariaLabel: "Position 1: oberste Karte von F&E",
    };
  }
  if (position === cardOptions.length) {
    return {
      label: `${position} · Unterste`,
      ariaLabel: `Position ${position}: unterste der ${cardOptions.length} angesehenen F&E-Karten`,
    };
  }
  return {
    label: String(position),
    ariaLabel: `Position ${position} von ${cardOptions.length} in F&E`,
  };
}

export function cardChoiceReadonlyPositionHint(
  choice: VisibleChoice,
): string | null {
  const cardOptions = readonlyRdCardOptions(choice);
  if (cardOptions.length <= 1) return null;
  return `Die Nummerierung folgt der F&E-Reihenfolge: 1 ist die F&E-Spitze; ${cardOptions.length} ist die unterste der ${cardOptions.length} angesehenen Karten.`;
}

export function cardChoiceHeapPositionBadge(
  choice: VisibleChoice,
  optionId: SelectionId,
): { label: string; ariaLabel: string } | null {
  const cardOptions = heapCardOptions(choice);
  const optionIndex = cardOptions.findIndex((option) => option.id === optionId);
  if (optionIndex < 0) return null;
  const position = optionIndex + 1;
  if (position === cardOptions.length) {
    return {
      label: `${position} · Ablagespitze`,
      ariaLabel: `Position ${position}: oberste Karte der Ablage`,
    };
  }
  if (position === 1) {
    return {
      label: "1 · Ablageboden",
      ariaLabel: "Position 1: unterste Karte der Ablage",
    };
  }
  return {
    label: String(position),
    ariaLabel: `Position ${position} von ${cardOptions.length} in der Ablage`,
  };
}

export function cardChoiceHeapPositionHint(
  choice: VisibleChoice,
): string | null {
  const cardOptions = heapCardOptions(choice);
  if (cardOptions.length === 0) return null;
  if (cardOptions.length === 1)
    return "Die markierte Karte ist die Ablagespitze und kann mit Junkyard BBS auf die Hand genommen werden.";
  return `Die Reihenfolge folgt der Ablage: 1 ist der Ablageboden; ${cardOptions.length} ist die Ablagespitze und kann mit Junkyard BBS auf die Hand genommen werden.`;
}

export function isRunnerStackTopChooseOneArrangeRestChoice(
  choice: VisibleChoice,
): boolean {
  return (
    isChoiceSourceOf(
      choice.source,
      "v1922.runner_stack_top5_choose_one_arrange_rest",
    ) ||
    isChoiceSourceOf(
      choice.source,
      "p3_37.runner_stack_top5_choose_one_arrange_rest",
    )
  );
}

function readonlyRdCardOptions(
  choice: VisibleChoice,
): VisibleChoice["options"] {
  if (
    choice.kind !== "select_cards" ||
    readChoiceBindings(choice.source, "p3_33.private_look")?.zone !== "rd"
  ) {
    return [];
  }
  return choice.options.filter(
    (option) => optionPresentation(option) !== "done",
  );
}

function heapCardOptions(choice: VisibleChoice): VisibleChoice["options"] {
  if (
    choice.kind !== "select_cards" ||
    choice.cardSearchPresentation?.sourceZone !== "heap"
  ) {
    return [];
  }
  return choice.options.filter(
    (option) => optionPresentation(option) !== "done",
  );
}
