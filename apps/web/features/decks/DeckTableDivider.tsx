"use client";

import { useRef, type PointerEvent } from "react";
import { useTranslations } from "use-intl/react";
import {
  DECK_TABLE_LIBRARY_WIDTH_MAX as max,
  DECK_TABLE_LIBRARY_WIDTH_MIN as min,
  DECK_TABLE_LIBRARY_WIDTH_STEP as step,
  normalizeSteppedNumber,
} from "./deck-table-model";

export function libraryColumns(width: number, cardWidth: number) {
  return Math.max(1, Math.floor((width - 18) / Math.max(70, cardWidth + 12)));
}

export function DeckTableDivider({
  width,
  cardWidth,
  onPreviewColumns,
  onCommit,
}: {
  width: number;
  cardWidth: number;
  onPreviewColumns(columns: number | null): void;
  onCommit(width: number): void;
}) {
  const t = useTranslations("Decks.table");
  const label = t("resizeLibrary");
  const drag = useRef<{ id: number; x: number; width: number } | null>(null);
  const clamp = (value: number) =>
    normalizeSteppedNumber(value, width, min, max, step);

  function finish(handle: HTMLDivElement, commit: boolean) {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    handle.parentElement!.style.removeProperty("--deck-table-drag-width");
    handle.ariaValueNow = String(commit ? current.width : width);
    if (handle.hasPointerCapture(current.id))
      handle.releasePointerCapture(current.id);
    onPreviewColumns(null);
    if (commit && current.width !== width) onCommit(current.width);
  }

  function cancel(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerId === drag.current?.id)
      finish(event.currentTarget, false);
  }

  return (
    <div
      className="deckTableDivider"
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      title={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary || drag.current) return;
        event.preventDefault();
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, width };
      }}
      onPointerMove={(event) => {
        const current = drag.current;
        if (!current || event.pointerId !== current.id) return;
        const next = clamp(width + current.x - event.clientX);
        if (next === current.width) return;
        // Only re-render the cards when the number of columns changes.
        const columns = libraryColumns(next, cardWidth);
        if (columns !== libraryColumns(current.width, cardWidth))
          onPreviewColumns(columns);
        current.width = next;
        const handle = event.currentTarget;
        handle.parentElement!.style.setProperty(
          "--deck-table-drag-width",
          next + "px",
        );
        handle.ariaValueNow = String(next);
      }}
      onPointerUp={(event) => {
        if (event.pointerId === drag.current?.id)
          finish(event.currentTarget, true);
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onKeyDown={(event) => {
        if (drag.current) {
          if (event.key === "Escape") finish(event.currentTarget, false);
          return;
        }
        const amount = event.shiftKey ? 4 * step : step;
        // The library sits to the right, so moving left makes it wider.
        switch (event.key) {
          case "ArrowLeft":
            onCommit(clamp(width + amount));
            break;
          case "ArrowRight":
            onCommit(clamp(width - amount));
            break;
          case "Home":
            onCommit(max);
            break;
          case "End":
            onCommit(min);
            break;
          default:
            return;
        }
        event.preventDefault();
      }}
    />
  );
}
